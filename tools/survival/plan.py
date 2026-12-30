"""Render the built mega-city from above for the plan overlay (run by build.sh)."""

import json
import os

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, ".cache/survival")
data = json.load(open(os.path.join(ROOT, "packages/simulation/survival-map.json")))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, "megacity.glb"))
for material in bpy.data.materials:
    if "__" not in material.name:
        continue
    material.use_nodes = True
    tree = material.node_tree
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(
        os.path.join(OUT, "textures", material.name.split("__")[1].split(".")[0] + ".png")
    )
    tree.nodes.active = node
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tree.links.new(node.outputs[0], shader.inputs["Base Color"])
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "FLAT"
scene.display.shading.color_type = "TEXTURE"
scene.view_settings.view_transform = "Standard"
w, h = data["width"] * data["cell"], data["height"] * data["cell"]
camera = bpy.data.cameras.new("plan")
camera.type = "ORTHO"
camera.clip_end = 900
camera.ortho_scale = max(w, h)
rig = bpy.data.objects.new("plan", camera)
rig.location = (data["x"] + w / 2, -(data["z"] + h / 2), 400)
scene.collection.objects.link(rig)
scene.camera = rig
scene.render.resolution_x = data["width"] * 2
scene.render.resolution_y = data["height"] * 2
scene.render.filepath = os.path.join(OUT, "top.png")
bpy.ops.render.render(write_still=True)
