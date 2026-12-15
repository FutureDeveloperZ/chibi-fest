"""Author the editable scene and collect evaluated geometry for the offline light baker."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from lighting.extract import extract
from workshop import *
import palace, annex, props, research, approaches

def studio():
    scene=bpy.context.scene
    scene.world=bpy.data.worlds.new('Berlin • Blue hour')
    scene.world.color=(.021,.032,.057)
    scene.render.engine='CYCLES';scene.cycles.samples=24
    scene.render.resolution_x=1600;scene.render.resolution_y=900
    for title,x,z,y,pitch in [('Lobby',0,22.2,1.46,.21),('Auditorium',0,7.83,1.46,.19)]:
        lens=bpy.data.cameras.new(title)
        lens.lens=16
        ob=bpy.data.objects.new('Camera '+title,lens)
        ob.location=(x,-z,y);ob.rotation_euler=(pi/2+pitch,0,0)
        collection('Studio').objects.link(ob)
        if title=='Lobby':scene.camera=ob
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'

if '--export-only' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    finishes()
    palace.lobby()
    palace.auditorium()
    palace.stage()
    annex.build()
    props.build()
    research.build()
    approaches.build()
    check_mounts()
    flush()
    studio()
    bpy.ops.file.pack_all()
    output=root/'artifacts/kino'
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(output/'Kino.blend'),compress=True)
extract(root,'kino',lambda ob:ob.users_collection[0].name.split(' ')[0],
    lambda mat:[*mat.diffuse_color[:3],mat.get('tile',0)])
