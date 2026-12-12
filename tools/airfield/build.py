"""Run from the repository root with blender -b --factory-startup --python-exit-code 1 -P tools/airfield/build.py"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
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
    for i,(x,z,h,color,power) in enumerate([
        (-5.6,-9,2.8,(1,.024,.045),470),(-5.4,8.4,2.9,(1,.04,.07),350),
        (-8,0,-2.2,(.24,.55,1),760),(-14,6,-2.2,(.49,.22,1),590),(-2,-6,-2.2,(.1,.78,1),630),
        (12,-20.2,1.67,(.86,.04,1),90),(-23,-11.3,1.67,(.05,.72,1),90),(-16.3,0,2.5,(.25,.58,1),230),
        (-10,0,4.5,(.41,.52,1),520),(-20,0,4,(1,.45,.24),580),
        (5,3,7,(.3,.53,1),3200),(9,5,1.5,(1,.15,.03),210),
        (16,-10,3,(.21,.5,1),480),(1,-10,3,(.8,.33,.1),420)]):
        lamp=bpy.data.lights.new('Practical','POINT')
        lamp.color=color
        lamp.energy=power
        lamp.shadow_soft_size=.94
        ob=bpy.data.objects.new(f'Practical {i}',lamp)
        ob.location=(x,-z,h)
        collection('Studio').objects.link(ob)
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
    # Keep bevel stacks, editable lettering and assembly collections in the source.
    # Collapse static meshes by finish only in the throwaway export scene.
    dg=bpy.context.evaluated_depsgraph_get()
    groups=defaultdict(lambda:([],[]))
    for obj in list(bpy.context.scene.objects):
        if obj.type not in ('FONT','MESH'):continue
        title=obj.users_collection[0].name
        if title=='Studio':continue
        layer=title.split(' ')[0] if title.startswith(('Helideck','Sublevel','Gate','Door','Cabin','Roof')) else 'Airfield'
        ev=obj.evaluated_get(dg)
        mesh=ev.to_mesh()
        world=[tuple(ev.matrix_world@v.co) for v in mesh.vertices]
        remap={}
        for face in mesh.polygons:
            mat=mesh.materials[face.material_index]
            verts,faces=groups[layer,mat]
            indices=[]
            for i in face.vertices:
                key=mat,i
                if key not in remap:
                    remap[key]=len(verts)
                    verts.append(world[i])
                indices.append(remap[key])
            faces.append(indices)
        ev.to_mesh_clear()
    bpy.ops.object.select_all(action='DESELECT')
    for (layer,mat),(verts,faces) in groups.items():
        m=bpy.data.meshes.new(layer+'_'+mat.name)
        m.from_pydata(verts,[],faces)
        m.materials.append(mat)
        o=bpy.data.objects.new(m.name,m)
        bpy.context.scene.collection.objects.link(o)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(root/'public/environment/airfield.glb'),use_selection=True,
        export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False)

if '--export-only' in sys.argv:
    # Re-exporting edits never changes the saved .blend or runs the procedural builder.
    if bpy.context.scene.objects.get('Survivor') is None:
        raise ValueError('Load the Airfield source .blend before exporting')
    studio.runtime_materials()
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
studio.runtime_materials()
export()
