# Leg Day Express street props, modelled with build123d (render skill).
# Units: metres. Axes: X right, Y forward (front of the vehicle), Z up; ground at Z = 0.
# Exported per material as "<prop>.<material>" nodes into props.glb for the game.
import sys
sys.path.insert(0, '/tmp/props')
from build123d import *
from glb import write

def fil(shape, r, sel=None):
    try: return fillet((sel or shape.edges()), r) if sel is not None else fillet(shape.edges(), r)
    except Exception as e:
        print('fillet failed', r, e); return shape

def rbox(w, l, h, r, at=(0, 0, 0), rot=(0, 0, 0)):
    b = Box(w, l, h)
    try: b = fillet(b.edges(), r)
    except Exception as e: print('rbox fillet', e)
    return Pos(*at) * Rot(*rot) * b

def wheel(y, r=0.22, w=0.1, x=0.0):
    t = Pos(x, y, r) * Rot(0, 90, 0) * Torus(r - w * 0.55, w * 0.55)
    rim = Pos(x, y, r) * Rot(0, 90, 0) * Cylinder(r - w * 0.75, w * 0.8)
    try: rim = fillet(rim.edges(), w * 0.2)
    except Exception: pass
    hub = Pos(x, y, r) * Rot(0, 90, 0) * Cylinder(r * 0.28, w * 1.1)
    return t, rim, hub

parts = []
# ---------------- scooter (parked two-wheeler, ~1.75 m long)
tf, rf, hf = wheel(0.58, 0.21, 0.1)
tr, rr, hr = wheel(-0.58, 0.21, 0.1)
body = rbox(0.34, 0.78, 0.34, 0.12, (0, -0.33, 0.5))            # rear body over the engine
body += rbox(0.28, 0.5, 0.06, 0.025, (0, 0.18, 0.29))           # floorboard
apron = rbox(0.38, 0.14, 0.66, 0.06, (0, 0.42, 0.6), (-14, 0, 0))  # leg shield / front apron
fender = Pos(0, 0.58, 0.21) * Rot(0, 90, 0) * (Cylinder(0.27, 0.13) - Cylinder(0.235, 0.2))
fender = fender - Pos(0, 0.58, -0.05) * Box(0.5, 0.8, 0.5)       # keep the top arc only
fender = fender - Pos(0, 0.3, 0.2) * Box(0.5, 0.3, 0.6)
seat = rbox(0.3, 0.6, 0.1, 0.045, (0, -0.3, 0.72))
column = Pos(0, 0.5, 0.88) * Rot(-14, 0, 0) * Cylinder(0.035, 0.42)
fork = Pos(0, 0.56, 0.45) * Rot(-14, 0, 0) * Cylinder(0.025, 0.45)
bar = Pos(0, 0.53, 1.08) * Rot(0, 90, 0) * Cylinder(0.018, 0.66)
grips = Pos(0.3, 0.53, 1.08) * Rot(0, 90, 0) * Cylinder(0.026, 0.11) + Pos(-0.3, 0.53, 1.08) * Rot(0, 90, 0) * Cylinder(0.026, 0.11)
headc = rbox(0.3, 0.16, 0.14, 0.05, (0, 0.55, 1.04))            # handlebar cover
light = Pos(0, 0.635, 1.03) * scale(Sphere(0.07), (1, 0.5, 0.75))
tail = rbox(0.16, 0.05, 0.05, 0.02, (0, -0.73, 0.6))
mirrors = Pos(0.2, 0.52, 1.25) * scale(Sphere(0.05), (1, 0.4, 0.7)) + Pos(-0.2, 0.52, 1.25) * scale(Sphere(0.05), (1, 0.4, 0.7))
stems = Pos(0.17, 0.53, 1.16) * Rot(0, -15, 0) * Cylinder(0.008, 0.18) + Pos(-0.17, 0.53, 1.16) * Rot(0, 15, 0) * Cylinder(0.008, 0.18)
parts += [('scooter_paint', body + apron + fender + headc), ('scooter_seat', seat + grips), ('scooter_tyre', tf + tr),
          ('scooter_metal', rf + rr + column + fork + bar + mirrors + stems), ('scooter_dark', hf + hr), ('scooter_light', light), ('scooter_tail', tail)]

# ---------------- auto-rickshaw (three-wheeler, front at Y = 0, ~2.45 m long, 1.42 m wide)
ft, frim, fhub = wheel(-0.28, 0.24, 0.15)
rtL, rrL, rhL = wheel(-2.15, 0.26, 0.17, 0.62)
rtR, rrR, rhR = wheel(-2.15, 0.26, 0.17, -0.62)
nose = rbox(0.78, 0.62, 0.78, 0.22, (0, -0.33, 0.66))                  # rounded front cowl over the wheel
nose = nose - Pos(0, -0.28, 0.24) * Rot(0, 90, 0) * Cylinder(0.3, 0.3)  # wheel arch
tub = rbox(1.38, 1.75, 0.5, 0.14, (0, -1.6, 0.66))                     # passenger tub
tub = tub - Pos(0.62, -2.15, 0.26) * Rot(0, 90, 0) * Cylinder(0.32, 0.4) - Pos(-0.62, -2.15, 0.26) * Rot(0, 90, 0) * Cylinder(0.32, 0.4)
dash = rbox(1.0, 0.25, 0.3, 0.08, (0, -0.72, 1.0))
band = rbox(1.4, 1.05, 0.42, 0.1, (0, -1.9, 1.12))                      # yellow upper body behind the seat
roof = rbox(1.48, 2.15, 0.26, 0.12, (0, -1.38, 1.86))                   # canopy
back = rbox(1.42, 0.08, 0.72, 0.03, (0, -2.42, 1.45))
pill = None
for x in (0.6, -0.6):
    for y in (-0.62, -1.55):
        c = Pos(x, y, 1.3) * Cylinder(0.028, 0.95)
        pill = c if pill is None else pill + c
screen = Pos(0, -0.62, 1.32) * Rot(-12, 0, 0) * Box(1.16, 0.02, 0.6)
seatA = rbox(1.2, 0.48, 0.14, 0.05, (0, -1.85, 0.96))
lamp1 = Pos(0, 0.01, 0.82) * scale(Sphere(0.09), (1, 0.6, 1))
indic = Pos(0.36, -0.08, 0.86) * Sphere(0.035) + Pos(-0.36, -0.08, 0.86) * Sphere(0.035)
parts += [('auto_green', nose + tub + dash), ('auto_yellow', band), ('auto_canopy', roof + back), ('auto_metal', pill + frim + rrL + rrR),
          ('auto_tyre', ft + rtL + rtR), ('auto_dark', fhub + rhL + rhR + seatA), ('auto_glass', screen), ('auto_light', lamp1), ('auto_tail', indic)]

# ---------------- street lamp (pole at origin, arm reaching +X, 7 m)
base = Pos(0, 0, 0.25) * Cylinder(0.16, 0.5)
base = fil(base, 0.04, base.edges().group_by(Axis.Z)[-1])
pole = Pos(0, 0, 3.6) * Cone(0.1, 0.065, 6.4)
arm = Pos(0, 0, 6.8) * Rot(0, 90, 0) * Cylinder(0.045, 1.6, align=(Align.CENTER, Align.CENTER, Align.MIN))
elbow = Pos(0, 0, 6.8) * Sphere(0.07)
head = rbox(0.62, 0.26, 0.12, 0.05, (1.55, 0, 6.8))
glow = Pos(1.55, 0, 6.735) * Box(0.48, 0.18, 0.02)
parts += [('lamp_pole', base + pole + arm + elbow), ('lamp_head', head), ('lamp_light', glow)]

if __name__ == '__main__':
    n = write('/tmp/props/props.glb', parts)
    print('triangles', n)
