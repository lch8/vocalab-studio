"""
Procedural High-Detail Vocal Biomechanics 3D Anatomy Generator for Blender 4.0+
Generates `vocal_anatomy.glb` (binary glTF 2.0 with Shape Keys / Morph Targets & PBR Materials)
and `vocal_anatomy.blend` for VocalBiomech 3D WebGL Studio.

Coordinate System in Blender:
  +X : Subject's Right (Viewer's Left)
  -X : Subject's Left  (Viewer's Right)
  -Y : Anterior (Front / Face / Sternum) -> exports to glTF +Z
  +Y : Posterior (Back / Spine)          -> exports to glTF -Z
  +Z : Superior (Head / Up)              -> exports to glTF +Y
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_DIR = "/home/antigravity/vocal-biomech-3d/out"
os.makedirs(OUT_DIR, exist_ok=True)
GLB_PATH = os.path.join(OUT_DIR, "vocal_anatomy.glb")
BLEND_PATH = os.path.join(OUT_DIR, "vocal_anatomy.blend")


# ---------------------------------------------------------------------------
# Scene & Material Helpers
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, base_color, roughness=0.45, metallic=0.0, alpha=1.0,
                  emission_color=(0.0, 0.0, 0.0), emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 0.999:
        mat.blend_method = "BLEND"
    return mat


def set_smooth(mesh):
    n = len(mesh.polygons)
    if n > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * n)
    mesh.update()


def add_mesh_obj(name, bm, material=None, parent=None, location=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    if material is not None:
        obj.data.materials.append(material)
    if parent is not None:
        obj.parent = parent
    return obj


def add_empty(name, location=(0.0, 0.0, 0.0), parent=None):
    emp = bpy.data.objects.new(name, None)
    emp.location = location
    bpy.context.collection.objects.link(emp)
    if parent is not None:
        emp.parent = parent
    return emp


def add_shape_key_from_fn(obj, key_name, deform_fn):
    """Creates Basis (if absent) and a named Shape Key by applying deform_fn(v.co) -> Vector."""
    if obj.data.shape_keys is None:
        obj.shape_key_add(name="Basis", from_mix=False)
    sk = obj.shape_key_add(name=key_name, from_mix=False)
    basis = obj.data.shape_keys.key_blocks["Basis"]
    for i, bv in enumerate(basis.data):
        sk.data[i].co = deform_fn(bv.co.copy(), i)
    sk.value = 0.0
    return sk


# ---------------------------------------------------------------------------
# Parametric Organic Mesh Primitives (BMesh)
# ---------------------------------------------------------------------------
def loft_rings(bm, rings, close_ring=True, cap_start=False, cap_end=False):
    """Lofts a sequence of 3D point rings (list of list of Vector) into smooth quad strips."""
    bm_rings = []
    for ring in rings:
        bm_rings.append([bm.verts.new(p) for p in ring])
    bm.verts.ensure_lookup_table()
    n_seg = len(rings[0])
    for r in range(len(bm_rings) - 1):
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        count = n_seg if close_ring else n_seg - 1
        for i in range(count):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            except ValueError:
                pass
    if cap_start and close_ring:
        c = sum(rings[0], Vector()) / len(rings[0])
        cv = bm.verts.new(c)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((bm_rings[0][j], bm_rings[0][i], cv))
            except ValueError:
                pass
    if cap_end and close_ring:
        c = sum(rings[-1], Vector()) / len(rings[-1])
        cv = bm.verts.new(c)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((bm_rings[-1][i], bm_rings[-1][j], cv))
            except ValueError:
                pass


def add_tube_along_curve(bm, points, radii, n_sides=10, cap_ends=True):
    """Sweeps an elliptical/circular cross-section smoothly along a 3D curve using parallel transport."""
    n = len(points)
    if n < 2:
        return
    tangents = []
    for i in range(n):
        if i == 0:
            t = (points[1] - points[0]).normalized()
        elif i == n - 1:
            t = (points[-1] - points[-2]).normalized()
        else:
            t = (points[i + 1] - points[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((0, 0, 1))
        tangents.append(t)

    # Initial frame
    up = Vector((0, 0, 1)) if abs(tangents[0].z) < 0.9 else Vector((1, 0, 0))
    normal = tangents[0].cross(up).normalized()
    binormal = tangents[0].cross(normal).normalized()

    rings = []
    for i in range(n):
        if i > 0:
            t_prev, t_cur = tangents[i - 1], tangents[i]
            axis = t_prev.cross(t_cur)
            if axis.length > 1e-6:
                ang = math.acos(max(-1.0, min(1.0, t_prev.dot(t_cur))))
                rot = Matrix.Rotation(ang, 3, axis.normalized())
                normal = (rot @ normal).normalized()
                binormal = t_cur.cross(normal).normalized()
        rad = radii[i]
        rx, ry = rad if isinstance(rad, tuple) else (rad, rad)
        ring = []
        for s in range(n_sides):
            th = (s / n_sides) * math.tau
            p = points[i] + normal * (math.cos(th) * rx) + binormal * (math.sin(th) * ry)
            ring.append(p)
        rings.append(ring)

    loft_rings(bm, rings, close_ring=True, cap_start=cap_ends, cap_end=cap_ends)


def lerp(a, b, t):
    return a + (b - a) * t


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / max(1e-9, e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# ---------------------------------------------------------------------------
# 1. TRANSLUCENT HUMAN OUTER SILHOUETTE (Torso + Half-Cutaway Head)
# ---------------------------------------------------------------------------
def build_body_shell(mat_glass):
    bm = bmesh.new()
    # (z, rx, ry_front, ry_back, y_offset) — high-res smooth medical bust silhouette
    profile = [
        (-0.96, 0.355, 0.212, 0.222,  0.010),  # Pelvis base
        (-0.84, 0.346, 0.206, 0.216,  0.010),  # Lower abdomen
        (-0.68, 0.330, 0.200, 0.206,  0.004),  # Iliac waist
        (-0.52, 0.324, 0.204, 0.202,  0.000),  # Mid waist
        (-0.36, 0.368, 0.224, 0.216, -0.008),  # Lower costal arch
        (-0.20, 0.408, 0.246, 0.230, -0.012),  # Lower ribcage
        (-0.04, 0.440, 0.264, 0.242, -0.012),  # Mid chest
        ( 0.10, 0.474, 0.274, 0.242, -0.010),  # Pectoral fullness
        ( 0.22, 0.555, 0.248, 0.228, -0.004),  # Upper chest / axillary fold
        ( 0.30, 0.625, 0.222, 0.212,  0.002),  # Deltoid shoulder apex
        ( 0.36, 0.575, 0.204, 0.200,  0.006),  # Upper deltoid curve
        ( 0.42, 0.450, 0.184, 0.186,  0.010),  # Trapezius slope
        ( 0.47, 0.285, 0.160, 0.168,  0.010),  # Base of neck / suprasternal
        ( 0.54, 0.180, 0.146, 0.156,  0.006),  # Lower neck
        ( 0.64, 0.152, 0.140, 0.150,  0.002),  # Mid neck (larynx level)
        ( 0.76, 0.148, 0.138, 0.148,  0.000),  # Upper neck
        ( 0.88, 0.160, 0.146, 0.150,  0.004),  # Sub-jaw junction
    ]
    n_seg = 56
    rings = []
    for z, rx, ry_f, ry_b, y_off in profile:
        ring = []
        for s in range(n_seg):
            th = (s / n_seg) * math.tau
            cx, sy = math.cos(th), math.sin(th)
            # Anterior is -Y (sy < 0), Posterior is +Y (sy > 0)
            ry = ry_f if sy < 0 else ry_b
            x = cx * rx
            y = sy * ry + y_off
            # Subtle central sternal depression on upper chest
            if 0.02 < z < 0.34 and sy < -0.65:
                sternum_dip = math.exp(-((cx * 4.5) ** 2)) * 0.014 * smoothstep(0.02, 0.22, z)
                y += sternum_dip
            # Subtle suprasternal hollow at collarbone midline
            if 0.36 < z < 0.48 and sy < -0.7:
                hollow = math.exp(-((cx * 5.0) ** 2)) * math.sin(clamp((z - 0.36) / 0.12, 0.0, 1.0) * math.pi)
                y += 0.016 * hollow
            # Subtle posterior spinal furrow
            if -0.30 < z < 0.32 and sy > 0.55:
                y -= 0.022 * ((sy - 0.55) ** 1.3)
            # Natural rounded shoulder cap drop laterally
            if 0.20 < z < 0.41 and abs(cx) > 0.72:
                z_local = z - 0.036 * ((abs(cx) - 0.72) ** 1.2)
            else:
                z_local = z
            ring.append(Vector((x, y, z_local)))
        rings.append(ring)
    loft_rings(bm, rings, close_ring=True, cap_start=True, cap_end=False)
    return add_mesh_obj("BodyShell_Glass", bm, mat_glass)


def build_head_shell_halves(head_root, mat_glass_l, mat_glass_r):
    """Builds smooth high-res left (+X) and right (-X) anatomical head halves for Fresnel X-Ray & sagittal cutaway."""
    # Coordinates local to head_root at (0, 0.01, 0.88)
    # (z, rx, ry_front, ry_back, nose_bump, brow_or_chin)
    profile = [
        (0.000, 0.156, 0.142, 0.148, 0.000,  0.000),  # neck junction
        (0.045, 0.170, 0.195, 0.165, 0.000,  0.005),  # sub-mental underside of chin
        (0.088, 0.188, 0.252, 0.184, 0.000,  0.016),  # chin prominence
        (0.125, 0.204, 0.256, 0.200, 0.000, -0.008),  # labiomental groove (below lower lip)
        (0.162, 0.218, 0.270, 0.214, 0.000,  0.010),  # mouth / lip line
        (0.202, 0.230, 0.276, 0.230, 0.014,  0.000),  # philtrum / base of nose
        (0.242, 0.242, 0.282, 0.246, 0.068,  0.000),  # nose tip protrusion!
        (0.285, 0.250, 0.274, 0.262, 0.038,  0.000),  # nose bridge / lower orbit
        (0.332, 0.258, 0.268, 0.274, 0.018, -0.008),  # eye socket / cheekbones
        (0.388, 0.265, 0.272, 0.286, 0.012,  0.010),  # brow ridge (glabella)
        (0.455, 0.264, 0.264, 0.292, 0.000,  0.000),  # lower forehead
        (0.525, 0.254, 0.248, 0.284, 0.000,  0.000),  # upper forehead
        (0.595, 0.226, 0.214, 0.254, 0.000,  0.000),  # upper cranium
        (0.655, 0.168, 0.158, 0.190, 0.000,  0.000),  # parietal crown
        (0.695, 0.092, 0.088, 0.104, 0.000,  0.000),  # upper crown
        (0.715, 0.018, 0.018, 0.020, 0.000,  0.000),  # apex
    ]
    objs = []
    for side_name, th_start, th_end, mat in [
        ("HeadShell_Left", -math.pi * 0.5, math.pi * 0.5, mat_glass_l),         # +X hemisphere
        ("HeadShell_RightCutaway", math.pi * 0.5, math.pi * 1.5, mat_glass_r),  # -X hemisphere (sagittal fade)
    ]:
        bm = bmesh.new()
        n_seg = 32
        rings = []
        for z, rx, ry_f, ry_b, nose_bump, mid_contour in profile:
            ring = []
            for s in range(n_seg + 1):
                th = lerp(th_start, th_end, s / n_seg)
                cx, sy = math.cos(th), math.sin(th)
                ry = ry_f if sy < 0 else ry_b
                # Focused anterior nose ridge near th = -pi/2
                nose_align = max(0.0, -sy) ** 10
                # Broader facial midline contour for chin / lip / brow / cheek
                face_align = max(0.0, -sy) ** 4
                # Subtle zygomatic (cheekbone) flare near z=0.30..0.36
                cheek = 0.0
                if 0.26 < z < 0.39 and sy < -0.15:
                    cheek = math.sin(clamp((z - 0.26) / 0.13, 0.0, 1.0) * math.pi) * (abs(cx) * max(0.0, -sy)) * 0.018
                y = sy * ry - nose_bump * nose_align - mid_contour * face_align - cheek * 0.45
                x = cx * (rx + cheek)
                ring.append(Vector((x, y, z)))
            rings.append(ring)
        loft_rings(bm, rings, close_ring=False, cap_start=False, cap_end=False)
        objs.append(add_mesh_obj(side_name, bm, mat, parent=head_root))
    return objs


# ---------------------------------------------------------------------------
# 2. SPINE, STERNUM, CLAVICLES & 10-PAIR ARTICULATED RIBCAGE (with RibExpand)
# ---------------------------------------------------------------------------
def build_spine(mat_bone):
    bm = bmesh.new()
    n_vert = 17
    for i in range(n_vert):
        u = i / (n_vert - 1)
        z = lerp(-0.88, 0.88, u)
        # Physiological S-curve (anterior=-Y, posterior=+Y)
        y = 0.145 + math.sin(u * math.pi * 2.0 - 0.5) * 0.032
        scale = lerp(1.18, 0.68, u)
        rx, ry, h = 0.052 * scale, 0.042 * scale, 0.034 * scale
        # Sculpted vertebral body
        rings = []
        for rz_idx, (dz, rfac) in enumerate([(-h, 0.92), (-h * 0.4, 0.82), (h * 0.4, 0.82), (h, 0.92)]):
            ring = []
            for s in range(12):
                th = (s / 12) * math.tau
                ring.append(Vector((math.cos(th) * rx * rfac, y + math.sin(th) * ry * rfac, z + dz)))
            rings.append(ring)
        loft_rings(bm, rings, close_ring=True, cap_start=True, cap_end=True)

        # Posterior spinous process
        sp_pts = [
            Vector((0.0, y + ry * 0.7, z)),
            Vector((0.0, y + ry * 1.85, z - 0.025 * scale))
        ]
        add_tube_along_curve(bm, sp_pts, [0.015 * scale, 0.008 * scale], n_sides=6)
    return add_mesh_obj("Spine_Vertebrae", bm, mat_bone)


def build_sternum_clavicles(mat_bone):
    bm = bmesh.new()
    # Sculpted sternum (manubrium + body + xiphoid)
    st_profile = [
        ( 0.29, 0.068, 0.016, -0.205),  # Manubrium top
        ( 0.21, 0.048, 0.015, -0.228),  # Sternal angle (Louis)
        ( 0.08, 0.044, 0.014, -0.242),  # Mid gladiolus
        (-0.06, 0.046, 0.014, -0.244),  # Lower body
        (-0.17, 0.026, 0.012, -0.232),  # Xiphoid junction
        (-0.24, 0.010, 0.008, -0.216),  # Xiphoid tip
    ]
    rings = []
    for z, w, d, y_c in st_profile:
        ring = []
        for s in range(12):
            th = (s / 12) * math.tau
            ring.append(Vector((math.cos(th) * w, y_c + math.sin(th) * d, z)))
        rings.append(ring)
    loft_rings(bm, rings, close_ring=True, cap_start=True, cap_end=True)

    # Bilateral S-curved Clavicles
    for side in (-1.0, 1.0):
        pts = []
        rads = []
        for i in range(12):
            u = i / 11.0
            x = side * lerp(0.04, 0.56, u)
            y = lerp(-0.20, -0.02, u) - math.sin(u * math.pi) * 0.055 + math.sin(u * math.tau) * 0.018
            z = lerp(0.285, 0.345, u) + math.sin(u * math.pi) * 0.018
            pts.append(Vector((x, y, z)))
            rads.append((0.017 - 0.003 * math.sin(u * math.pi), 0.014))
        add_tube_along_curve(bm, pts, rads, n_sides=8)

    return add_mesh_obj("Sternum_Clavicles", bm, mat_bone)


def build_ribcage(mat_ribs):
    bm = bmesh.new()
    # 10 pairs of anatomically arched ribs (top rib 1 -> lowest rib 10)
    n_ribs = 10
    for idx in range(n_ribs):
        u = idx / (n_ribs - 1)  # 0 = top rib 1, 1 = rib 10
        z_back = lerp(0.32, -0.34, u)
        # Ribs slope downward from spine to front, with lower false ribs curving up into costal arch
        z_drop = lerp(0.06, 0.17, u)
        width = 0.24 + math.sin(clamp((u + 0.14) * 0.85, 0.0, 1.0) * math.pi) * 0.21
        depth_f = 0.16 + math.sin(clamp((u + 0.18) * 0.82, 0.0, 1.0) * math.pi) * 0.10
        spine_y = 0.145 + math.sin(((z_back + 0.88) / 1.76) * math.pi * 2.0 - 0.5) * 0.032

        # Front attachment extent: ribs 1-7 reach sternum; ribs 8-10 curve along costal arch
        end_angle = 0.94 if idx < 7 else lerp(0.84, 0.66, (idx - 7) / 2.0)

        for side in (-1.0, 1.0):
            pts = []
            rads = []
            steps = 18
            for k in range(steps):
                t = k / (steps - 1)
                ang = lerp(0.08, end_angle * math.pi, t)  # 0=back spine, pi=front sternum
                # Elliptical horizontal rib sweep
                x = side * (0.04 + math.sin(ang) * width)
                y = spine_y * math.cos(ang * 0.5) - (1.0 - math.cos(ang)) * (depth_f * 0.58)
                # Slight posterior bulge behind spine before sweeping forward
                y += math.sin(min(t * 2.6, 1.0) * math.pi) * 0.055
                # Vertical bucket-handle arch + anterior costal rise for lower ribs
                z = z_back - z_drop * (math.sin(t * math.pi * 0.68))
                if idx >= 5 and t > 0.65:
                    z += (t - 0.65) * lerp(0.04, 0.22, (idx - 5) / 4.0)
                pts.append(Vector((x, y, z)))
                thick = lerp(0.015, 0.011, u * 0.4)
                rads.append((thick * 0.72, thick * 1.25))  # flattened anatomical rib profile
            add_tube_along_curve(bm, pts, rads, n_sides=8)

    obj = add_mesh_obj("Ribcage_Mesh", bm, mat_ribs)

    # Real Blender Shape Key: RibExpand (lateral bucket-handle + back-rib opening!)
    def deform_rib_expand(co, _):
        # Lower ribs (z < 0.05) expand much more than upper clavicle ribs
        lower_w = smoothstep(0.32, -0.30, co.z)
        lateral_w = smoothstep(0.06, 0.34, abs(co.x))
        # Lateral expansion (+19% X)
        co.x *= 1.0 + 0.19 * lower_w
        # Anterior + posterior (back-rib!) expansion
        if co.y < 0.0:
            co.y *= 1.0 + 0.11 * lower_w
        else:
            co.y += 0.032 * lower_w * lateral_w
        # Subtle bucket-handle lateral lift
        co.z += 0.024 * lower_w * lateral_w
        return co

    add_shape_key_from_fn(obj, "RibExpand", deform_rib_expand)
    return obj


# ---------------------------------------------------------------------------
# 3. LUNGS, DOUBLE-DOMED DIAPHRAGM, TRANSVERSUS ABDOMINIS & PELVIC FLOOR
# ---------------------------------------------------------------------------
def build_lungs(mat_lungs):
    bm = bmesh.new()
    for side in (-1.0, 1.0):  # +1 = right lung (slightly wider), -1 = left lung (cardiac notch)
        rings = []
        n_rings = 14
        n_seg = 16
        for r in range(n_rings):
            u = r / (n_rings - 1)  # 0 = concave base, 1 = apex
            z = lerp(-0.34, 0.29, u)
            # Broad at base, tapering smoothly toward apex
            rad_x = (0.145 if side > 0 else 0.132) * math.sin(clamp(u * 0.88 + 0.12, 0, 1) * math.pi) ** 0.72
            rad_y = 0.165 * math.sin(clamp(u * 0.86 + 0.14, 0, 1) * math.pi) ** 0.72
            cx = side * lerp(0.185, 0.115, u ** 1.3)
            cy = lerp(0.01, 0.03, u)
            if r == n_rings - 1:
                rad_x *= 0.25
                rad_y *= 0.25
            ring = []
            for s in range(n_seg):
                th = (s / n_seg) * math.tau
                lx = math.cos(th) * rad_x
                ly = math.sin(th) * rad_y
                # Flatten mediastinal inner wall & add left cardiac notch
                if side * lx < 0:
                    lx *= 0.58
                    if side < 0 and u < 0.45 and ly < 0:
                        lx *= 0.65
                # Concave diaphragmatic dome underside at base
                lz = z
                if r < 3:
                    dist_norm = math.hypot(lx / max(1e-4, rad_x), ly / max(1e-4, rad_y))
                    lz += (1.0 - min(1.0, dist_norm)) * (0.075 * (1.0 - r / 3.0))
                ring.append(Vector((cx + lx, cy + ly, lz)))
            rings.append(ring)
        loft_rings(bm, rings, close_ring=True, cap_start=True, cap_end=True)

    obj = add_mesh_obj("Lungs_Mesh", bm, mat_lungs)

    def deform_inflate(co, _):
        lower = smoothstep(0.25, -0.35, co.z)
        co.x *= 1.0 + 0.15 * lower
        co.y *= 1.0 + 0.11 * lower
        co.z -= 0.075 * (lower ** 1.4)  # bases descend with diaphragm!
        return co

    add_shape_key_from_fn(obj, "LungInflate", deform_inflate)
    return obj


def build_bronchi_tree(mat_bronchi):
    """Branching primary, secondary, and tertiary bronchi inside the lungs (carina at z=0.175)."""
    bm = bmesh.new()
    # Lower tracheal stem down to carina
    stem_pts = [
        Vector((0.0, -0.052, 0.245)),
        Vector((0.0, -0.044, 0.205)),
        Vector((0.0, -0.032, 0.170)),
    ]
    add_tube_along_curve(bm, stem_pts, [0.036, 0.035, 0.034], n_sides=10)

    # Bilateral bronchial branches (+1 = Right lung 3 lobes, -1 = Left lung 2 lobes curving above heart)
    for side in (-1.0, 1.0):
        # Primary main bronchus
        p0 = Vector((0.0, -0.032, 0.170))
        p1 = Vector((side * 0.075, -0.015, 0.125 if side > 0 else 0.118))
        p2 = Vector((side * 0.145,  0.002, 0.068 if side > 0 else 0.064))
        add_tube_along_curve(bm, [p0, p1, p2], [0.028, 0.023, 0.019], n_sides=8)

        # Superior lobar branch + two sub-branches
        sup_mid = Vector((side * 0.165, 0.005, 0.135))
        add_tube_along_curve(bm, [p1, sup_mid, Vector((side * 0.150, 0.012, 0.215))], [0.017, 0.013, 0.008], n_sides=7)
        add_tube_along_curve(bm, [sup_mid, Vector((side * 0.215, -0.018, 0.155))], [0.013, 0.007], n_sides=6)

        # Middle / lingular anterior branch
        mid_end = Vector((side * (0.235 if side > 0 else 0.210), -0.058, -0.025 if side > 0 else -0.010))
        add_tube_along_curve(bm, [p2, Vector((side * 0.195, -0.032, 0.020)), mid_end], [0.016, 0.012, 0.007], n_sides=7)

        # Inferior lobar trunk splitting into lateral-basal & posterior-basal bronchi
        inf_mid = Vector((side * 0.195, 0.022, -0.065))
        add_tube_along_curve(bm, [p2, inf_mid, Vector((side * 0.238, 0.042, -0.195))], [0.018, 0.014, 0.008], n_sides=7)
        add_tube_along_curve(bm, [inf_mid, Vector((side * 0.165, -0.035, -0.185))], [0.013, 0.007], n_sides=6)
        add_tube_along_curve(bm, [inf_mid, Vector((side * 0.258, -0.012, -0.145))], [0.012, 0.007], n_sides=6)

    obj = add_mesh_obj("Bronchi_Tree", bm, mat_bronchi)

    def deform_inflate_bronchi(co, _):
        lower = smoothstep(0.25, -0.35, co.z)
        co.x *= 1.0 + 0.15 * lower
        co.y *= 1.0 + 0.11 * lower
        co.z -= 0.075 * (lower ** 1.4)
        return co

    add_shape_key_from_fn(obj, "LungInflate", deform_inflate_bronchi)
    return obj


def build_diaphragm(mat_diaphragm):
    """Sculpts a volumetric double-domed anatomical diaphragm sheet with central tendon."""
    bm = bmesh.new()
    n_rad = 9
    n_seg = 32
    thickness = 0.024

    def dome_z(nx, ny):
        r2 = nx * nx + ny * ny
        # Double dome: right (+X) slightly higher than left (-X), subtle central cardiac depression
        dome_r = math.exp(-((nx - 0.42) ** 2 + ny ** 2) * 3.1) * 0.145
        dome_l = math.exp(-((nx + 0.42) ** 2 + ny ** 2) * 3.3) * 0.125
        arch = max(0.0, 1.0 - r2) * 0.11
        # Posterior crura sweep slightly lower toward lumbar spine (+Y)
        post_drop = max(0.0, ny) * 0.075
        return -0.46 + arch + dome_r + dome_l - post_drop

    top_rings = []
    bot_rings = []
    for ir in range(1, n_rad + 1):
        frac = ir / n_rad
        tr, br = [], []
        for s in range(n_seg):
            th = (s / n_seg) * math.tau
            nx, ny = math.cos(th) * frac, math.sin(th) * frac
            x = nx * 0.375
            y = ny * 0.225 - 0.015
            z = dome_z(nx, ny)
            tr.append(bm.verts.new(Vector((x, y, z + thickness * 0.5))))
            br.append(bm.verts.new(Vector((x, y, z - thickness * 0.5))))
        top_rings.append(tr)
        bot_rings.append(br)

    ct = bm.verts.new(Vector((0.0, -0.015, dome_z(0, 0) + thickness * 0.5)))
    cb = bm.verts.new(Vector((0.0, -0.015, dome_z(0, 0) - thickness * 0.5)))
    bm.verts.ensure_lookup_table()

    # Cap centers
    for s in range(n_seg):
        sn = (s + 1) % n_seg
        bm.faces.new((ct, top_rings[0][s], top_rings[0][sn]))
        bm.faces.new((cb, bot_rings[0][sn], bot_rings[0][s]))
    # Concentric rings
    for ir in range(n_rad - 1):
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm.faces.new((top_rings[ir][s], top_rings[ir + 1][s], top_rings[ir + 1][sn], top_rings[ir][sn]))
            bm.faces.new((bot_rings[ir][sn], bot_rings[ir + 1][sn], bot_rings[ir + 1][s], bot_rings[ir][s]))
    # Rim stitching
    for s in range(n_seg):
        sn = (s + 1) % n_seg
        bm.faces.new((top_rings[-1][s], bot_rings[-1][s], bot_rings[-1][sn], top_rings[-1][sn]))

    obj = add_mesh_obj("Diaphragm_Mesh", bm, mat_diaphragm)

    # Shape Key: DiaphragmDescend (domes flatten & drop downward while costal rim expands outward!)
    def deform_descend(co, _):
        r_norm = clamp(math.hypot(co.x / 0.375, (co.y + 0.015) / 0.225), 0.0, 1.0)
        center_w = (1.0 - r_norm * r_norm)
        co.z -= 0.045 + 0.115 * center_w
        co.x *= 1.0 + 0.16 * (r_norm ** 0.7)
        co.y = (co.y + 0.015) * (1.0 + 0.12 * (r_norm ** 0.7)) - 0.015
        return co

    add_shape_key_from_fn(obj, "DiaphragmDescend", deform_descend)
    return obj


def build_transversus_abs(mat_abs):
    """Horizontal corset muscle wrap around lower waist/abdomen."""
    bm = bmesh.new()
    n_seg = 28
    levels = [
        (-0.84, 0.315, 0.185),
        (-0.72, 0.305, 0.180),
        (-0.60, 0.302, 0.178),
        (-0.49, 0.330, 0.195),
    ]
    outer_rings, inner_rings = [], []
    thick = 0.020
    for z, rx, ry in levels:
        o_r, i_r = [], []
        for s in range(n_seg):
            th = (s / n_seg) * math.tau
            # Wrap front and flanks (leave lumbar spine gap in back)
            cx, sy = math.cos(th), math.sin(th)
            o_r.append(Vector((cx * rx, sy * ry, z)))
            i_r.append(Vector((cx * (rx - thick), sy * (ry - thick), z)))
        outer_rings.append(o_r)
        inner_rings.append(i_r)

    # Loft outer and inner surfaces
    loft_rings(bm, outer_rings, close_ring=True)
    loft_rings(bm, [list(reversed(r)) for r in inner_rings], close_ring=True)
    obj = add_mesh_obj("TransversusAbs_Mesh", bm, mat_abs)

    def deform_abs(co, _):
        # Gentle inward-upward support drawing (lower abs engage cleanly without crunching!)
        low_w = smoothstep(-0.48, -0.82, co.z)
        front_w = smoothstep(0.10, -0.18, co.y)
        co.x *= 1.0 - 0.065 * low_w
        co.y += 0.036 * low_w * front_w  # gentle inward pull toward spine (+Y)
        co.z += 0.022 * low_w * front_w
        return co

    add_shape_key_from_fn(obj, "AbsEngage", deform_abs)
    return obj


def build_pelvic_floor(mat_abs):
    """Hammock-shaped pelvic floor sling at base of pelvis."""
    bm = bmesh.new()
    n_rad, n_seg = 5, 24
    rings = []
    for ir in range(1, n_rad + 1):
        f = ir / n_rad
        ring = []
        for s in range(n_seg):
            th = (s / n_seg) * math.tau
            x = math.cos(th) * 0.25 * f
            y = math.sin(th) * 0.16 * f + 0.01
            z = -0.94 + (f * f) * 0.10
            ring.append(Vector((x, y, z)))
        rings.append(ring)
    loft_rings(bm, rings, close_ring=True, cap_start=True, cap_end=False)
    obj = add_mesh_obj("PelvicFloor_Mesh", bm, mat_abs)

    def deform_lift(co, _):
        r = clamp(math.hypot(co.x / 0.25, (co.y - 0.01) / 0.16), 0.0, 1.0)
        co.z += 0.045 * (1.0 - r * r)
        return co

    add_shape_key_from_fn(obj, "PelvicLift", deform_lift)
    return obj


# ---------------------------------------------------------------------------
# 4. ANTI-TENSION RED-ZONE MUSCLES (SCM Neck Bands & Upper Trapezius)
# ---------------------------------------------------------------------------
def build_scm_muscles(mat_scm):
    objs = []
    for side, name in [(1.0, "SCM_Left"), (-1.0, "SCM_Right")]:
        bm = bmesh.new()
        pts, rads = [], []
        for i in range(14):
            u = i / 13.0  # 0 = sternoclavicular origin, 1 = mastoid insertion behind ear
            x = side * lerp(0.048, 0.155, u ** 0.85)
            y = lerp(-0.195, 0.035, u) - math.sin(u * math.pi) * 0.025
            z = lerp(0.30, 0.90, u)
            pts.append(Vector((x, y, z)))
            belly = math.sin(u * math.pi)
            rads.append((0.013 + 0.014 * belly, 0.010 + 0.008 * belly))
        add_tube_along_curve(bm, pts, rads, n_sides=10)
        objs.append(add_mesh_obj(name, bm, mat_scm))
    return objs


def build_trapezius(mat_trap):
    objs = []
    for side, name in [(1.0, "Trapezius_Left"), (-1.0, "Trapezius_Right")]:
        bm = bmesh.new()
        # Sweeping sculpted muscle ribbon from upper cervical neck out to shoulder acromion
        pts, rads = [], []
        for i in range(14):
            u = i / 13.0
            x = side * lerp(0.065, 0.57, u)
            y = lerp(0.115, 0.015, u) + math.sin(u * math.pi) * 0.04
            z = lerp(0.76, 0.34, u ** 0.72)
            pts.append(Vector((x, y, z)))
            belly = math.sin(u * math.pi)
            rads.append((0.028 + 0.024 * belly, 0.042 + 0.032 * belly))
        add_tube_along_curve(bm, pts, rads, n_sides=10)
        obj = add_mesh_obj(name, bm, mat_trap)

        def deform_shrug(co, _, s=side):
            lat = smoothstep(0.10, 0.52, abs(co.x))
            co.z += 0.105 * lat
            co.y -= 0.030 * lat  # shoulders roll slightly forward when shrugging
            return co

        add_shape_key_from_fn(obj, "ShoulderShrug", deform_shrug)
        objs.append(obj)
    return objs


# ---------------------------------------------------------------------------
# 5. MICRO-ANATOMICAL LARYNX ASSEMBLY (Trachea, Cricoid, Thyroid, CT, Arytenoids, Vocal Folds, Hyoid, Epiglottis)
# ---------------------------------------------------------------------------
def build_larynx_assembly(larynx_root, mats):
    """
    Built in local coordinates of larynx_root at Blender (0, -0.055, 0.60).
    Scaled ~1.35x anatomically so thyroid tilt, CT contraction, and vocal fold gap/thickness
    are unmistakable in both Full Body and Macro Larynx cutaway views!
    """
    # 5a. Trachea Hyaline Cartilage Rings (below larynx)
    bm_tr = bmesh.new()
    for i in range(9):
        z = -0.09 - i * 0.042
        pts, rads = [], []
        for k in range(15):
            # C-shaped ring open slightly in posterior (+Y)
            th = lerp(-math.pi * 0.85, math.pi * 0.85, k / 14.0) - math.pi * 0.5
            pts.append(Vector((math.cos(th) * 0.068, math.sin(th) * 0.064, z)))
            rads.append((0.010, 0.013))
        add_tube_along_curve(bm_tr, pts, rads, n_sides=8)
    add_mesh_obj("Trachea_Rings", bm_tr, mats["cartilage_soft"], parent=larynx_root)

    # 5b. Cricoid Cartilage (Signet-ring: narrow anterior arch, tall posterior lamina!)
    bm_cr = bmesh.new()
    n_seg = 24
    rings_cr = []
    for row_z, rad_scale in [(-0.052, 0.98), (-0.012, 1.0), (0.025, 0.96)]:
        ring = []
        for s in range(n_seg):
            th = (s / n_seg) * math.tau
            cx, sy = math.cos(th), math.sin(th)
            # Posterior (+Y) lamina rises much higher!
            post_tall = max(0.0, sy) * (0.048 if row_z > 0 else 0.0)
            rx, ry = 0.074 * rad_scale, 0.070 * rad_scale
            ring.append(Vector((cx * rx, sy * ry, row_z + post_tall)))
        rings_cr.append(ring)
    # Give inner wall thickness
    inner_cr = [[Vector((p.x * 0.80, p.y * 0.80, p.z)) for p in r] for r in rings_cr]
    loft_rings(bm_cr, rings_cr, close_ring=True)
    loft_rings(bm_cr, [list(reversed(r)) for r in inner_cr], close_ring=True)
    # Cap top and bottom rims
    top_o, top_i = [bm_cr.verts.new(p) for p in rings_cr[-1]], [bm_cr.verts.new(p) for p in inner_cr[-1]]
    bot_o, bot_i = [bm_cr.verts.new(p) for p in rings_cr[0]], [bm_cr.verts.new(p) for p in inner_cr[0]]
    for s in range(n_seg):
        sn = (s + 1) % n_seg
        bm_cr.faces.new((top_o[s], top_o[sn], top_i[sn], top_i[s]))
        bm_cr.faces.new((bot_i[s], bot_i[sn], bot_o[sn], bot_o[s]))
    add_mesh_obj("Cricoid_Cartilage", bm_cr, mats["cartilage"], parent=larynx_root)

    # 5c. Hyoid Bone (U-shaped bone floating above thyroid cartilage)
    bm_hy = bmesh.new()
    pts_hy, rads_hy = [], []
    for k in range(17):
        t = (k / 16.0) * 2.0 - 1.0  # -1..+1
        ang = t * math.pi * 0.62
        x = math.sin(ang) * 0.095
        y = -math.cos(ang) * 0.088 + 0.015
        z = 0.145 + abs(t) * 0.018
        pts_hy.append(Vector((x, y, z)))
        rads_hy.append((0.011 - abs(t) * 0.004, 0.014 - abs(t) * 0.005))
    add_tube_along_curve(bm_hy, pts_hy, rads_hy, n_sides=8)
    add_mesh_obj("Hyoid_Bone", bm_hy, mats["bone"], parent=larynx_root)

    # 5d. Thyroid Cartilage (Child of Thyroid_Pivot at Cricothyroid Joint so CT tilts it forward!)
    thyroid_pivot = add_empty("Thyroid_Pivot", location=(0.0, 0.025, -0.025), parent=larynx_root)
    bm_th = bmesh.new()
    # Build V-shaped bilateral thyroid laminae shield with Adam's apple notch!
    n_u = 18  # around shield from left posterior horn -> front prominence -> right posterior horn
    n_v = 6   # vertical rows
    outer_grid, inner_grid = [], []
    thick = 0.013
    for iv in range(n_v):
        vf = iv / (n_v - 1)  # 0 = lower border, 1 = upper border
        o_row, i_row = [], []
        for iu in range(n_u):
            uf = (iu / (n_u - 1)) * 2.0 - 1.0  # -1 (left back) .. 0 (anterior notch) .. +1 (right back)
            au = abs(uf)
            # V-shield geometry (prominent anteriorly at uf=0, y=-0.125!)
            x = uf * 0.092
            y = lerp(-0.128, 0.022, au ** 1.15) - (0.014 * vf * (1.0 - au))  # Adam's apple forward flare
            # Superior thyroid V-notch dipped right at midline (uf=0, vf=1)
            notch = (1.0 - smoothstep(0.0, 0.28, au)) * 0.028 * vf
            # Superior horns rising at posterior corners (au > 0.85)
            horn = smoothstep(0.82, 1.0, au) * 0.040 * vf
            z = lerp(0.015, 0.118, vf) - notch + horn
            p_out = Vector((x, y, z))
            # Offset inward slightly along radial direction
            inward = Vector((-uf * 0.8, 0.65, 0.0)).normalized() * thick
            o_row.append(p_out)
            i_row.append(p_out + inward)
        outer_grid.append(o_row)
        inner_grid.append(i_row)

    loft_rings(bm_th, outer_grid, close_ring=False)
    loft_rings(bm_th, [list(reversed(r)) for r in inner_grid], close_ring=False)
    # Close perimeter edges cleanly
    bm_th.verts.ensure_lookup_table()
    # Connect top/bottom/side border strips
    def stitch_strip(a_pts, b_pts):
        va = [bm_th.verts.new(p) for p in a_pts]
        vb = [bm_th.verts.new(p) for p in b_pts]
        for k in range(len(va) - 1):
            bm_th.faces.new((va[k], va[k + 1], vb[k + 1], vb[k]))
    stitch_strip(outer_grid[-1], inner_grid[-1])
    stitch_strip(inner_grid[0], outer_grid[0])
    stitch_strip([r[0] for r in outer_grid], [r[0] for r in inner_grid])
    stitch_strip([r[-1] for r in inner_grid], [r[-1] for r in outer_grid])
    add_mesh_obj("Thyroid_Cartilage", bm_th, mats["cartilage_translucent"], parent=thyroid_pivot)

    # 5e. Cricothyroid (CT) Muscles — bilateral fan bundles tilting thyroid cartilage forward!
    for side, name in [(1.0, "CT_Muscle_Left"), (-1.0, "CT_Muscle_Right")]:
        bm_ct = bmesh.new()
        # Pars recta + pars obliqua bundles
        for b_idx, (x0, y0, x1, y1, z1) in enumerate([
            (0.030, -0.068, 0.056, -0.065, 0.006),
            (0.048, -0.052, 0.080, -0.018, 0.002),
        ]):
            pts = [
                Vector((side * x0, y0, -0.036)),
                Vector((side * lerp(x0, x1, 0.5), lerp(y0, y1, 0.5) - 0.008, -0.015)),
                Vector((side * x1, y1, z1))
            ]
            add_tube_along_curve(bm_ct, pts, [0.012, 0.015, 0.011], n_sides=8)
        add_mesh_obj(name, bm_ct, mats["ct_muscle"], parent=larynx_root)

    # 5f. Paired Arytenoid Cartilages (pyramidal pivots at posterior glottis)
    for side, name in [(1.0, "Arytenoid_Left"), (-1.0, "Arytenoid_Right")]:
        bm_ar = bmesh.new()
        rings_ar = [
            [Vector((side * (0.020 + math.cos(th) * 0.016), 0.048 + math.sin(th) * 0.018, 0.028)) for th in [i * math.tau / 10 for i in range(10)]],
            [Vector((side * (0.022 + math.cos(th) * 0.012), 0.052 + math.sin(th) * 0.012, 0.052)) for th in [i * math.tau / 10 for i in range(10)]],
            [Vector((side * (0.018 + math.cos(th) * 0.005), 0.055 + math.sin(th) * 0.006, 0.072)) for th in [i * math.tau / 10 for i in range(10)]],
        ]
        loft_rings(bm_ar, rings_ar, close_ring=True, cap_start=True, cap_end=True)
        add_mesh_obj(name, bm_ar, mats["cartilage"], parent=larynx_root)

    # 5g. Bilateral Vocal Folds (Vocalis / Thyroarytenoid TA Muscle + Pearlescent Vocal Ligament!)
    # With 3 real Blender Shape Keys: VF_Stretch (CT), VF_Thicken (TA), VF_Open (Breathy gap)
    for side, name in [(1.0, "VocalFold_Left"), (-1.0, "VocalFold_Right")]:
        bm_vf = bmesh.new()
        n_len = 14
        n_rad = 10
        rings_vf = []
        y_front, y_back = -0.095, 0.042
        for i in range(n_len):
            u = i / (n_len - 1)  # 0 = anterior commissure, 1 = posterior vocal process
            y = lerp(y_front, y_back, u)
            # Natural slender teardrop fold cross-section (medial edge facing x=0!)
            bulge = math.sin(u * math.pi) ** 0.65
            medial_x = side * lerp(0.003, 0.009, u)  # tiny balanced glottal chink
            width_x = 0.016 + 0.016 * bulge
            height_z = 0.012 + 0.011 * bulge
            cx = medial_x + side * width_x * 0.52
            cz = 0.036
            ring = []
            for s in range(n_rad):
                th = (s / n_rad) * math.tau
                lx = math.cos(th) * width_x * 0.5
                lz = math.sin(th) * height_z * 0.5
                ring.append(Vector((cx + lx, y, cz + lz)))
            rings_vf.append(ring)
        loft_rings(bm_vf, rings_vf, close_ring=True, cap_start=True, cap_end=True)
        vf_obj = add_mesh_obj(name, bm_vf, mats["vocal_fold"], parent=larynx_root)

        # Shape Key 1: VF_Stretch (CT tilts thyroid forward -> elongates & thins vocal folds!)
        def sk_stretch(co, _, s=side):
            front_w = smoothstep(0.042, -0.095, co.y)
            co.y -= 0.038 * front_w
            # Thins vertically & medially when stretched for high head/mix notes
            co.z = 0.036 + (co.z - 0.036) * 0.68
            co.x = s * (abs(co.x) * 0.80)
            return co

        # Shape Key 2: VF_Thicken (TA chest voice engagement -> thicker, bulkier vocalis belly!)
        def sk_thicken(co, _, s=side):
            mid = math.sin(clamp((co.y - (-0.095)) / 0.137, 0.0, 1.0) * math.pi)
            co.z = 0.036 + (co.z - 0.036) * (1.0 + 0.72 * mid)
            # Swells medially toward midline for firm thick chest closure
            co.x += s * (0.009 * mid) if abs(co.x) > 0.015 else -s * (0.002 * mid)
            return co

        # Shape Key 3: VF_Open (Glottal abduction -> V-shaped posterior breathy gap!)
        def sk_open(co, _, s=side):
            post_w = smoothstep(-0.092, 0.042, co.y)
            co.x += s * 0.036 * post_w
            return co

        add_shape_key_from_fn(vf_obj, "VF_Stretch", sk_stretch)
        add_shape_key_from_fn(vf_obj, "VF_Thicken", sk_thicken)
        add_shape_key_from_fn(vf_obj, "VF_Open", sk_open)

    # 5h. Epiglottis (Curved leaf-shaped elastic cartilage above vocal folds)
    bm_ep = bmesh.new()
    ep_grid = []
    for iv in range(8):
        vf = iv / 7.0  # 0 = stem behind thyroid, 1 = curved upper leaf tip
        row = []
        w = 0.012 + math.sin(vf * math.pi * 0.85) * 0.040
        y = lerp(-0.078, -0.010, vf ** 1.2)
        z = lerp(0.055, 0.185, vf)
        for iu in range(9):
            uf = (iu / 8.0) * 2.0 - 1.0
            x = uf * w
            # Slight concave curl posteriorly
            y_c = y - (1.0 - uf * uf) * 0.018
            row.append(Vector((x, y_c, z)))
        ep_grid.append(row)
    loft_rings(bm_ep, ep_grid, close_ring=False)
    add_mesh_obj("Epiglottis_Leaf", bm_ep, mats["epiglottis"], parent=larynx_root)


# ---------------------------------------------------------------------------
# 6. VOCAL TRACT ARTICULATORS (Mandible Jaw, Hard Palate, Soft Palate/Velum, Tongue, Airway)
# ---------------------------------------------------------------------------
def build_vocal_tract_articulators(head_root, mats):
    """Built in local coordinates of head_root at Blender (0, 0.01, 0.88)."""
    # 6a. Mandible (Lower Jawbone) — child of TMJ Mandible_Pivot!
    jaw_pivot = add_empty("Mandible_Pivot", location=(0.0, -0.03, 0.21), parent=head_root)
    bm_jaw = bmesh.new()
    pts_j, rads_j = [], []
    # Continuous sculpted bone: Left TMJ condyle -> gonial angle -> chin symphysis -> right angle -> right condyle
    jaw_knots = [
        ( 0.155,  0.000,  0.000, 0.015),  # Left condyle (TMJ)
        ( 0.150, -0.025, -0.085, 0.018),  # Left ramus
        ( 0.135, -0.075, -0.145, 0.020),  # Left gonial angle
        ( 0.085, -0.170, -0.165, 0.020),  # Left body
        ( 0.000, -0.228, -0.172, 0.024),  # Chin symphysis!
        (-0.085, -0.170, -0.165, 0.020),  # Right body
        (-0.135, -0.075, -0.145, 0.020),  # Right gonial angle
        (-0.150, -0.025, -0.085, 0.018),  # Right ramus
        (-0.155,  0.000,  0.000, 0.015),  # Right condyle
    ]
    # Subdivide smoothly via Catmull-Rom-like midpoint smoothing
    for i in range(len(jaw_knots) - 1):
        a, b = jaw_knots[i], jaw_knots[i + 1]
        for s in range(3):
            t = s / 3.0
            pts_j.append(Vector((lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t))))
            rads_j.append((lerp(a[3], b[3], t) * 0.72, lerp(a[3], b[3], t) * 1.15))
    pts_j.append(Vector(jaw_knots[-1][:3]))
    rads_j.append((0.011, 0.016))
    add_tube_along_curve(bm_jaw, pts_j, rads_j, n_sides=8)
    add_mesh_obj("Mandible_Jaw", bm_jaw, mats["bone"], parent=jaw_pivot)

    # 6b. Hard Palate Dome (bony roof of oral cavity)
    bm_hp = bmesh.new()
    hp_grid = []
    for iv in range(8):
        vf = iv / 7.0  # 0 = upper incisors front, 1 = junction with soft palate
        y = lerp(-0.225, -0.065, vf)
        z_arch = 0.215 + math.sin(vf * math.pi * 0.85) * 0.042
        w = lerp(0.065, 0.095, math.sin(vf * math.pi * 0.7 + 0.2))
        row = []
        for iu in range(11):
            uf = (iu / 10.0) * 2.0 - 1.0
            x = uf * w
            z = z_arch - (uf * uf) * 0.036
            row.append(Vector((x, y, z)))
        hp_grid.append(row)
    loft_rings(bm_hp, hp_grid, close_ring=False)
    add_mesh_obj("HardPalate_Arch", bm_hp, mats["bone"], parent=head_root)

    # 6c. Soft Palate / Velum & Uvula (with Shape Key VelumLift!)
    bm_sp = bmesh.new()
    sp_outer, sp_inner = [], []
    thick_sp = 0.015
    for iv in range(10):
        vf = iv / 9.0  # 0 = attached to hard palate, 1 = hanging uvula tip
        y = lerp(-0.068, 0.058, vf)
        # Resting/drooping velum curves down toward tongue back
        z_mid = lerp(0.242, 0.132, vf ** 1.35)
        w = lerp(0.092, 0.016, vf ** 1.45)  # tapers smoothly into uvula!
        ro, ri = [], []
        for iu in range(9):
            uf = (iu / 8.0) * 2.0 - 1.0
            x = uf * w
            z = z_mid - (uf * uf) * 0.025 * (1.0 - vf * 0.7)
            ro.append(Vector((x, y, z + thick_sp * 0.5)))
            ri.append(Vector((x, y, z - thick_sp * 0.5)))
        sp_outer.append(ro)
        sp_inner.append(ri)
    loft_rings(bm_sp, sp_outer, close_ring=False)
    loft_rings(bm_sp, [list(reversed(r)) for r in sp_inner], close_ring=False)
    sp_obj = add_mesh_obj("SoftPalate_Velum", bm_sp, mats["velum"], parent=head_root)

    # Shape Key: VelumLift (arches soft palate & uvula UP and BACK to seal nasopharynx!)
    def sk_velum_lift(co, _):
        back_w = smoothstep(-0.068, 0.058, co.y)
        co.z += 0.115 * (back_w ** 1.15)
        co.y += 0.028 * (back_w ** 1.4)
        return co

    add_shape_key_from_fn(sp_obj, "VelumLift", sk_velum_lift)

    # 6d. Sculpted Muscular Tongue (Tip, Dorsum, and Deep Pharyngeal Tongue Root!)
    bm_tg = bmesh.new()
    # Spine curve of tongue from anterior tip -> high arched dorsum -> posterior pharyngeal root
    tg_curve = [
        (-0.210, 0.125, 0.022, 0.014),  # Tip behind lower incisors
        (-0.175, 0.150, 0.052, 0.026),  # Blade
        (-0.125, 0.172, 0.068, 0.036),  # Anterior dorsum
        (-0.065, 0.178, 0.072, 0.044),  # Mid dorsum
        (-0.012, 0.155, 0.068, 0.048),  # Posterior dorsum
        ( 0.024, 0.105, 0.060, 0.044),  # Upper tongue root (faces pharynx!)
        ( 0.028, 0.042, 0.052, 0.036),  # Deep tongue root near epiglottis
        ( 0.005, -0.010, 0.044, 0.026), # Hyoid base anchor
    ]
    pts_tg = [Vector((0.0, p[0], p[1])) for p in tg_curve]
    rads_tg = [(p[2], p[3]) for p in tg_curve]
    add_tube_along_curve(bm_tg, pts_tg, rads_tg, n_sides=14)
    tg_obj = add_mesh_obj("Tongue_Muscle", bm_tg, mats["tongue"], parent=head_root)

    # Shape Key: TongueRetract (pulls tongue body & deep root backward into pharynx = "压喉/吞音"!)
    def sk_tongue_retract(co, _):
        root_w = smoothstep(-0.20, 0.025, co.y)
        co.y += 0.062 * (0.45 + 0.55 * root_w)
        co.z -= 0.022 * root_w  # presses downward toward larynx/epiglottis!
        return co

    # Shape Key: TongueArch (forward high arch for bright vowels)
    def sk_tongue_arch(co, _):
        front_w = smoothstep(0.03, -0.14, co.y)
        co.z += 0.026 * front_w
        co.y -= 0.020 * front_w
        return co

    add_shape_key_from_fn(tg_obj, "TongueRetract", sk_tongue_retract)
    add_shape_key_from_fn(tg_obj, "TongueArch", sk_tongue_arch)

    # 6e. Translucent Pharyngeal-Oral Airway Column (shows open vs constricted resonance tract)
    bm_air = bmesh.new()
    air_pts = [
        Vector((0.0, -0.045, -0.22)),  # Supraglottic larynx exit
        Vector((0.0,  0.045, -0.06)),  # Lower pharynx
        Vector((0.0,  0.088,  0.08)),  # Mid pharynx (behind tongue root)
        Vector((0.0,  0.075,  0.19)),  # Upper pharynx (under soft palate)
        Vector((0.0, -0.040,  0.21)),  # Oral vault
        Vector((0.0, -0.200,  0.16)),  # Anterior mouth opening
    ]
    air_rads = [(0.040, 0.034), (0.048, 0.038), (0.056, 0.042), (0.060, 0.046), (0.055, 0.038), (0.042, 0.028)]
    add_tube_along_curve(bm_air, air_pts, air_rads, n_sides=12, cap_ends=False)
    add_mesh_obj("Pharynx_Airway", bm_air, mats["airway"], parent=head_root)

    # 6f. Sculpted Upper & Lower Lips (Vermilion contour hugging head shell with 3 real Shape Keys!)
    bm_lip = bmesh.new()
    n_loop = 32
    n_tube = 10
    z_mid = 0.162
    lip_rings = []
    # Build closed loop centerline around mouth opening
    center_pts = []
    for i in range(n_loop):
        th = (i / n_loop) * math.tau
        cx, sz = math.cos(th), math.sin(th)
        # Upper lip has delicate Cupid's bow dip right at midline; lower lip is smoothly full
        cupid = 0.0
        if sz > 0.0:
            cupid = math.sin(clamp(abs(cx) * 3.2, 0.0, 1.0) * math.pi) * 0.005 * sz - (1.0 - min(1.0, abs(cx) * 4.5)) * 0.003 * sz
        x = cx * 0.072
        y = -0.270 + (cx * cx) * 0.042 + (0.004 if sz < 0 else 0.0)
        z = z_mid + sz * (0.015 if sz >= 0 else 0.017) + cupid
        center_pts.append((Vector((x, y, z)), cx, sz))

    forward_ref = Vector((0.0, -1.0, 0.0))
    for i in range(n_loop):
        p_cur, cx, sz = center_pts[i]
        p_prev = center_pts[(i - 1) % n_loop][0]
        p_next = center_pts[(i + 1) % n_loop][0]
        tang = (p_next - p_prev).normalized()
        n_rad = tang.cross(forward_ref).normalized()
        n_depth = n_rad.cross(tang).normalized()
        # Plump vermilion belly near midline, tapering gracefully to commissures
        fullness = 0.45 + 0.55 * (abs(sz) ** 0.72)
        r_depth = 0.0145 * fullness
        r_height = (0.0125 if sz >= 0 else 0.0145) * fullness
        ring = []
        for s in range(n_tube):
            ph = (s / n_tube) * math.tau
            pt = p_cur + n_depth * (math.cos(ph) * r_depth) + n_rad * (math.sin(ph) * r_height)
            ring.append(pt)
        lip_rings.append(ring)
    # Close loop seamlessly by appending first ring
    lip_rings.append([p.copy() for p in lip_rings[0]])
    loft_rings(bm_lip, lip_rings, close_ring=True, cap_start=False, cap_end=False)
    lip_obj = add_mesh_obj("Lips_Mesh", bm_lip, mats["lips"], parent=head_root)

    # Shape Key 1: Lip_Open (vertical jaw-coupled opening for /a/ and high-note release)
    def sk_lip_open(co, _):
        corner_fade = 1.0 - smoothstep(0.035, 0.078, abs(co.x)) * 0.55
        if co.z < z_mid:
            low_w = smoothstep(z_mid, z_mid - 0.020, co.z) * corner_fade
            co.z -= 0.064 * low_w
            co.y += 0.020 * low_w
        else:
            up_w = smoothstep(z_mid, z_mid + 0.020, co.z) * corner_fade
            co.z += 0.010 * up_w
            co.y -= 0.006 * up_w
        return co

    # Shape Key 2: Lip_Round (vowel modification /ɔ/ /o/ /u/ megaphone funnel!)
    def sk_lip_round(co, _):
        x_norm = clamp(abs(co.x) / 0.075, 0.0, 1.0)
        co.x *= 1.0 - 0.34 * (0.35 + 0.65 * x_norm)
        co.y -= 0.044 * (1.0 - 0.38 * x_norm)
        # Round vertical opening gently into an O-aperture
        dz = co.z - z_mid
        co.z = z_mid + dz * 1.18 - (0.010 * (1.0 - x_norm) if dz < 0 else -0.006 * (1.0 - x_norm))
        return co

    # Shape Key 3: Lip_Spread (horizontal tension / 咧嘴扯高音 warning!)
    def sk_lip_spread(co, _):
        x_norm = clamp(abs(co.x) / 0.075, 0.0, 1.0)
        co.x *= 1.0 + 0.28 * (0.4 + 0.6 * x_norm)
        co.y += 0.024 * x_norm
        co.z = z_mid + (co.z - z_mid) * 0.68
        return co

    add_shape_key_from_fn(lip_obj, "Lip_Open", sk_lip_open)
    add_shape_key_from_fn(lip_obj, "Lip_Round", sk_lip_round)
    add_shape_key_from_fn(lip_obj, "Lip_Spread", sk_lip_spread)


# ---------------------------------------------------------------------------
# 7. VOLUMETRIC RESONANCE CHAMBER NODES (Chest, Mask, Cranial Head)
# ---------------------------------------------------------------------------
def build_resonance_chambers(head_root, mats):
    def make_orb(name, loc, scale_xyz, mat, parent=None):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=1.0)
        for v in bm.verts:
            v.co.x *= scale_xyz[0]
            v.co.y *= scale_xyz[1]
            v.co.z *= scale_xyz[2]
        return add_mesh_obj(name, bm, mat, parent=parent, location=loc)

    make_orb("Resonance_Chest", (0.0, -0.09, 0.03), (0.24, 0.14, 0.22), mats["res_chest"], parent=None)
    make_orb("Resonance_Mask", (0.0, -0.17, 0.29), (0.14, 0.11, 0.10), mats["res_mask"], parent=head_root)
    make_orb("Resonance_Head", (0.0,  0.00, 0.48), (0.19, 0.20, 0.16), mats["res_head"], parent=head_root)


# ---------------------------------------------------------------------------
# MAIN BUILD & EXPORT PIPELINE
# ---------------------------------------------------------------------------
def main():
    clear_scene()

    mats = {
        "body_glass": make_material("Mat_BodyGlass", (0.72, 0.80, 0.88), roughness=0.22, metallic=0.05, alpha=0.14),
        "head_glass_l": make_material("Mat_HeadGlass_L", (0.74, 0.82, 0.90), roughness=0.20, metallic=0.05, alpha=0.18),
        "head_glass_r": make_material("Mat_HeadGlass_R", (0.74, 0.82, 0.90), roughness=0.20, metallic=0.05, alpha=0.18),
        "bone": make_material("Mat_Bone", (0.86, 0.83, 0.77), roughness=0.52),
        "ribs": make_material("Mat_Ribs", (0.80, 0.84, 0.86), roughness=0.45),
        "lungs": make_material("Mat_Lungs", (0.22, 0.72, 0.90), roughness=0.35, alpha=0.22),
        "bronchi": make_material("Mat_Bronchi", (0.28, 0.84, 0.96), roughness=0.32, alpha=0.86, emission_color=(0.14, 0.74, 0.92), emission_strength=0.38),
        "diaphragm": make_material("Mat_Diaphragm", (0.10, 0.76, 0.58), roughness=0.42, emission_color=(0.05, 0.50, 0.38), emission_strength=0.30),
        "abs": make_material("Mat_Abs", (0.12, 0.68, 0.56), roughness=0.48, alpha=0.42),
        "scm": make_material("Mat_SCM", (0.50, 0.56, 0.64), roughness=0.46),
        "trap": make_material("Mat_Trapezius", (0.48, 0.54, 0.62), roughness=0.48, alpha=0.72),
        "cartilage": make_material("Mat_Cartilage", (0.64, 0.82, 0.90), roughness=0.35),
        "cartilage_soft": make_material("Mat_CartilageSoft", (0.58, 0.76, 0.85), roughness=0.40, alpha=0.82),
        "cartilage_translucent": make_material("Mat_ThyroidGlass", (0.52, 0.80, 0.92), roughness=0.25, alpha=0.46),
        "ct_muscle": make_material("Mat_CTMuscle", (0.08, 0.65, 0.88), roughness=0.40, emission_color=(0.05, 0.45, 0.75), emission_strength=0.25),
        "vocal_fold": make_material("Mat_VocalFold", (0.94, 0.88, 0.84), roughness=0.28, emission_color=(0.15, 0.65, 0.50), emission_strength=0.22),
        "epiglottis": make_material("Mat_Epiglottis", (0.85, 0.68, 0.58), roughness=0.45),
        "velum": make_material("Mat_SoftPalate", (0.22, 0.76, 0.62), roughness=0.40),
        "tongue": make_material("Mat_Tongue", (0.82, 0.46, 0.48), roughness=0.46),
        "lips": make_material("Mat_Lips", (0.84, 0.44, 0.48), roughness=0.38, alpha=0.88, emission_color=(0.35, 0.14, 0.18), emission_strength=0.14),
        "airway": make_material("Mat_Airway", (0.12, 0.68, 0.92), roughness=0.30, alpha=0.14),
        "res_chest": make_material("Mat_ResChest", (0.08, 0.68, 0.92), roughness=0.3, alpha=0.12, emission_color=(0.08, 0.68, 0.92), emission_strength=0.6),
        "res_mask": make_material("Mat_ResMask", (0.10, 0.78, 0.95), roughness=0.3, alpha=0.14, emission_color=(0.10, 0.78, 0.95), emission_strength=0.8),
        "res_head": make_material("Mat_ResHead", (0.10, 0.82, 0.62), roughness=0.3, alpha=0.14, emission_color=(0.10, 0.82, 0.62), emission_strength=0.8),
    }

    # Build hierarchical roots
    head_root = add_empty("Head_Root", location=(0.0, 0.01, 0.88))
    larynx_root = add_empty("Larynx_Root", location=(0.0, -0.055, 0.60))

    # 1. Outer translucent glass shells
    build_body_shell(mats["body_glass"])
    build_head_shell_halves(head_root, mats["head_glass_l"], mats["head_glass_r"])

    # 2. Skeletal core & expanding ribcage
    build_spine(mats["bone"])
    build_sternum_clavicles(mats["bone"])
    build_ribcage(mats["ribs"])

    # 3. Power / Breath & Support subsystem
    build_lungs(mats["lungs"])
    build_bronchi_tree(mats["bronchi"])
    build_diaphragm(mats["diaphragm"])
    build_transversus_abs(mats["abs"])
    build_pelvic_floor(mats["abs"])

    # 4. Anti-tension Red-Zone muscles
    build_scm_muscles(mats["scm"])
    build_trapezius(mats["trap"])

    # 5. Micro-anatomical Larynx
    build_larynx_assembly(larynx_root, mats)

    # 6. Vocal tract articulators
    build_vocal_tract_articulators(head_root, mats)

    # 7. Acoustic resonance chambers
    build_resonance_chambers(head_root, mats)

    # Save native .blend file so user can also inspect/sculpt in Blender desktop
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)

    # Export optimized binary glTF 2.0 (.glb) with Morph Targets (Shape Keys) & PBR Materials!
    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format="GLB",
        export_yup=True,
        export_apply=False,          # Keep Shape Keys intact!
        export_morph=True,
        export_morph_normal=True,
        export_normals=True,
        export_materials="EXPORT",
        export_texcoords=False,
        export_colors=False,
        export_cameras=False,
        export_lights=False,
    )

    total_verts = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == "MESH")
    total_polys = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    sk_summary = {
        o.name: [kb.name for kb in o.data.shape_keys.key_blocks if kb.name != "Basis"]
        for o in bpy.data.objects
        if o.type == "MESH" and o.data.shape_keys
    }
    print(f"EXPORTED GLB: {GLB_PATH} ({os.path.getsize(GLB_PATH) / 1024:.1f} KB)")
    print(f"TOTAL MESHES: {sum(1 for o in bpy.data.objects if o.type == 'MESH')} | VERTS: {total_verts} | POLYS: {total_polys}")
    print(f"SHAPE KEYS: {sk_summary}")


if __name__ == "__main__":
    main()
