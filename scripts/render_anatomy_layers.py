"""
Vocalab Studio 6.0 — Offline Medical-Grade Static Multi-Layer Anatomy Renderer
==============================================================================
Renders 4 tightly-cropped, zero-margin holographic X-Ray medical anatomy plates
from `assets/vocal_anatomy.blend` (CC BY 4.0: BodyParts3D + HuBMAP + MakeHuman)
using headless Blender 4.0 Cycles CPU:
  1. web/assets/layer_breath.png  — Diaphragm, lower ribs, lungs & bronchi
  2. web/assets/layer_larynx.png  — Vocal folds, CT muscles, arytenoids, thyroid/cricoid
  3. web/assets/layer_tract.png   — Sagittal cutaway: soft palate, pharynx, tongue, vocal tract
  4. web/assets/layer_posture.png — Shoulders (trapezius), neck (SCM), clavicles, jaw, C-spine
"""

import math
import os
import bpy
from mathutils import Vector

ROOT = "/home/antigravity/vocal-biomech-3d"
OUT_DIR = os.path.join(ROOT, "web", "assets")
os.makedirs(OUT_DIR, exist_ok=True)


def make_holo_mat(name, base_col, edge_col, core_opacity=0.28, edge_strength=2.2, edge_power=2.0, core_emit=0.35):
    """Creates a clean X-Ray holographic Fresnel glass/emission material in Cycles."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix_s = nt.nodes.new("ShaderNodeMixShader")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    emit = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.42

    pow_node = nt.nodes.new("ShaderNodeMath")
    pow_node.operation = "POWER"
    pow_node.inputs[1].default_value = edge_power

    # Mix color: core base_col -> rim edge_col
    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.inputs["A"].default_value = (*base_col, 1.0)
    mix_col.inputs["B"].default_value = (*edge_col, 1.0)

    # Emission strength: core_emit + rim * edge_strength
    mul_str = nt.nodes.new("ShaderNodeMath")
    mul_str.operation = "MULTIPLY"
    mul_str.inputs[1].default_value = edge_strength

    add_str = nt.nodes.new("ShaderNodeMath")
    add_str.operation = "ADD"
    add_str.inputs[1].default_value = core_emit

    # Opacity factor: clamp(core_opacity + rim * (1 - core_opacity), 0, 0.96)
    mul_op = nt.nodes.new("ShaderNodeMath")
    mul_op.operation = "MULTIPLY"
    mul_op.inputs[1].default_value = max(0.05, 0.94 - core_opacity)

    add_op = nt.nodes.new("ShaderNodeMath")
    add_op.operation = "ADD"
    add_op.inputs[1].default_value = core_opacity
    add_op.use_clamp = True

    nt.links.new(lw.outputs["Facing"], pow_node.inputs[0])
    nt.links.new(pow_node.outputs["Value"], mix_col.inputs["Factor"])
    nt.links.new(pow_node.outputs["Value"], mul_str.inputs[0])
    nt.links.new(mul_str.outputs["Value"], add_str.inputs[0])
    nt.links.new(pow_node.outputs["Value"], mul_op.inputs[0])
    nt.links.new(mul_op.outputs["Value"], add_op.inputs[0])

    nt.links.new(mix_col.outputs["Result"], emit.inputs["Color"])
    nt.links.new(add_str.outputs["Value"], emit.inputs["Strength"])

    nt.links.new(add_op.outputs["Value"], mix_s.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix_s.inputs[1])
    nt.links.new(emit.outputs["Emission"], mix_s.inputs[2])
    nt.links.new(mix_s.outputs["Shader"], out.inputs["Surface"])
    return mat


def make_solid_glow_mat(name, base_col, rim_col, strength=1.45):
    """Opaque-ish medical highlight material with soft Fresnel rim shading."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix_s = nt.nodes.new("ShaderNodeMixShader")
    diff = nt.nodes.new("ShaderNodeBsdfPrincipled")
    diff.inputs["Base Color"].default_value = (*base_col, 1.0)
    diff.inputs["Roughness"].default_value = 0.35
    emit = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.38

    mix_col = nt.nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.inputs["A"].default_value = (*base_col, 1.0)
    mix_col.inputs["B"].default_value = (*rim_col, 1.0)

    nt.links.new(lw.outputs["Facing"], mix_col.inputs["Factor"])
    nt.links.new(mix_col.outputs["Result"], emit.inputs["Color"])
    emit.inputs["Strength"].default_value = strength

    mix_s.inputs["Fac"].default_value = 0.72
    nt.links.new(diff.outputs["BSDF"], mix_s.inputs[1])
    nt.links.new(emit.outputs["Emission"], mix_s.inputs[2])
    nt.links.new(mix_s.outputs["Shader"], out.inputs["Surface"])
    return mat


def set_mat(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def setup_scene():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 8
    scene.cycles.transparent_max_bounces = 12
    scene.render.resolution_x = 640
    scene.render.resolution_y = 440
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.0

    # Clean world & soft key/fill lights for subtle solid highlights
    world = bpy.data.worlds.new("HoloWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.02, 0.05, 0.10, 1.0)
        bg.inputs["Strength"].default_value = 0.35

    for loc, energy, size in [
        ((0.6, -1.6, 0.9), 45.0, 1.2),
        ((-1.2, -0.8, 0.5), 35.0, 1.0),
        ((0.0, 1.2, 0.7), 25.0, 1.2),
    ]:
        ldata = bpy.data.lights.new("KeyLight", type="AREA")
        ldata.energy = energy
        ldata.size = size
        lobj = bpy.data.objects.new("KeyLight", ldata)
        lobj.location = loc
        direction = Vector((0, 0, 0.1)) - Vector(loc)
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(lobj)

    cam_data = bpy.data.cameras.new("LayerCam")
    cam_obj = bpy.data.objects.new("LayerCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return scene, cam_obj


def aim_camera(cam_obj, loc, target, lens=50.0):
    cam_obj.location = Vector(loc)
    cam_obj.data.lens = lens
    direction = Vector(target) - Vector(loc)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def set_all_hidden():
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            obj.hide_render = True
            obj.hide_viewport = True


def show(names, mat):
    for name in names:
        obj = bpy.data.objects.get(name)
        if obj and obj.type == "MESH":
            obj.hide_render = False
            obj.hide_viewport = False
            set_mat(obj, mat)


def main():
    scene, cam = setup_scene()

    # Shared holographic medical palette
    mat_ghost_skin = make_holo_mat("GhostSkin", (0.10, 0.36, 0.58), (0.32, 0.80, 1.00), core_opacity=0.04, edge_strength=1.45, edge_power=2.6, core_emit=0.10)
    mat_ghost_head = make_holo_mat("GhostHead", (0.14, 0.42, 0.68), (0.40, 0.86, 1.00), core_opacity=0.06, edge_strength=1.55, edge_power=2.4, core_emit=0.14)
    mat_bone_soft = make_holo_mat("BoneSoft", (0.38, 0.68, 0.88), (0.72, 0.94, 1.00), core_opacity=0.16, edge_strength=1.45, edge_power=1.9, core_emit=0.28)
    mat_bone_bright = make_holo_mat("BoneBright", (0.55, 0.82, 0.96), (0.86, 0.98, 1.00), core_opacity=0.34, edge_strength=1.65, edge_power=1.6, core_emit=0.45)

    # Layer 1 palette (Breath: Diaphragm + Lungs + Lower Ribs)
    mat_diaphragm = make_holo_mat("DiaphragmGlow", (0.04, 0.86, 0.56), (0.45, 1.00, 0.82), core_opacity=0.58, edge_strength=2.30, edge_power=1.5, core_emit=0.78)
    mat_lungs = make_holo_mat("LungsHolo", (0.04, 0.62, 0.88), (0.28, 0.95, 1.00), core_opacity=0.22, edge_strength=1.95, edge_power=1.8, core_emit=0.42)
    mat_ribs = make_holo_mat("RibsCyan", (0.20, 0.78, 0.94), (0.68, 0.98, 1.00), core_opacity=0.32, edge_strength=1.80, edge_power=1.7, core_emit=0.46)
    mat_bronchi = make_holo_mat("BronchiGlow", (0.10, 0.88, 0.96), (0.58, 1.00, 1.00), core_opacity=0.46, edge_strength=1.80, edge_power=1.6, core_emit=0.62)

    # Layer 2 palette (Larynx & Vocal Folds)
    mat_cartilage = make_holo_mat("CartilageGlass", (0.06, 0.50, 0.86), (0.30, 0.90, 1.00), core_opacity=0.16, edge_strength=1.85, edge_power=1.9, core_emit=0.30)
    mat_vocal_folds = make_solid_glow_mat("VocalFoldsGold", (0.98, 0.48, 0.04), (1.00, 0.84, 0.28), strength=1.55)
    mat_ct_muscle = make_solid_glow_mat("CTMuscleViolet", (0.62, 0.24, 0.98), (0.88, 0.62, 1.00), strength=1.45)
    mat_arytenoid = make_solid_glow_mat("ArytenoidAmber", (0.92, 0.36, 0.12), (1.00, 0.72, 0.32), strength=1.45)
    mat_trachea = make_holo_mat("TracheaRings", (0.10, 0.58, 0.82), (0.38, 0.90, 1.00), core_opacity=0.22, edge_strength=1.55, edge_power=1.8, core_emit=0.30)

    # Layer 3 palette (Vocal Tract Sagittal Cutaway)
    mat_soft_palate = make_solid_glow_mat("SoftPalateGlow", (0.68, 0.28, 0.98), (0.94, 0.72, 1.00), strength=1.75)
    mat_pharynx = make_holo_mat("PharynxChannel", (0.06, 0.70, 0.94), (0.44, 0.95, 1.00), core_opacity=0.24, edge_strength=1.85, edge_power=1.7, core_emit=0.40)
    mat_tongue = make_holo_mat("TongueWarm", (0.88, 0.30, 0.42), (1.00, 0.62, 0.72), core_opacity=0.42, edge_strength=1.55, edge_power=1.7, core_emit=0.46)

    # Layer 4 palette (Neck / Shoulders / Jaw Posture)
    mat_scm_neck = make_holo_mat("SCMTeal", (0.06, 0.82, 0.64), (0.42, 0.98, 0.86), core_opacity=0.40, edge_strength=1.85, edge_power=1.6, core_emit=0.50)
    mat_trapezius = make_holo_mat("TrapeziusSky", (0.10, 0.64, 0.94), (0.44, 0.92, 1.00), core_opacity=0.34, edge_strength=1.75, edge_power=1.7, core_emit=0.42)
    mat_jaw_anchor = make_holo_mat("JawAnchor", (0.34, 0.82, 0.98), (0.74, 0.98, 1.00), core_opacity=0.42, edge_strength=1.65, edge_power=1.6, core_emit=0.48)

    # =========================================================================
    # 1. LAYER 1: BREATH ENGINE (Diaphragm + Lower Ribs + Lungs)
    # =========================================================================
    set_all_hidden()
    show(["Skin_Body"], mat_ghost_skin)
    show(["Spine_Thoracic", "Sternum_Mesh"], mat_bone_soft)
    show(["Ribs_Left", "Ribs_Right"], mat_ribs)
    show(["Lung_Left", "Lung_Right"], mat_lungs)
    show(["Bronchi_Tree", "Trachea_Mesh"], mat_bronchi)
    show(["Diaphragm_Mesh"], mat_diaphragm)
    for nm, skn, val in [
        ("Diaphragm_Mesh", "Diaphragm_Inhale", 0.55),
        ("Ribs_Left", "Ribs_Expand", 0.55),
        ("Ribs_Right", "Ribs_Expand", 0.55),
        ("Lung_Left", "Lungs_Expand", 0.50),
        ("Lung_Right", "Lungs_Expand", 0.50),
    ]:
        o = bpy.data.objects.get(nm)
        if o and o.data.shape_keys and skn in o.data.shape_keys.key_blocks:
            o.data.shape_keys.key_blocks[skn].value = val
    aim_camera(cam, loc=(0.24, -1.62, -0.22), target=(0.0, 0.0, -0.32), lens=54.0)
    scene.render.filepath = os.path.join(OUT_DIR, "layer_breath.png")
    bpy.ops.render.render(write_still=True)

    # =========================================================================
    # 2. LAYER 2: LARYNX & VOCAL FOLDS CLOSE-UP
    # =========================================================================
    set_all_hidden()
    show(["Trachea_Mesh"], mat_trachea)
    show(["Larynx_Real", "Thyroid_Shield", "Cricoid_Ring"], mat_cartilage)
    show(["VocalFold_Left", "VocalFold_Right"], mat_vocal_folds)
    show(["CT_Muscle_Left", "CT_Muscle_Right"], mat_ct_muscle)
    show(["Arytenoid_Left", "Arytenoid_Right"], mat_arytenoid)
    aim_camera(cam, loc=(0.18, -0.44, 0.41), target=(0.0, -0.02, 0.295), lens=54.0)
    scene.render.filepath = os.path.join(OUT_DIR, "layer_larynx.png")
    bpy.ops.render.render(write_still=True)

    # =========================================================================
    # 3. LAYER 3: VOCAL TRACT & SOFT PALATE (Sagittal Right-Cutaway)
    # =========================================================================
    set_all_hidden()
    show(["HeadShell_Left"], mat_ghost_head)
    show(["Skull_Left", "Spine_Cervical", "Mandible_Jaw", "Teeth_Mesh"], mat_bone_soft)
    show(["Trachea_Mesh", "Larynx_Real", "Thyroid_Shield"], mat_cartilage)
    show(["VocalFold_Left", "VocalFold_Right"], mat_vocal_folds)
    show(["Pharynx_Wall"], mat_pharynx)
    show(["Tongue_Muscle"], mat_tongue)
    show(["SoftPalate_Velum"], mat_soft_palate)
    sp = bpy.data.objects.get("SoftPalate_Velum")
    if sp and sp.data.shape_keys and "SoftPalate_Lift" in sp.data.shape_keys.key_blocks:
        sp.data.shape_keys.key_blocks["SoftPalate_Lift"].value = 0.65
    aim_camera(cam, loc=(-1.12, -0.32, 0.56), target=(0.0, -0.05, 0.51), lens=56.0)
    scene.render.filepath = os.path.join(OUT_DIR, "layer_tract.png")
    bpy.ops.render.render(write_still=True)

    # =========================================================================
    # 4. LAYER 4: NECK, SHOULDERS & JAW POSTURE ALIGNMENT
    # =========================================================================
    set_all_hidden()
    show(["Skin_Body", "HeadShell_Left", "HeadShell_RightCutaway"], mat_ghost_skin)
    show(["Spine_Cervical", "Clavicle_Left", "Clavicle_Right"], mat_bone_bright)
    show(["Mandible_Jaw"], mat_jaw_anchor)
    show(["Neck_Left", "Neck_Right"], mat_scm_neck)
    show(["Trapezius_Left", "Trapezius_Right"], mat_trapezius)
    show(["Larynx_Real"], mat_cartilage)
    aim_camera(cam, loc=(0.0, -1.78, 0.24), target=(0.0, 0.0, 0.21), lens=50.0)
    scene.render.filepath = os.path.join(OUT_DIR, "layer_posture.png")
    bpy.ops.render.render(write_still=True)

    print("Rendered 4 static medical anatomy layer plates successfully!")


if __name__ == "__main__":
    main()
