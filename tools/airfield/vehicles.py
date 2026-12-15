"""High-detail stylized military & airfield vehicles modeled in Blender."""
from math import cos, sin, pi, tau
from kit import add, box, group, label, material, rod


class Frame:
    """Local vehicle coordinates: u = right (+X), v = forward (+Z), h = up (+Y)."""
    def __init__(self, x, z, yaw=0.0):
        self.x, self.z, self.yaw = x, z, yaw
        self.c, self.s = cos(yaw), sin(yaw)

    def pt(self, u, v, h):
        return (self.x + u * self.c - v * self.s, self.z + u * self.s + v * self.c, h)

    def part(self, mat, u, v, h, w, d, t, bevel=0.0, tilt=0.0, roll=0.0):
        box(mat, *self.pt(u, v, h), w, d, t, bevel, (tilt, roll, -self.yaw))

    def tube(self, mat, a, b, r, n=12, tip=None):
        rod(mat, self.pt(*a), self.pt(*b), r, n, tip)

    def profile(self, mat, u, w, pts, bevel=0.02):
        n = len(pts)
        verts = [self.pt(u + dx, v, h) for dx in (-w / 2, w / 2) for v, h in pts]
        sides = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        add(mat, verts, [tuple(range(n)), tuple(range(n, n * 2))] + sides, bevel)

    def wheel(self, side, v, radius=0.48, width=0.34, track=1.18):
        u0 = side * (track - width * 0.5)
        u1 = side * (track + width * 0.5)
        u_rim = side * (track + width * 0.52)
        u_hub = side * (track + width * 0.56)
        # Main dark rubber tire + outer sidewall
        self.tube('Ink', (u0, v, radius), (u1, v, radius), radius, 20)
        self.tube('Ink', (u0 - side * 0.02, v, radius), (u1 + side * 0.02, v, radius), radius * 0.90, 20)
        # Deep alloy wheel rim & center hubcap
        self.tube('Alloy', (u1 - side * 0.04, v, radius), (u_rim, v, radius), radius * 0.56, 14)
        self.tube('Gunmetal', (u_rim, v, radius), (u_hub, v, radius), radius * 0.24, 10)
        # Lug bolts around the hub
        for k in range(5):
            a = tau * k / 5
            lu = u_rim + side * 0.015
            self.tube('Alloy', (u_rim, v + radius * 0.36 * cos(a), radius + radius * 0.36 * sin(a)),
                      (lu, v + radius * 0.36 * cos(a), radius + radius * 0.36 * sin(a)), 0.032, 6)
        # Sculpted wheel arch flare
        for k in range(5):
            a = pi * 0.14 + pi * 0.72 * k / 4
            fu = side * (track + 0.05)
            fv = v + (radius + 0.16) * cos(a)
            fh = radius + (radius + 0.16) * sin(a)
            self.part('Gunmetal', fu, fv, fh, 0.28, 0.36, 0.09, 0.02, tilt=a - pi / 2)


def tactical_suv(x, z, yaw=0.0, tag='01'):
    """Armored Airfield Tactical 4x4 SUV / Humvee-style patrol vehicle."""
    group('Vehicle • Tactical SUV ' + tag)
    f = Frame(x, z, yaw)
    # Heavy chassis undercarriage & armored rocker sills
    f.part('Ink', 0, 0, 0.42, 1.95, 4.35, 0.28, 0.04)
    # Sculpted lower armored body hull (sloped hood + cabin + rear bed)
    f.profile('Cases', 0, 2.26, [
        (-2.32, 0.46), (2.28, 0.46), (2.34, 0.88), (2.18, 1.24),
        (0.95, 1.32), (0.62, 1.94), (-1.45, 1.94), (-1.78, 1.34), (-2.34, 1.22)
    ], 0.05)
    # Hood center power-bulge & cooling louvers
    f.part('Gunmetal', 0, 1.56, 1.30, 1.18, 1.15, 0.14, 0.03, tilt=-0.06)
    for i in range(5):
        f.part('Ink', 0, 1.18 + i * 0.17, 1.38 - i * 0.01, 0.96, 0.08, 0.04)
    # Armored windshield glass & center mullion
    f.part('Cab glass', 0, 0.81, 1.62, 1.96, 0.12, 0.62, 0.02, tilt=0.49)
    f.part('Ink', 0, 0.84, 1.62, 0.10, 0.15, 0.66, 0.01, tilt=0.49)
    # Side windows & door seams + handles + side mirrors
    for s in (-1, 1):
        f.part('Cab glass', s * 1.12, -0.34, 1.63, 0.08, 1.92, 0.48, 0.02)
        for dv in (0.62, -0.36, -1.32):
            f.part('Ink', s * 1.14, dv, 1.63, 0.10, 0.12, 0.52)
        # Door handles & side steps
        for dv in (0.14, -0.82):
            f.part('Alloy', s * 1.16, dv, 1.16, 0.06, 0.22, 0.06, 0.01)
        f.part('Gunmetal', s * 1.18, -0.1, 0.44, 0.24, 1.95, 0.09, 0.02)
        # Wing mirrors
        f.tube('Ink', (s * 1.12, 0.72, 1.38), (s * 1.34, 0.78, 1.44), 0.032, 6)
        f.part('Gunmetal', s * 1.38, 0.78, 1.46, 0.10, 0.16, 0.24, 0.02)
        # Hazard tactical stripe along doors
        f.part('Hazard', s * 1.145, -0.32, 0.98, 0.03, 2.55, 0.10)
    # Front steel bullbar, winch & slatted armored radiator grille
    f.part('Ink', 0, 2.34, 0.92, 1.56, 0.12, 0.56, 0.02)
    for k in range(7):
        f.part('Alloy', -0.54 + k * 0.18, 2.40, 0.92, 0.06, 0.06, 0.46)
    f.part('Gunmetal', 0, 2.44, 0.54, 2.32, 0.24, 0.24, 0.04)
    f.tube('Gunmetal', (-0.74, 2.46, 0.62), (-0.74, 2.52, 1.24), 0.048, 8)
    f.tube('Gunmetal', (0.74, 2.46, 0.62), (0.74, 2.52, 1.24), 0.048, 8)
    f.tube('Gunmetal', (-0.74, 2.52, 1.24), (0.74, 2.52, 1.24), 0.048, 8)
    f.tube('Gunmetal', (-0.74, 2.50, 0.92), (0.74, 2.50, 0.92), 0.042, 8)
    # Twin glowing LED headlights & amber fog lamps
    for s in (-1, 1):
        f.part('Ink', s * 0.92, 2.32, 1.02, 0.36, 0.12, 0.22, 0.02)
        f.part('Ice', s * 0.92, 2.37, 1.02, 0.28, 0.06, 0.15)
        f.part('Lamp', s * 0.90, 2.46, 0.56, 0.24, 0.08, 0.12)
        # Rear red taillights & tow shackles
        f.part('Ink', s * 0.94, -2.35, 1.02, 0.30, 0.10, 0.24, 0.02)
        f.part('Alarm', s * 0.94, -2.39, 1.02, 0.22, 0.05, 0.16)
    # Rear bumper & mounted spare wheel + fuel jerrycan
    f.part('Gunmetal', 0, -2.42, 0.52, 2.30, 0.22, 0.24, 0.04)
    f.tube('Ink', (0.28, -2.32, 1.04), (0.28, -2.62, 1.04), 0.42, 16)
    f.tube('Alloy', (0.28, -2.60, 1.04), (0.28, -2.65, 1.04), 0.22, 12)
    f.part('Vermilion', -0.58, -2.44, 1.02, 0.36, 0.20, 0.52, 0.03)
    # Roof cargo rack + red/cyan emergency lightbar + radio antenna
    f.part('Gunmetal', 0, -0.45, 2.02, 1.88, 1.95, 0.07, 0.02)
    for s in (-1, 1):
        f.tube('Ink', (s * 0.92, 0.50, 2.12), (s * 0.92, -1.40, 2.12), 0.035, 6)
    f.part('Ink', 0, 0.42, 2.09, 1.48, 0.26, 0.14, 0.03)
    f.part('Alarm', -0.44, 0.42, 2.11, 0.52, 0.22, 0.13)
    f.part('Ice', 0.44, 0.42, 2.11, 0.52, 0.22, 0.13)
    f.tube('Alloy', (-0.98, -1.55, 1.92), (-1.04, -1.78, 3.05), 0.018, 6)
    # 4 off-road wheels
    for s in (-1, 1):
        for v in (1.42, -1.36):
            f.wheel(s, v, radius=0.49, width=0.38, track=1.16)


def tow_tug(x, z, yaw=0.0):
    """Detailed Heavy Airport Tow Tractor / Industrial Utility Tug."""
    group('Vehicle • Airport Tow Tug')
    f = Frame(x, z, yaw)
    # Heavy cast-iron ballast chassis
    f.part('Ink', 0, 0, 0.42, 2.20, 4.60, 0.36, 0.04)
    # Low-slung sculpted industrial yellow tug body
    f.profile('Hazard', 0, 2.48, [
        (-2.34, 0.48), (2.34, 0.48), (2.40, 0.86), (2.22, 1.18),
        (0.88, 1.24), (-1.95, 1.24), (-2.38, 0.98)
    ], 0.05)
    # Offset armored operator cab with angled windshield & overhang visor
    f.profile('Gunmetal', 0, 2.04, [
        (-1.45, 1.20), (0.85, 1.20), (0.64, 1.98), (-1.32, 1.98)
    ], 0.05)
    f.part('Armor', 0, -0.32, 2.02, 2.18, 2.16, 0.13, 0.04)
    # Glazed front, rear & side cab windows with crisp pillars
    f.part('Cab glass', 0, 0.76, 1.60, 1.82, 0.10, 0.56, 0.02, tilt=0.26)
    f.part('Cab glass', 0, -1.40, 1.60, 1.76, 0.10, 0.54, 0.02, tilt=-0.16)
    for s in (-1, 1):
        f.part('Cab glass', s * 1.02, -0.30, 1.60, 0.08, 1.74, 0.52, 0.02)
        for dv in (0.58, -0.30, -1.24):
            f.part('Ink', s * 1.04, dv, 1.60, 0.09, 0.11, 0.58)
        # Side cooling intakes & alloy louver fins
        f.part('Ink', s * 1.25, 1.38, 0.88, 0.06, 1.10, 0.44, 0.01)
        for j in range(4):
            f.part('Alloy', s * 1.27, 1.38, 0.72 + j * 0.11, 0.04, 0.98, 0.036)
        # Side mirrors
        f.tube('Ink', (s * 1.02, 0.62, 1.48), (s * 1.26, 0.68, 1.54), 0.028, 6)
        f.part('Ink', s * 1.28, 0.68, 1.56, 0.09, 0.15, 0.24, 0.02)
    # Front heavy push-bumper, recessed radiator & quad work lights
    f.part('Armor', 0, 2.46, 0.54, 2.66, 0.26, 0.30, 0.05)
    f.part('Armor', 0, -2.44, 0.54, 2.66, 0.26, 0.30, 0.05)
    f.part('Ink', 0, 2.35, 0.90, 1.36, 0.10, 0.48, 0.02)
    for k in range(7):
        f.part('Alloy', -0.54 + k * 0.18, 2.40, 0.90, 0.055, 0.05, 0.42)
    for s in (-1, 1):
        f.part('Lamp', s * 0.96, 2.38, 0.94, 0.38, 0.08, 0.20)
        f.part('Alarm', s * 0.98, -2.40, 0.94, 0.34, 0.08, 0.18)
    # Heavy rear tow-bar hitch & vertical exhaust stack
    f.part('Ink', 0, -2.62, 0.52, 0.34, 0.28, 0.22, 0.02)
    f.tube('Alloy', (0, -2.72, 0.38), (0, -2.72, 0.68), 0.055, 8)
    f.tube('Gunmetal', (0.84, -1.62, 1.18), (0.84, -1.62, 2.26), 0.075, 10)
    f.tube('Alloy', (0.84, -1.62, 2.26), (0.94, -1.72, 2.42), 0.068, 10)
    # Roof warning amber beacon
    f.tube('Ink', (0, -0.32, 2.08), (0, -0.32, 2.20), 0.16, 12)
    f.tube('Lamp', (0, -0.32, 2.20), (0, -0.32, 2.44), 0.13, 12)
    # 4 heavy industrial tires
    for s in (-1, 1):
        for v in (1.46, -1.46):
            f.wheel(s, v, radius=0.52, width=0.42, track=1.22)


def fuel_bowser(x, z, yaw=0.0):
    """Armored Airfield Fuel Tanker Truck (fits 2.9 x 6.0 x 2.8 apron footprint)."""
    group('Vehicle • Fuel Bowser')
    f = Frame(x, z, yaw)
    # Heavy chassis frame rails
    f.part('Ink', 0, 0, 0.52, 2.15, 5.55, 0.32, 0.04)
    # Forward cab
    f.profile('Cases', 0, 2.46, [
        (1.05, 0.60), (2.78, 0.60), (2.82, 1.38), (2.52, 2.38), (1.05, 2.38)
    ], 0.05)
    f.part('Cab glass', 0, 2.66, 1.88, 2.16, 0.12, 0.68, 0.02, tilt=0.28)
    for s in (-1, 1):
        f.part('Cab glass', s * 1.24, 1.86, 1.88, 0.08, 1.24, 0.62, 0.02)
        f.part('Ice', s * 0.92, 2.82, 0.94, 0.40, 0.06, 0.18)
        f.part('Alarm', s * 0.98, -2.80, 0.72, 0.34, 0.06, 0.18)
    f.part('Ink', 0, 2.81, 1.02, 1.32, 0.08, 0.56)
    for k in range(5):
        f.part('Alloy', 0, 2.85, 0.80 + k * 0.11, 1.18, 0.04, 0.04)
    f.part('Gunmetal', 0, 2.86, 0.58, 2.58, 0.22, 0.24, 0.03)
    f.part('Lamp', 0, 1.88, 2.48, 0.92, 0.22, 0.14, 0.02)
    # Pressurized cylindrical aviation fuel tank with structural bands
    f.tube('Paint', (0, 0.88, 1.72), (0, -2.58, 1.72), 1.04, 20)
    for v in (0.88, -2.58):
        f.tube('Gunmetal', (0, v - 0.06, 1.72), (0, v + 0.06, 1.72), 1.06, 20)
    for v in (0.15, -0.85, -1.85):
        f.tube('Vermilion', (0, v - 0.12, 1.72), (0, v + 0.12, 1.72), 1.07, 20)
    # Top inspection walkway & hatches
    f.part('Gunmetal', 0, -0.85, 2.78, 0.84, 3.10, 0.06, 0.01)
    for v in (0.1, -0.85, -1.8):
        f.tube('Alloy', (0, v, 2.78), (0, v, 2.90), 0.24, 12)
    # Side hose cabinet & rear bumper
    for s in (-1, 1):
        f.part('Gunmetal', s * 1.16, -0.25, 0.96, 0.32, 1.45, 0.56, 0.03)
        f.part('Hazard', s * 1.33, -0.25, 0.96, 0.03, 1.28, 0.14)
    f.part('Gunmetal', 0, -2.78, 0.58, 2.52, 0.22, 0.24, 0.03)
    # 6 wheels (front steer + dual rear axle)
    for s in (-1, 1):
        for v in (1.96, -1.10, -2.18):
            f.wheel(s, v, radius=0.50, width=0.38, track=1.18)


def cargo_truck(x, z, yaw=0.0):
    """Military Supply Transport Truck with ribbed canvas cargo bed (fits 6.0 x 2.9 x 2.8)."""
    group('Vehicle • Supply Truck')
    f = Frame(x, z, yaw)
    f.part('Ink', 0, 0, 0.52, 2.15, 5.55, 0.32, 0.04)
    # Armored forward cab
    f.profile('Gunmetal', 0, 2.42, [
        (1.05, 0.62), (2.78, 0.62), (2.82, 1.36), (2.56, 2.34), (1.05, 2.34)
    ], 0.05)
    f.part('Cab glass', 0, 2.66, 1.84, 2.10, 0.12, 0.62, 0.02, tilt=0.25)
    for s in (-1, 1):
        f.part('Cab glass', s * 1.22, 1.86, 1.84, 0.08, 1.20, 0.56, 0.02)
        f.part('Lamp', s * 0.92, 2.82, 0.96, 0.38, 0.06, 0.18)
        f.part('Alarm', s * 0.96, -2.78, 0.72, 0.34, 0.06, 0.16)
    f.part('Gunmetal', 0, 2.86, 0.58, 2.54, 0.24, 0.24, 0.04)
    # Wooden/steel flatbed & canvas-covered cargo canopy with ribs
    f.part('Armor', 0, -0.88, 0.96, 2.52, 3.68, 0.52, 0.04)
    f.part('Canvas', 0, -0.88, 1.96, 2.42, 3.58, 1.48, 0.14)
    for v in (0.72, -0.08, -0.88, -1.68, -2.48):
        f.part('Gunmetal', 0, v, 1.98, 2.50, 0.09, 1.54, 0.04)
    # Rear tailgate chains & bumper
    f.part('Hazard', 0, -2.74, 0.96, 2.36, 0.04, 0.14)
    f.part('Gunmetal', 0, -2.76, 0.56, 2.50, 0.22, 0.24, 0.03)
    # 6 wheels
    for s in (-1, 1):
        for v in (1.95, -1.08, -2.14):
            f.wheel(s, v, radius=0.50, width=0.38, track=1.18)
