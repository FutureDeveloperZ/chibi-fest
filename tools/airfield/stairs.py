"""Walkable multi-level stairwells connecting Hangar, Basement and Rooftop."""
from math import pi
from kit import box, group, label, rod


def basement_stair():
    """Concrete & steel stairwell descending from Hangar (y=0, z=-4.6) to Basement (y=-5, z=+5.4..+8.6)."""
    cx = -23.8
    # Ground-level protective parapet walls & stairwell shaft walls down to y=-5
    group('Stairwell Basement')
    # West wall of stairwell shaft (full height from y=-5.15 up to y=+1.35 parapet on Hangar)
    box('Cement', -25.4, 2.0, -1.9, 0.36, 13.4, 6.5)
    box('Gunmetal', -25.4, 2.0, 1.42, 0.42, 13.4, 0.16, 0.02)
    box('Hazard', -25.2, 2.0, 0.95, 0.05, 13.1, 0.10)
    # East wall of stairwell shaft: closed from z=-4.7 to z=+5.4; open doorway into Basement at z=+5.4..+8.6
    box('Cement', -22.2, 0.35, -1.9, 0.36, 10.1, 6.5)
    box('Gunmetal', -22.2, 0.35, 1.42, 0.42, 10.1, 0.16, 0.02)
    # East wall header above Basement doorway (y=-1.8 up to y=+1.35)
    box('Cement', -22.2, 7.0, -0.15, 0.36, 3.4, 3.3)
    box('Gunmetal', -22.2, 7.0, 1.42, 0.42, 3.4, 0.16, 0.02)
    # South end wall of stairwell shaft (z=+8.6)
    box('Cement', cx, 8.6, -1.9, 3.56, 0.36, 6.5)
    box('Gunmetal', cx, 8.6, 1.42, 3.56, 0.42, 0.16, 0.02)
    # Top slab cover over the lower landing (z=+5.4..+8.6 at Hangar floor level y=0)
    box('Tarmac', cx, 7.0, -0.125, 3.2, 3.2, 0.25)
    # Lower landing floor at Basement level (y=-5.0, z=+5.4..+8.6)
    box('Gunmetal', cx + 0.15, 7.0, -5.15, 3.6, 3.4, 0.30)
    # 20 wide concrete steps from z=-4.6 (y=0.0) down to z=+5.4 (y=-5.0)
    steps = 20
    for i in range(steps):
        z = -4.6 + (i + 0.5) * (10.0 / steps)
        y = -(i + 1) * (5.0 / steps)
        box('Cement', cx, z, y - 0.18, 2.86, 0.54, 0.36)
        box('Hazard', cx, z - 0.22, y + 0.006, 2.80, 0.075, 0.016)
    # Steel handrails & bulkhead lights along both stairwell walls
    for s in (-1, 1):
        rx = cx + s * 1.32
        rod('Alloy', (rx, -4.4, 0.92), (rx, 5.4, -4.08), 0.036, 8)
        for k in range(5):
            t = k / 4
            z = -3.8 + t * 8.4
            y = -5.0 * ((z + 4.6) / 10.0)
            box('Ink', cx + s * 1.4, z, y + 1.45, 0.10, 0.72, 0.20, 0.02)
            box('Ice' if k % 2 == 0 else 'Lamp', cx + s * 1.35, z, y + 1.45, 0.04, 0.58, 0.09)
    # Hangar entrance portal frame & sign at z=-4.6 (facing North -Z into Hangar)
    box('Ink', cx, -4.6, 3.15, 3.76, 0.56, 0.54, 0.04)
    for s in (-1, 1):
        box('Ink', cx + s * 1.66, -4.6, 1.56, 0.24, 0.58, 3.12)
        box('Alarm', cx + s * 1.66, -4.92, 2.55, 0.09, 0.05, 0.56)
    label('Ice', 'B1   /   BASEMENT', cx, -4.90, 3.15, 2.75, 0.26, pi)
    # Basement doorway header sign at x=-22.0, z=+7.0 (facing East +X into Basement)
    box('Ink', -21.95, 7.0, -2.05, 0.28, 3.5, 0.52, 0.04)
    label('Ice', 'HANGAR   /   STAIRS', -21.79, 7.0, -2.05, 2.75, 0.25, pi / 2)
    for i in range(9):
        box('Hazard', -21.62, 5.75 + i * 0.31, -4.985, 0.42, 0.17, 0.01, rot=(0, 0, 0.42))

    # Unlockable Gate 6 shutter across the Hangar stairwell entrance (z=-4.6)
    group('Gate6')
    box('Midnight', cx, -4.6, 1.46, 3.12, 0.24, 2.92)
    for j in range(12):
        box('Armor', cx, -4.6, 0.14 + j * 0.24, 3.12, 0.34, 0.20, 0.015)
    box('Ink', cx, -4.80, 1.54, 2.86, 0.08, 1.15)
    label('Paint', 'BASEMENT', cx, -4.85, 1.72, 2.40, 0.36, pi)
    label('Lamp', 'ACCESS   /   1000 PT', cx, -4.85, 1.28, 1.95, 0.18, pi)


def roof_stair():
    """Industrial steel staircase deep inside Motor Pool (x=-26.5, z=14.5) climbing up to Rooftop Helipad."""
    cz = 14.5
    group('Stairwell Rooftop')
    # Enclosed industrial bulkhead wall along the South side of the staircase (z=15.85, x=-26.5..-14.5)
    box('Cement', -20.5, 15.85, 3.65, 12.2, 0.30, 7.3)
    box('Gunmetal', -20.5, 15.85, 0.60, 12.24, 0.34, 1.20)
    box('Hazard', -20.5, 16.02, 1.24, 12.1, 0.06, 0.08)
    # 26 steel treads from x=-26.5 (y=0.0) rising East to x=-14.5 (y=+7.4)
    steps = 26
    for i in range(steps):
        x = -26.5 + (i + 0.5) * (12.0 / steps)
        y = (i + 1) * (7.4 / steps)
        box('Gunmetal', x, cz, y - 0.16, 0.50, 2.46, 0.32)
        box('Hazard', x - 0.20, cz, y + 0.008, 0.075, 2.40, 0.016)
    # Top landing bridge at y=+7.4 (x=-14.5..-12.0, z=13.0..15.85) connecting North onto Rooftop Helipad!
    box('Gunmetal', -13.25, 14.425, 7.4 - 0.10, 2.6, 2.95, 0.20)
    box('Hazard', -13.25, 13.06, 7.4 + 0.01, 2.5, 0.14, 0.02)
    # Steel handrails & glowing bulkhead lights up the stair flight
    for s in (-1, 1):
        rz = cz + s * 1.16
        rod('Alloy', (-26.3, rz, 0.92), (-14.5, rz, 8.32), 0.036, 8)
    for k in range(6):
        t = k / 5
        x = -25.5 + t * 10.2
        y = 7.4 * ((x + 26.5) / 12.0)
        box('Ink', x, 15.65, y + 1.65, 0.72, 0.10, 0.20, 0.02)
        box('Ice' if k % 2 == 0 else 'Lamp', x, 15.59, y + 1.65, 0.58, 0.04, 0.09)
    # Motor Pool portal entrance frame at x=-26.5 (facing West -X into Motor Pool NW bay)
    box('Ink', -26.5, cz, 3.15, 0.56, 3.10, 0.54, 0.04)
    for s in (-1, 1):
        box('Ink', -26.5, cz + s * 1.38, 1.56, 0.58, 0.24, 3.12)
        box('Lamp', -26.82, cz + s * 1.38, 2.55, 0.05, 0.09, 0.56)
    label('Ice', 'R   /   ROOFTOP', -26.80, cz, 3.15, 2.55, 0.26, -pi / 2)

    # Rooftop landing guardrails & overhead sign facing North onto Helipad (Helideck layer)
    group('Helideck Stairwell')
    for y, r in [(0.15, 0.09), (0.65, 0.03), (1.15, 0.045)]:
        rod('Hazard' if y > 1 else 'Gunmetal', (-20.5, 15.85, 7.4 + y), (-12.0, 15.85, 7.4 + y), r, 6)
        rod('Hazard' if y > 1 else 'Gunmetal', (-12.0, 13.0, 7.4 + y), (-12.0, 15.85, 7.4 + y), r, 6)
    for x in (-20.5, -18.0, -15.5, -13.5, -12.0):
        box('Gunmetal', x, 15.85, 7.4 + 0.6, 0.11, 0.11, 1.2)
    box('Gunmetal', -12.0, 13.0, 7.4 + 0.6, 0.11, 0.11, 1.2)
    # Overhead rooftop stairwell portal at z=13.0, x=-13.25 (facing North -Z onto Helipad)
    box('Ink', -13.25, 13.0, 7.4 + 2.85, 3.05, 0.42, 0.46, 0.04)
    for s in (-1, 1):
        box('Ink', -13.25 + s * 1.38, 13.0, 7.4 + 1.42, 0.22, 0.44, 2.84)
    label('Ice', 'MOTOR POOL   /   STAIRS', -13.25, 12.77, 7.4 + 2.85, 2.65, 0.22, pi)

    # Unlockable Gate 7 shutter across the Motor Pool entrance to Roof stairs (x=-26.5)
    group('Gate7')
    box('Midnight', -26.5, cz, 1.46, 0.24, 2.58, 2.92)
    for j in range(12):
        box('Armor', -26.5, cz, 0.14 + j * 0.24, 0.34, 2.58, 0.20, 0.015)
    box('Ink', -26.70, cz, 1.54, 0.08, 2.40, 1.15)
    label('Paint', 'ROOFTOP', -26.75, cz, 1.72, 2.10, 0.34, -pi / 2)
    label('Lamp', 'ACCESS   /   1250 PT', -26.75, cz, 1.28, 1.85, 0.17, -pi / 2)


def stairs():
    basement_stair()
    roof_stair()
