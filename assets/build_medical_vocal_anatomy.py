"""
Vocalab Studio 3.0 — Medical-Grade Holographic 3D Vocal Anatomy Builder (Blender 4.0+)
=======================================================================================
Builds `vocal_anatomy.glb` by combining real medical CT/MRI & sculpted human anatomy
from `open-anatomy-3d` (CC BY 4.0: BodyParts3D © DBCLS, Human Reference Atlas HuBMAP,
MakeHuman CC0) with precision micro-larynx vocal folds, CT bands, soft palate, and
baked real-time Blender Shape Keys (Morph Targets).

Source coordinates (open-anatomy-3d OBJ files): glTF Y-up meters, +Z anterior.
Studio normalized frame (Blender Z-up):
  X_bl = x_raw * SCALE
  Y_bl = -z_raw * SCALE   (anterior = -Y_bl -> exports to glTF +Z)
  Z_bl = (y_raw - Y0) * SCALE  (superior = +Z_bl -> exports to glTF +Y)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

ROOT_DIR = "/home/antigravity/vocal-biomech-3d"
OBJ_DIR = os.path.join(ROOT_DIR, "out", "anatomy_src", "objs")
OUT_DIR = os.path.join(ROOT_DIR, "out")
os.makedirs(OUT_DIR, exist_ok=True)
GLB_PATH = os.path.join(OUT_DIR, "vocal_anatomy.glb")
BLEND_PATH = os.path.join(OUT_DIR, "vocal_anatomy.blend")

Y0 = 1.290   # Center vertical elevation in meters (mid-chest/collarbone)
SCALE = 2.85 # Scale so upper bust (y=0.95..1.62m) spans ~1.90 Studio units


def raw_to_bl(x, y, z):
    return Vector((x * SCALE, -z * SCALE, (y - Y0) * SCALE))


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def lerp(a, b, t):
    return a + (b - a) * t


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / max(1e-9, e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, color, roughness=0.4, alpha=1.0, emission=(0, 0, 0), em_str=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    if alpha < 0.999:
        mat.blend_method = "BLEND"
    return mat


def set_smooth(mesh):
    n = len(mesh.polygons)
    if n > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * n)
    mesh.update()


def add_empty(name, location=(0.0, 0.0, 0.0), parent=None):
    emp = bpy.data.objects.new(name, None)
    emp.location = location
    bpy.context.collection.objects.link(emp)
    if parent is not None:
        emp.parent = parent
    return emp


def add_shape_key_from_fn(obj, key_name, deform_fn):
    if obj.data.shape_keys is None:
        obj.shape_key_add(name="Basis", from_mix=False)
    sk = obj.shape_key_add(name=key_name, from_mix=False)
    basis = obj.data.shape_keys.key_blocks["Basis"]
    for i, bv in enumerate(basis.data):
        sk.data[i].co = deform_fn(bv.co.copy(), i)
    sk.value = 0.0
    return sk


def load_obj_as_bmesh(filename, keep_fn=None, shift_origin=None):
    """Parses world-space Y-up OBJ directly into Blender Z-up bmesh with optional vertex filter."""
    path = os.path.join(OBJ_DIR, filename)
    raw_verts = []
    faces = []
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            if line.startswith("v "):
                _, sx, sy, sz = line.split()
                raw_verts.append((float(sx), float(sy), float(sz)))
            elif line.startswith("f "):
                parts = line.split()[1:]
                idxs = [int(p.split("/")[0]) - 1 for p in parts]
                if len(idxs) >= 3:
                    faces.append(idxs)

    bm = bmesh.new()
    vmap = {}
    origin_off = Vector(shift_origin) if shift_origin is not None else Vector((0, 0, 0))

    for i, (rx, ry, rz) in enumerate(raw_verts):
        if keep_fn is not None and not keep_fn(rx, ry, rz):
            continue
        p = raw_to_bl(rx, ry, rz) - origin_off
        vmap[i] = bm.verts.new(p)

    for f_idxs in faces:
        if all(i in vmap for i in f_idxs):
            try:
                bm.faces.new([vmap[i] for i in f_idxs])
            except ValueError:
                pass

    # Clean up isolated vertices left by cropping
    bm.verts.ensure_lookup_table()
    loose = [v for v in bm.verts if len(v.link_faces) == 0]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    return bm


def create_obj_from_bmesh(name, bm, material=None, parent=None, location=(0, 0, 0),
                          decimate_ratio=1.0, recalc_normals=False):
    if recalc_normals and len(bm.faces) > 0:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.normal_update()
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.validate(verbose=False)
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    if material is not None:
        obj.data.materials.append(material)
    if parent is not None:
        obj.parent = parent

    if decimate_ratio < 0.995 and len(obj.data.polygons) > 300:
        mod = obj.modifiers.new(name="Decimate", type="DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = decimate_ratio
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.select_set(False)
        obj.data.validate(verbose=False)
        set_smooth(obj.data)

    return obj


# ---------------------------------------------------------------------------
# Procedural Helpers for Micro-Larynx Vocal Folds & Soft Palate Velum
# ---------------------------------------------------------------------------
def loft_rings(bm, rings, close_ring=True, cap_start=False, cap_end=False):
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    n_seg = len(rings[0])
    for r in range(len(bm_rings) - 1):
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        cnt = n_seg if close_ring else n_seg - 1
        for i in range(cnt):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            except ValueError:
                pass
    if cap_start and close_ring:
        cv = bm.verts.new(sum(rings[0], Vector()) / len(rings[0]))
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((bm_rings[0][j], bm_rings[0][i], cv))
            except ValueError:
                pass
    if cap_end and close_ring:
        cv = bm.verts.new(sum(rings[-1], Vector()) / len(rings[-1]))
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((bm_rings[-1][i], bm_rings[-1][j], cv))
            except ValueError:
                pass


def add_tube_along_curve(bm, points, radii, n_sides=10, cap_ends=True):
    n = len(points)
    if n < 2:
        return
    tangents = []
    for i in range(n):
        t = (points[1] - points[0]) if i == 0 else ((points[-1] - points[-2]) if i == n - 1 else (points[i + 1] - points[i - 1]))
        t = t.normalized() if t.length > 1e-6 else Vector((0, 0, 1))
        tangents.append(t)
    up = Vector((0, 0, 1)) if abs(tangents[0].z) < 0.9 else Vector((1, 0, 0))
    normal = tangents[0].cross(up).normalized()
    binormal = tangents[0].cross(normal).normalized()
    rings = []
    for i in range(n):
        if i > 0:
            axis = tangents[i - 1].cross(tangents[i])
            if axis.length > 1e-6:
                ang = math.acos(clamp(tangents[i - 1].dot(tangents[i]), -1.0, 1.0))
                rot = Matrix.Rotation(ang, 3, axis.normalized())
                normal = (rot @ normal).normalized()
                binormal = tangents[i].cross(normal).normalized()
        rx, ry = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        rings.append([points[i] + normal * (math.cos(s / n_sides * math.tau) * rx) + binormal * (math.sin(s / n_sides * math.tau) * ry) for s in range(n_sides)])
    loft_rings(bm, rings, close_ring=True, cap_start=cap_ends, cap_end=cap_ends)


def build_micro_larynx(larynx_root, mats):
    """
    Precision animated micro-larynx centered inside real BodyParts3D larynx location.
    Provides unmistakable V-shaped vocal folds, arytenoids, thyroid shield, and glowing CT bands
    for the `喉部` macro view!
    """
    # Cricoid ring
    bm_cr = bmesh.new()
    rings_cr = []
    n_seg = 24
    for row_z, rs in [(-0.042, 0.98), (-0.008, 1.0), (0.022, 0.96)]:
        ring = []
        for s in range(n_seg):
            th = (s / n_seg) * math.tau
            cx, sy = math.cos(th), math.sin(th)
            post_tall = max(0.0, sy) * (0.036 if row_z > 0 else 0.0)
            ring.append(Vector((cx * 0.056 * rs, sy * 0.054 * rs, row_z + post_tall)))
        rings_cr.append(ring)
    loft_rings(bm_cr, rings_cr, close_ring=True)
    create_obj_from_bmesh("Cricoid_Ring", bm_cr, mats["cartilage"], parent=larynx_root, recalc_normals=True)

    # Thyroid shield (child of Thyroid_Pivot so CT contraction rocks it forward!)
    thyroid_pivot = add_empty("Thyroid_Pivot", location=(0.0, 0.018, -0.020), parent=larynx_root)
    bm_th = bmesh.new()
    n_u, n_v = 18, 6
    outer_g = []
    for iv in range(n_v):
        vf = iv / (n_v - 1)
        row = []
        for iu in range(n_u):
            uf = (iu / (n_u - 1)) * 2.0 - 1.0
            au = abs(uf)
            x = uf * 0.072
            y = lerp(-0.098, 0.018, au ** 1.15) - 0.010 * vf * (1.0 - au)
            notch = (1.0 - smoothstep(0.0, 0.28, au)) * 0.020 * vf
            horn = smoothstep(0.82, 1.0, au) * 0.030 * vf
            z = lerp(0.012, 0.092, vf) - notch + horn
            row.append(Vector((x, y, z)))
        outer_g.append(row)
    loft_rings(bm_th, outer_g, close_ring=False)
    create_obj_from_bmesh("Thyroid_Shield", bm_th, mats["thyroid"], parent=thyroid_pivot, recalc_normals=True)

    # Bilateral glowing striated CT (Cricothyroid) muscle bands!
    for side, name in [(1.0, "CT_Muscle_Left"), (-1.0, "CT_Muscle_Right")]:
        bm_ct = bmesh.new()
        for (x0, y0, x1, y1, z1) in [
            (0.022, -0.054, 0.044, -0.052, 0.006),
            (0.038, -0.042, 0.064, -0.014, 0.002),
            (0.046, -0.030, 0.070,  0.004, -0.002),
        ]:
            pts = [
                Vector((side * x0, y0, -0.030)),
                Vector((side * lerp(x0, x1, 0.5), lerp(y0, y1, 0.5) - 0.007, -0.012)),
                Vector((side * x1, y1, z1)),
            ]
            add_tube_along_curve(bm_ct, pts, [0.0085, 0.011, 0.008], n_sides=8)
        create_obj_from_bmesh(name, bm_ct, mats["ct_muscle"], parent=larynx_root, recalc_normals=True)

    # Paired Arytenoid domes at posterior glottis
    for side, name in [(1.0, "Arytenoid_Left"), (-1.0, "Arytenoid_Right")]:
        bm_ar = bmesh.new()
        bmesh.ops.create_uvsphere(bm_ar, u_segments=14, v_segments=10, radius=0.014)
        for v in bm_ar.verts:
            v.co.z *= 1.35
            v.co.x += side * 0.018
            v.co.y += 0.038
            v.co.z += 0.034
        create_obj_from_bmesh(name, bm_ar, mats["cartilage"], parent=larynx_root, recalc_normals=True)

    # Bilateral V-shaped Vocal Folds with 3 real Shape Keys (VF_Stretch, VF_Thicken, VF_Open)!
    for side, name in [(1.0, "VocalFold_Left"), (-1.0, "VocalFold_Right")]:
        bm_vf = bmesh.new()
        n_len, n_rad = 16, 12
        rings_vf = []
        y_front, y_back = -0.076, 0.034
        for i in range(n_len):
            u = i / (n_len - 1)
            y = lerp(y_front, y_back, u)
            bulge = math.sin(u * math.pi) ** 0.65
            medial_x = side * lerp(0.002, 0.007, u)
            wx = 0.013 + 0.014 * bulge
            hz = 0.010 + 0.009 * bulge
            cx = medial_x + side * wx * 0.52
            cz = 0.030
            rings_vf.append([
                Vector((cx + math.cos(s / n_rad * math.tau) * wx * 0.5, y, cz + math.sin(s / n_rad * math.tau) * hz * 0.5))
                for s in range(n_rad)
            ])
        loft_rings(bm_vf, rings_vf, close_ring=True, cap_start=True, cap_end=True)
        vf_obj = create_obj_from_bmesh(name, bm_vf, mats["vocal_fold"], parent=larynx_root, recalc_normals=True)

        def sk_stretch(co, _, s=side):
            fw = smoothstep(0.034, -0.076, co.y)
            co.y -= 0.032 * fw
            co.z = 0.030 + (co.z - 0.030) * 0.66
            co.x = s * (abs(co.x) * 0.78)
            return co

        def sk_thicken(co, _, s=side):
            mid = math.sin(clamp((co.y - (-0.076)) / 0.110, 0.0, 1.0) * math.pi)
            co.z = 0.030 + (co.z - 0.030) * (1.0 + 0.72 * mid)
            co.x += s * (0.007 * mid) if abs(co.x) > 0.012 else -s * (0.0015 * mid)
            return co

        def sk_open(co, _, s=side):
            pw = smoothstep(-0.074, 0.034, co.y)
            co.x += s * 0.032 * pw
            return co

        add_shape_key_from_fn(vf_obj, "VF_Stretch", sk_stretch)
        add_shape_key_from_fn(vf_obj, "VF_Thicken", sk_thicken)
        add_shape_key_from_fn(vf_obj, "VF_Open", sk_open)


def build_soft_palate_velum(mats):
    """Sculpted translucent soft palate & uvula positioned right behind the real hard palate & above tongue."""
    bm = bmesh.new()
    # Raw coordinates: z_raw runs from +0.032 (hard palate rear) to -0.006 (uvula), y_raw from 1.472 down to 1.440
    sp_outer, sp_inner = [], []
    thick = 0.014
    for iv in range(10):
        vf = iv / 9.0
        z_raw = lerp(0.034, -0.006, vf)
        y_raw = lerp(1.474, 1.438, vf ** 1.35)
        w = lerp(0.056, 0.012, vf ** 1.45)
        ro, ri = [], []
        for iu in range(9):
            uf = (iu / 8.0) * 2.0 - 1.0
            p = raw_to_bl(uf * (w / SCALE), y_raw, z_raw)
            p.z -= (uf * uf) * 0.016 * (1.0 - vf * 0.7)
            ro.append(Vector((p.x, p.y, p.z + thick * 0.5)))
            ri.append(Vector((p.x, p.y, p.z - thick * 0.5)))
        sp_outer.append(ro)
        sp_inner.append(ri)
    loft_rings(bm, sp_outer, close_ring=False)
    loft_rings(bm, [list(reversed(r)) for r in sp_inner], close_ring=False)
    sp_obj = create_obj_from_bmesh("SoftPalate_Velum", bm, mats["velum"], recalc_normals=True)

    y_front_bl = -0.034 * SCALE
    y_back_bl = 0.006 * SCALE

    def sk_velum_lift(co, _):
        bw = smoothstep(y_front_bl, y_back_bl, co.y)
        co.z += 0.075 * (bw ** 1.15)
        co.y += 0.022 * (bw ** 1.35)
        return co

    add_shape_key_from_fn(sp_obj, "VelumLift", sk_velum_lift)
    return sp_obj


def main():
    clear_scene()

    mats = {
        "skin":       make_material("Mat_SkinXRay", (0.48, 0.72, 0.92), roughness=0.25, alpha=0.18),
        "bone":       make_material("Mat_BoneXRay", (0.56, 0.80, 0.96), roughness=0.36, alpha=0.42),
        "skull":      make_material("Mat_SkullXRay", (0.60, 0.78, 0.94), roughness=0.32, alpha=0.22),
        "teeth":      make_material("Mat_Teeth", (0.86, 0.90, 0.96), roughness=0.26, alpha=0.72),
        "lungs":      make_material("Mat_Lungs", (0.12, 0.80, 0.96), roughness=0.30, alpha=0.26, emission=(0.06, 0.65, 0.88), em_str=0.45),
        "bronchi":    make_material("Mat_Bronchi", (0.28, 0.90, 1.00), roughness=0.28, alpha=0.76, emission=(0.15, 0.80, 0.98), em_str=0.60),
        "diaphragm":  make_material("Mat_Diaphragm", (0.10, 0.88, 0.72), roughness=0.34, alpha=0.58, emission=(0.08, 0.76, 0.62), em_str=0.55),
        "muscle_bg":  make_material("Mat_MuscleAntiTension", (0.38, 0.56, 0.72), roughness=0.42, alpha=0.16),
        "larynx":     make_material("Mat_LarynxCore", (0.98, 0.62, 0.24), roughness=0.32, alpha=0.52, emission=(0.95, 0.48, 0.14), em_str=0.55),
        "cartilage":  make_material("Mat_Cartilage", (0.52, 0.84, 0.98), roughness=0.30, alpha=0.62),
        "thyroid":    make_material("Mat_Thyroid", (0.42, 0.82, 0.98), roughness=0.24, alpha=0.38),
        "ct_muscle":  make_material("Mat_CTMuscle", (0.68, 0.44, 0.98), roughness=0.34, alpha=0.88, emission=(0.55, 0.30, 0.95), em_str=0.65),
        "vocal_fold": make_material("Mat_VocalFold", (1.00, 0.82, 0.68), roughness=0.25, alpha=0.96, emission=(0.96, 0.58, 0.22), em_str=0.50),
        "tongue":     make_material("Mat_Tongue", (0.96, 0.60, 0.68), roughness=0.38, alpha=0.82, emission=(0.82, 0.40, 0.52), em_str=0.38),
        "pharynx":    make_material("Mat_Pharynx", (0.28, 0.78, 0.94), roughness=0.34, alpha=0.28, emission=(0.20, 0.65, 0.88), em_str=0.35),
        "velum":      make_material("Mat_Velum", (0.42, 0.82, 0.98), roughness=0.32, alpha=0.72, emission=(0.35, 0.70, 0.95), em_str=0.55),
    }

    # 1. REAL MakeHuman Sculpted Skin Bust (cropped cleanly below waist y>=0.955m & split into Body + Left/Right Head for Sagittal Cutaway!)
    bm_skin_body = load_obj_as_bmesh("skin.obj", keep_fn=lambda x, y, z: 0.955 <= y <= 1.408)
    skin_body = create_obj_from_bmesh("Skin_Body", bm_skin_body, mats["skin"], decimate_ratio=0.45)

    # Subtle realistic thoracic breathing rise on outer holographic skin!
    def sk_chest_breath(co, _):
        chest_w = math.exp(-(((co.z - (-0.28)) / 0.38) ** 2))
        arm_fade = 1.0 - smoothstep(0.32, 0.54, abs(co.x))
        co.x *= 1.0 + 0.055 * chest_w * arm_fade
        co.y *= 1.0 + 0.065 * chest_w * arm_fade
        return co
    add_shape_key_from_fn(skin_body, "ChestBreath", sk_chest_breath)

    bm_head_l = load_obj_as_bmesh("skin.obj", keep_fn=lambda x, y, z: y >= 1.388 and x >= -0.002)
    create_obj_from_bmesh("HeadShell_Left", bm_head_l, mats["skin"], decimate_ratio=0.58)

    bm_head_r = load_obj_as_bmesh("skin.obj", keep_fn=lambda x, y, z: y >= 1.388 and x <= 0.002)
    create_obj_from_bmesh("HeadShell_RightCutaway", bm_head_r, mats["skin"], decimate_ratio=0.58)

    # 2. REAL Skull (Split Left / Right for crystal-clear Sagittal Vocal Tract view!) + Teeth + Articulated Mandible
    bm_sk_l = load_obj_as_bmesh("skull.obj", keep_fn=lambda x, y, z: x >= -0.002)
    create_obj_from_bmesh("Skull_Left", bm_sk_l, mats["skull"], decimate_ratio=0.34)

    bm_sk_r = load_obj_as_bmesh("skull.obj", keep_fn=lambda x, y, z: x <= 0.002)
    create_obj_from_bmesh("Skull_RightCutaway", bm_sk_r, mats["skull"], decimate_ratio=0.34)

    bm_teeth = load_obj_as_bmesh("teeth.obj")
    create_obj_from_bmesh("Teeth_Mesh", bm_teeth, mats["teeth"], decimate_ratio=0.42)

    tmj_pivot_bl = raw_to_bl(0.0, 1.482, 0.004)
    jaw_pivot = add_empty("Mandible_Pivot", location=tmj_pivot_bl)
    bm_jaw = load_obj_as_bmesh("mandible.obj", shift_origin=tmj_pivot_bl)
    create_obj_from_bmesh("Mandible_Jaw", bm_jaw, mats["bone"], parent=jaw_pivot, decimate_ratio=0.68)

    # 3. REAL Thoracic Skeleton (12-pair Ribs L/R with RibExpand Shape Key, Sternum, Clavicles, Cervical & Thoracic Spine)
    for fname, name in [("ribs_l.obj", "Ribs_Left"), ("ribs_r.obj", "Ribs_Right")]:
        bm_r = load_obj_as_bmesh(fname)
        robj = create_obj_from_bmesh(name, bm_r, mats["bone"], decimate_ratio=0.34)

        def sk_rib_expand(co, _):
            # Lower ribs (z_bl from +0.16 down to -0.70) flare laterally & bucket-handle upward!
            low_w = smoothstep(0.16, -0.64, co.z)
            lat_w = smoothstep(0.05, 0.34, abs(co.x))
            co.x *= 1.0 + 0.16 * low_w
            co.y *= 1.0 + 0.10 * low_w
            co.z += 0.024 * low_w * lat_w
            return co
        add_shape_key_from_fn(robj, "RibExpand", sk_rib_expand)

    create_obj_from_bmesh("Sternum_Mesh", load_obj_as_bmesh("sternum.obj"), mats["bone"], decimate_ratio=0.55)
    create_obj_from_bmesh("Clavicle_Left", load_obj_as_bmesh("clavicle_l.obj"), mats["bone"], decimate_ratio=1.0)
    create_obj_from_bmesh("Clavicle_Right", load_obj_as_bmesh("clavicle_r.obj"), mats["bone"], decimate_ratio=1.0)
    create_obj_from_bmesh("Spine_Cervical", load_obj_as_bmesh("spine_cervical.obj"), mats["bone"], decimate_ratio=0.32)
    create_obj_from_bmesh("Spine_Thoracic", load_obj_as_bmesh("spine_thoracic.obj"), mats["bone"], decimate_ratio=0.22)

    # 4. REAL Respiratory Powerhouse (Lungs L/R, Bronchi, Trachea, Double-Domed Diaphragm)
    def sk_lung_inflate(co, _):
        low_w = smoothstep(0.10, -0.68, co.z)
        co.x *= 1.0 + 0.14 * low_w
        co.y *= 1.0 + 0.11 * low_w
        co.z -= 0.075 * (low_w ** 1.3)
        return co

    for fname, name, dec in [("lung_l.obj", "Lung_Left", 0.45), ("lung_r.obj", "Lung_Right", 0.35), ("bronchi.obj", "Bronchi_Tree", 0.85)]:
        obj = create_obj_from_bmesh(name, load_obj_as_bmesh(fname), mats["bronchi" if "Bronchi" in name else "lungs"], decimate_ratio=dec)
        add_shape_key_from_fn(obj, "LungInflate", sk_lung_inflate)

    create_obj_from_bmesh("Trachea_Mesh", load_obj_as_bmesh("trachea.obj"), mats["bronchi"], decimate_ratio=1.0)

    diag_obj = create_obj_from_bmesh("Diaphragm_Mesh", load_obj_as_bmesh("diaphragm.obj"), mats["diaphragm"], decimate_ratio=0.45)

    def sk_diag_descend(co, _):
        r_norm = clamp(math.hypot(co.x / 0.31, co.y / 0.22), 0.0, 1.0)
        center_w = 1.0 - r_norm * r_norm
        co.z -= 0.042 + 0.105 * center_w
        co.x *= 1.0 + 0.14 * (r_norm ** 0.75)
        co.y *= 1.0 + 0.10 * (r_norm ** 0.75)
        return co
    add_shape_key_from_fn(diag_obj, "DiaphragmDescend", sk_diag_descend)

    # 5. REAL Anti-Tension Neck & Trapezius Muscles (kept subtle translucent unless tension rises!)
    for fname, name in [("trapezius_l.obj", "Trapezius_Left"), ("trapezius_r.obj", "Trapezius_Right")]:
        tobj = create_obj_from_bmesh(name, load_obj_as_bmesh(fname, keep_fn=lambda x, y, z: y >= 1.18), mats["muscle_bg"], decimate_ratio=0.35)

        def sk_shrug(co, _):
            lat = smoothstep(0.10, 0.45, abs(co.x))
            co.z += 0.088 * lat
            co.y -= 0.022 * lat
            return co
        add_shape_key_from_fn(tobj, "ShoulderShrug", sk_shrug)

    for fname, name in [("neck_muscles_l.obj", "Neck_Left"), ("neck_muscles_r.obj", "Neck_Right")]:
        create_obj_from_bmesh(name, load_obj_as_bmesh(fname, keep_fn=lambda x, y, z: y >= 1.26 and abs(x) <= 0.095), mats["muscle_bg"], decimate_ratio=0.22)

    # 6. REAL Larynx Shell (pruned clean to larynx region) + Precision Animated Micro-Larynx Assembly
    larynx_center_bl = raw_to_bl(0.0, 1.388, 0.002)
    larynx_root = add_empty("Larynx_Root", location=larynx_center_bl)
    bm_lar = load_obj_as_bmesh("larynx.obj", keep_fn=lambda x, y, z: y >= 1.345 and abs(x) <= 0.045, shift_origin=larynx_center_bl)
    create_obj_from_bmesh("Larynx_Real", bm_lar, mats["larynx"], parent=larynx_root, decimate_ratio=0.18)
    build_micro_larynx(larynx_root, mats)

    # 7. REAL Vocal Tract (Tongue with Shape Keys + Pharynx + Sculpted Soft Palate Velum)
    tg_obj = create_obj_from_bmesh("Tongue_Muscle", load_obj_as_bmesh("tongue.obj"), mats["tongue"], decimate_ratio=0.65)
    tg_y_front = -0.072 * SCALE
    tg_y_back = -0.011 * SCALE

    def sk_tongue_retract(co, _):
        rw = smoothstep(tg_y_front, tg_y_back, co.y)
        co.y += 0.045 * (0.45 + 0.55 * rw)
        co.z -= 0.018 * rw
        return co

    def sk_tongue_arch(co, _):
        fw = smoothstep(tg_y_back, tg_y_front + 0.04, co.y)
        co.z += 0.020 * fw
        co.y -= 0.014 * fw
        return co
    add_shape_key_from_fn(tg_obj, "TongueRetract", sk_tongue_retract)
    add_shape_key_from_fn(tg_obj, "TongueArch", sk_tongue_arch)

    create_obj_from_bmesh("Pharynx_Wall", load_obj_as_bmesh("pharynx.obj", keep_fn=lambda x, y, z: y >= 1.368), mats["pharynx"], decimate_ratio=0.14)
    build_soft_palate_velum(mats)

    # Save native .blend & export glTF 2.0 (.glb) with Shape Keys intact
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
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
    print(f"EXPORTED MEDICAL GLB: {GLB_PATH} ({os.path.getsize(GLB_PATH) / 1024:.1f} KB)")
    print(f"TOTAL MESHES: {sum(1 for o in bpy.data.objects if o.type == 'MESH')} | VERTS: {total_verts} | POLYS: {total_polys}")
    print(f"SHAPE KEYS: {sk_summary}")


if __name__ == "__main__":
    main()
