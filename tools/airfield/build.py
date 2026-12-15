"""Run from the repository root with blender -b --factory-startup --python-exit-code 1 -P tools/airfield/build.py"""
import sys,subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import bpy
import transport, detail
from kit import *
from hangar import hangar,cladding
from decks import decks
from machines import machines
from expansion import expansion
from elevator import elevator
from stairs import stairs
from apron import apron,cases,skid
import aircraft,studio

def lighting():
    scene=bpy.context.scene
    world=bpy.data.worlds.new('Cobalt • 01:30')
    world.color=(.042,.082,.21)
    scene.world=world
    transport.illumination()
    sun=bpy.data.lights.new('Moon','SUN')
    sun.energy=2.1
    sun.color=(.51,.69,1)
    ob=bpy.data.objects.new('Moon',sun)
    ob.rotation_euler=(.4,.71,0)
    collection('Studio').objects.link(ob)
    cam=bpy.data.cameras.new('Survivor')
    cam.lens=15
    ob=bpy.data.objects.new('Survivor',cam)
    ob.location=(-15,0,1.42)
    ob.rotation_euler=(pi/2+.093,0,-pi/2)
    collection('Studio').objects.link(ob)
    scene.camera=ob
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'

def export():
    transport.export()
    args=['--draft'] if '--draft' in sys.argv else []
    subprocess.run(['python3',str(root/'tools/lighting/bake.py'),'airfield',*args],check=True)

if '--export-only' in sys.argv:
    # Re-exporting edits never changes the saved .blend or runs the procedural builder.
    if bpy.context.scene.objects.get('Survivor') is None:
        raise ValueError('Load the Airfield source .blend before exporting')
    export()
    sys.exit(0)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
finishes()
hangar()
cladding()
machines()
decks()
expansion()
elevator()
stairs()
cases()
apron()
skid()
detail.build()
flush()
aircraft.build()
lighting()
studio.night(bpy.context.scene)
studio.weather()
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.file.pack_all()
path=root/'artifacts/airfield'
path.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(path/'Airfield-Gate-01.blend'),compress=True)
export()
