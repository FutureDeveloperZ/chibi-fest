"""Packed, dependency-free Cycles look development for the editable source."""
import bpy
from mathutils import Vector
from kit import collection,palette

def node(tree,kind,x,y):
    n=tree.nodes.new('ShaderNode'+kind)
    n.location=(x,y)
    return n

def night(scene):
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.render.resolution_x=1680
    scene.render.resolution_y=945
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world.use_nodes=True
    tree=scene.world.node_tree
    tree.nodes.clear()
    coord=node(tree,'TexCoord',-980,0)
    noise=node(tree,'TexNoise',-760,0)
    tree.links.new(coord.outputs['Generated'],noise.inputs['Vector'])
    noise.inputs['Scale'].default_value=6.8
    noise.inputs['Detail'].default_value=6
    ramp=node(tree,'ValToRGB',-510,0)
    tree.links.new(noise.outputs['Fac'],ramp.inputs[0])
    low,high=ramp.color_ramp.elements
    low.position=.32
    low.color=(.003,.013,.06,1)
    high.position=.69
    high.color=(.175,.35,.72,1)
    sky=node(tree,'Background',-190,0)
    tree.links.new(ramp.outputs[0],sky.inputs[0])
    out=node(tree,'OutputWorld',90,0)
    tree.links.new(sky.outputs[0],out.inputs[0])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=4.1,location=(55,-22,21.4))
    moon=bpy.context.object
    moon.name='Luna • backdrop'
    moon.data.materials.append(palette['Ice'])
    moon.visible_shadow=False
    for c in list(moon.users_collection): c.objects.unlink(moon)
    collection('Studio').objects.link(moon)

def weather():
    for name in ['Tarmac','Armor','Cement','Cases','Gunmetal','Alloy','Canvas','Wreck Airframe']:
        mat=bpy.data.materials[name]
        ground=name=='Tarmac'
        tree=mat.node_tree
        bsdf=tree.nodes.get('Principled BSDF')
        coord=node(tree,'TexCoord',-1160,120)
        noise=node(tree,'TexNoise',-920,120)
        tree.links.new(coord.outputs['Object'],noise.inputs['Vector'])
        noise.inputs['Scale'].default_value=1.2 if ground else 5
        noise.inputs['Detail'].default_value=7
        noise.inputs['Roughness'].default_value=.69
        ramp=node(tree,'ValToRGB',-640,190)
        tree.links.new(noise.outputs[0],ramp.inputs[0])
        for elem,fac,pos in zip(ramp.color_ramp.elements,[.28,1.18],[.32,.63]):
            elem.position=pos
            elem.color=tuple(c*fac for c in mat.diffuse_color[:3])+(1,)
        tree.links.new(ramp.outputs[0],bsdf.inputs['Base Color'])
        rough=node(tree,'MapRange',-640,-135)
        tree.links.new(noise.outputs[0],rough.inputs[0])
        rough.inputs[1].default_value=.38
        rough.inputs[2].default_value=.63
        rough.inputs[3].default_value=.06 if ground else .37
        rough.inputs[4].default_value=.54 if ground else .8
        tree.links.new(rough.outputs[0],bsdf.inputs['Roughness'])
        bump=node(tree,'Bump',-380,-364)
        bump.inputs['Strength'].default_value=.36
        bump.inputs['Distance'].default_value=.018 if ground else .008
        tree.links.new(noise.outputs[0],bump.inputs['Height'])
        tree.links.new(bump.outputs[0],bsdf.inputs['Normal'])

def runtime_materials():
    # Three uses its own world-space detail maps, retain the original base factors.
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        tree=m.node_tree
        bsdf=tree.nodes.get('Principled BSDF')
        if bsdf:
            for socket in ['Base Color','Roughness','Normal']:
                for link in list(bsdf.inputs[socket].links):tree.links.remove(link)
