"""Bake local crevice shadowing into the RGB of the existing vertex-color stream."""
from math import cos, sin, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from kit import TILE

# Cosine-weighted hemisphere with a golden-angle sequence. No random bake noise.
RAYS = 14
SAMPLES = tuple(Vector((sqrt((i + .5) / RAYS) * cos(i * 2.399963),
                        sqrt((i + .5) / RAYS) * sin(i * 2.399963),
                        sqrt(1 - (i + .5) / RAYS))) for i in range(RAYS))


def bake(objects):
    vertices = []
    triangles = []
    for item in objects:
        offset = len(vertices)
        vertices.extend(item.matrix_world @ v.co for v in item.data.vertices)
        triangles.extend(tuple(offset + i for i in face.vertices) for face in item.data.polygons)
    tree = BVHTree.FromPolygons(vertices, triangles, all_triangles=True)

    for item in objects:
        mesh = item.data
        colors = mesh.color_attributes['Color'].data
        radius = 2.8 if item.name == 'Skyline' else .74
        cache = {}
        for face in mesh.polygons:
            n = face.normal
            if n.length_squared < .98:
                continue
            # Large horizontal surfaces use the more precise floor wear and contact maps.
            if n.z > .96 and face.center.z < .06:
                continue
            key = tuple(round(x * 24) for x in n)
            rotation = Vector((0, 0, 1)).rotation_difference(n)
            for i in face.loop_indices:
                color = colors[i].color
                index = mesh.loops[i].vertex_index
                # Preserve the surface code in alpha and full-strength signals.
                if round(color[3] * 255) == TILE['lamp']:
                    continue
                if (index, key) not in cache:
                    pos = mesh.vertices[index].co
                    inset = (face.center - pos)
                    point = pos + n*.008 + inset*min(.2, .023/max(.001, inset.length))
                    weight = 0.
                    for ray in SAMPLES:
                        distance = tree.ray_cast(point, rotation @ ray, radius)[3]
                        if distance is not None:
                            weight += (1 - distance/radius) ** 2
                    # The runtime expands this sRGB palette in the vertex shader.
                    cache[index, key] = round(max(.48, 1 - .77*weight/RAYS)*36)/36
                scale = cache[index, key]
                colors[i].color = (color[0]*scale, color[1]*scale, color[2]*scale, color[3])
        print(f'{item.name}: baked {len(cache)} corner samples')
    return tree


def reflections(tree, objects, output):
    """Raycast one static probe near each glazed surface and staging pad. Leave sky transparent."""
    from math import pi
    swatches = []
    for item in objects:
        colors = item.data.color_attributes['Color'].data
        for face in item.data.polygons:
            samples = [colors[i].color for i in face.loop_indices]
            tint = Vector(tuple(sum(c[k] for c in samples)/3 for k in range(3)))
            swatches.append((tint, round(samples[0][3]*255)))
    # Blender works in (x,-z,y). These four origins match reflectedCourt in finish.ts.
    origins = [(0,11.8,2.), (0,-8.,2.), (-17.,0,1.9), (17.,0,1.9)]
    size = 512
    pixels = bytearray(2*size*size*4)
    sun = Vector((-.62,.78,.32)).normalized()
    for tile, origin in enumerate(origins):
        sky = 0
        for v in range(size//2):
            polar = (v+.5)*2*pi/size
            for u in range(size):
                yaw = ((u+.5)/size-.5)*2*pi
                ray = Vector((cos(yaw)*sin(polar), -sin(yaw)*sin(polar), cos(polar)))
                point, normal, index, distance = tree.ray_cast(origin,ray,165)
                if point is None:
                    sky += 1
                    continue
                tint, finish = swatches[index]
                if finish == TILE['lamp']:
                    rgb = tint*1.22
                else:
                    light = max(0.,normal.dot(sun))
                    if light and tree.ray_cast(point+normal*.014,sun,48)[0] is not None:
                        light = 0.
                    shade = .51+.13*normal.z
                    rgb = Vector((tint.x*(shade+light*.97),
                                  tint.y*(shade+.06+light*.78),tint.z*(shade+.15+light*.52)))
                    haze = min(.74, distance*.009)
                    rgb = rgb.lerp(Vector((.59,.45,.46)),haze)
                key = 4*((v+tile//2*size//2)*size*2+u+tile%2*size)
                pixels[key:key+4] = bytes((*[min(255,round(c*192)) for c in rgb],255))
        assert 0 < sky < size*size//3, f'Bad sky coverage from {origin}'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(pixels)
