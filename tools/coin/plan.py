# /// script
# dependencies = ["shapely==2.1.2"]
# ///
"""Trace the three Coin Rush route plans into metre-scale floor outlines."""
import json
from math import cos, sin, pi
from pathlib import Path
from shapely import Polygon, box, union_all, LineString, Point
from shapely.affinity import scale

def octagon(x,z,w,d,k=3):
    a,b,c,e=x-w/2,z-d/2,x+w/2,z+d/2
    return Polygon([(a+k,b),(c-k,b),(c,b+k),(c,e-k),(c-k,e),(a+k,e),(a,e-k),(a,b+k)])

def mirror(poly):
    return [poly,scale(poly,-1,1,origin=(0,0))]

def arc(rx,rz):
    return [(rx*cos(i*pi/36),3-rz*sin(i*pi/36)) for i in range(37)]

def link(*points,width=5):
    return LineString(points).buffer(width/2,join_style='round',quad_segs=5)

# Clear landings for both quarter-circle stairways. Service stairs descend north.
casino=union_all([
    octagon(0,30.5,20,17,4), box(-2.3,17,2.3,23),
    Polygon([(-6,19),(-14.5,11.8),(-14.5,-1),(-8,-12),(-7,-17.5),(7,-17.5),(8,-12),(14.5,-1),(14.5,11.8),(6,19)]),
    box(-3.2,-31,3.2,-17),box(-12,-34,12,-27),box(-3.5,-39,3.5,-32),
    *mirror(octagon(18,-31,14,13,2.8)),
    *mirror(link((22,-30),(34,-30),(39,-29),(43,-25),(43,-21))),
    *mirror(octagon(40,-18.5,16,19,3.5)),
    *mirror(box(40,-10,45,-6)),
    *mirror(octagon(40,4,17,24,3.5)),
    *mirror(link((43,14),(43,21),(42,25),(39,29),(36,30))),
    *mirror(octagon(30,29,20,16,4)),
    *mirror(box(9,27,21,32)),
    *mirror(octagon(18,-7.5,22,19,2)),
    *mirror(box(28,-4,33,1))
])
# A separate northbound return corridor beside each basement stair landing.
vault=union_all([
    Point(0,0).buffer(17,quad_segs=16),box(-3,-23,3,-15),
    octagon(0,-30,14,18,2),box(-11,-29,11,-23),
    octagon(-18,-29,18,15,3),octagon(21,-30,22,17,4),
    box(-21,-23,-15,-15),link((-18,-14),(-11,-9)),
    link((23,-26),(33,-16)),
    box(-26,0,26,6),
    octagon(-35,-6,22,28,4),octagon(35,-6,22,28,4),
    *mirror(box(33,7,38,19)),*mirror(octagon(33,27,27,24,5)),
    *mirror(box(24,9,32,19)),box(-24,24,24,30),
    octagon(0,29,24,20,5),box(-6,15,-1,21),link((12,10),(24,19))
])
sky=union_all([
    Polygon(arc(27,17.5)+arc(17,7.5)[::-1]),
    box(-3.2,-21,3.2,-12),octagon(0,-28,35,20,5),
    box(-30,-30,30,-24),*mirror(octagon(37,-26,20,20,4)),
    *mirror(box(39,-18,44,-11)),*mirror(octagon(39,-4,16,20,4)),
    *mirror(link((24,0),(34,2))),*mirror(link((25,0),(30,6),(33,12),(35,18))),
    *mirror(octagon(35,26,23,22,5)),box(-28,29,28,35),octagon(0,30,23,19,4)
])
# Full-height voids and the glass edge on the inside of the balcony.
stairs=[box(x-2,12,x+2,21) for x in (-30,30)]
vault=vault.difference(union_all(stairs))
sky=sky.difference(box(-17,2.99,17,9))
def coords(ring):
    return [[round(x,3),round(z,3)] for x,z in list(ring.coords)[:-1]]
def contours(poly):
    assert poly.is_valid and poly.geom_type=='Polygon'
    return [coords(poly.exterior)]+[coords(h) for h in poly.interiors]
plan=[contours(p.simplify(.035,preserve_topology=True)) for p in [casino,vault,sky]]
Path('packages/simulation/coin-plan.json').write_text(json.dumps(plan,separators=(',',':')).replace('],[','],\n[')+'\n')
