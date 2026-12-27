"""The four floors of Hotel Savera: rooms, doors, windows, furniture; then the light in them.
  python places.py out_dir props.bin [lobby guest cellar ball] [--bake]     (needs bpy, scipy, Pillow)
Light is path traced by Blender's Cycles and kept as three grey pictures, one a light: the moon, the lamps, the dawn. The game colours and mixes them live, so lamps can fail and lightning can strike."""
import sys, json, numpy as np
from mesh import Mesh, write, rng
HT = .08      # half a wall
def R(x0, z0, x1, z1, h, floor, wall, wain=1.0, ceil='plaster', skirt=1): return dict(b=(x0, z0, x1, z1), h=h, floor=floor, wall=wall, wain=wain, ceil=ceil, skirt=skirt)
P = {}
# doors: (x, z, axis along which the wall runs, kind) kinds: d = door leaf, a = open arch, D = locked for ever. windows: (x, z, side the room lies on)
P['lobby'] = dict(
  rooms=dict(lobby=R(0, 0, 12, 10, 4.4, 'checker', 'green'), hall=R(12, 3, 26, 5.4, 3.1, 'plank', 'green'), dining=R(12, 5.4, 22, 13, 3.6, 'parquet', 'rose'), office=R(12, -2, 17, 3, 3.1, 'plank', 'green'), lounge=R(17, -3, 23, 3, 3.1, 'plank', 'rose'), store=R(22, 5.4, 26, 10, 3.0, 'concrete', 'plaster', 0)),
  doors=[(12, 4.2, 'z', 'a'), (14.5, 5.4, 'x', 'd'), (12, 9, 'z', 'a'), (14.5, 3, 'x', 'd'), (12, .9, 'z', 'd'), (20, 3, 'x', 'd'), (24.4, 5.4, 'x', 'd'), (22, 8.6, 'z', 'd'), (5.5, 10, 'x', 'D'), (6.5, 10, 'x', 'D')],
  windows=[(2.6, 10, 's'), (9.4, 10, 's'), (15, 13, 's'), (19, 13, 's'), (26, 4.2, 'e'), (20, -3, 'n'), (14.5, -2, 'n')], win=(1.3, .75, 2.75), turn=.5,
  lamps=[(8.3, 1.14, 1.2, 14, 'lamp'), (17.2, 1.9, 5.3, 9, 'sconceN'), (24, 3.0, 7.6, 12, 'bulb')],
  props=[('desk', 6, .85, 0), ('keyrack', 6, HT, 0), ('bell', 5.2, 1.3, 0, 1.11), ('phone', 6.9, 1.2, .2, 1.11), ('lamp', 8.3 - .75, 1.15, 0, 1.11), ('balus', 1.35, 3.2, 0), ('clock', 11.72, 6.6, -1.571), ('sheet_sofa', 3.4, 6.6, 1.571), ('sheet_arm', 5.4, 8.4, 2.7), ('sheet_table', 5.3, 6.4, .1), ('sheet_arm', 8.6, 7.6, -2.2), ('plant', 11.4, .5, 0), ('plant', .6, 9.4, 1), ('chandelier', 6, 5.4, 0, 4.4), ('trolley', 9.9, 9.1, .3), ('suitcase', 9.7, 2.9, .5), ('suitcase', 3.0, 4.2, 1.2), ('curtain', 2.6, 9.98, 3.142, .45), ('curtain', 9.4, 9.98, 3.142, .45), ('radiator', .06, 7.6, 1.571),
    ('dtable', 15, 8.0, 0), ('dtable', 19.2, 8.2, .06), ('dtable', 15.2, 11, -.05), ('dtable', 19, 11, 0), ('candelabra', 15, 8.0, 0, .77), ('candelabra', 19.2, 8.2, 0, .77), ('candelabra', 15.2, 11, 0, .77), ('candelabra', 19, 11, 0, .77), ('curtain', 15, 12.98, 3.142, .45), ('curtain', 19, 12.98, 3.142, .45), ('piano', 21.9, 11.3, -1.571), ('stool', 20.9, 11.3, 0), ('chandelier', 17, 9.4, 0, 3.6), ('fallen', 17.2, 10.2, .7), ('gramophone', 12.55, 12.4, 1.2, .78), ('nightstand', 12.12, 12.4, 1.571),
    ('dresser', 12.3, -1.2 + .2, 1.571), ('wardrobe', 16.6, -.9, -1.571), ('sheet_table', 14.4, .5, 0), ('chair', 14.4, -.6, 0), ('crate', 16.3, 2.3, .2), ('curtain', 14.5, -1.98, 0, .45),
    ('sheet_sofa', 20, -1.6, 0), ('sheet_arm', 18.2, .3, 1.3), ('sheet_figure', 22.2, 1.9, -2.4), ('gramophone', 17.55, 2.45, 1.571, .56), ('nightstand', 17.1, 2.45, 1.571), ('curtain', 20, -2.98, 0, .45), ('plant', 22.4, -2.4, 0),
    ('shelf', 25.85, 8.6, -1.571), ('shelf', 25.85, 6.6, -1.571), ('fusebox', 24, 9.9, 3.142), ('crate', 22.6, 6.1, .1), ('crate', 22.6, 6.1, .4, .54), ('bucket', 23.2, 9.3, 0), ('radiator', 24.9, 3.04, 0)] +
    [('chair', x + dx, z + s * 1.0, 0 if s < 0 else 3.142) for x, z in ((15, 8.0), (19.2, 8.2), (15.2, 11), (19, 11)) for s in (-1, 1) for dx in (-.55, .5) if (x, s, dx) != (15.2, -1, .5)] + [(f'pic{i}', x, 3.0 + HT if i % 2 else 5.4 - HT, 0 if i % 2 else 3.142, 1.35) for i, x in enumerate((16.8, 12.95, 18.4, 18.35, 20.6, 21.9, 22.4))] + [('sconce', x, 5.4 - HT, 3.142, 1.8) for x in (13.3, 17.2, 23.2)] + [('sconce', 23.6, 3 + HT, 0, 1.8), ('exitsign', 6, 10 - HT, 3.142, 2.35)],
  start=(6, 3.2, 3.14))
P['guest'] = dict(
  rooms=dict(south=R(2, 8, 26, 10.2, 2.9, 'carpet', 'red'), north=R(2, 0, 26, 2.2, 2.9, 'carpet', 'red'), west=R(2, 2.2, 4.2, 8, 2.9, 'carpet', 'red'), east=R(23.8, 2.2, 26, 8, 2.9, 'carpet', 'red'), lift=R(-.2, 8.1, 2, 10.1, 2.5, 'plank', 'panel', 2.4),
    r301=R(2, 10.2, 8, 15, 2.9, 'plank', 'green'), r302=R(8, 10.2, 14, 15, 2.9, 'plank', 'rose'), r303=R(14, 10.2, 20, 15, 2.9, 'plank', 'green'), r313=R(20, 10.2, 26, 15, 2.9, 'plank', 'red'), r305=R(4.2, 2.2, 10, 8, 2.9, 'plank', 'rose'), linen=R(10, 2.2, 13.5, 8, 2.9, 'plank', 'plaster', 0), r306=R(13.5, 2.2, 19, 8, 2.9, 'plank', 'green'), bath=R(19, 2.2, 23.8, 8, 2.9, 'tilef', 'tile', 1.6)),
  doors=[(2, 9.1, 'z', 'a'), (3.1, 8, 'x', 'a2'), (3.1, 2.2, 'x', 'a2'), (24.9, 8, 'x', 'a2'), (24.9, 2.2, 'x', 'a2'), (5, 10.2, 'x', 'd'), (11, 10.2, 'x', 'd'), (17, 10.2, 'x', 'd'), (23, 10.2, 'x', 'd'), (7, 8, 'x', 'd'), (11.8, 8, 'x', 'd'), (11.8, 2.2, 'x', 'd'), (16, 2.2, 'x', 'd'), (21.5, 8, 'x', 'd'), (21.5, 2.2, 'x', 'd')],
  windows=[(5, 0, 'n'), (9.5, 0, 'n'), (14, 0, 'n'), (18.5, 0, 'n'), (23, 0, 'n'), (26, 9.1, 'e'), (6.6, 15, 's'), (12.6, 15, 's'), (18.6, 15, 's'), (24.6, 15, 's')], win=(1.2, .7, 2.5), turn=.45,
  lamps=[(8.8, 1.86, 9.95, 9, 'sconceS'), (20, 1.86, 8.25, 9, 'sconce'), (1, 2.42, 9.1, 6, 'none'), (21.5, 2.75, 5, 8, 'bulb')],
  props=[('trolley', 13.4, 9.7, 1.571), ('nightstand', 8, .1, 0), ('plant', 25.5, .6, 0), ('plant', 2.5, .5, 0), ('sheet_table', 25.4, 5, .3), ('chair', 2.35, 5, 1.571), ('suitcase', 19.3, 9.8, .1), ('radiator', 11.6, .05, 0), ('radiator', 21, .05, 0),
    ('bulb', 21.5, 5, 0, 2.9), ('bath', 19.8, 5.0, 0), ('basin', 23.7, 4.2, -1.571), ('basin', 23.7, 5.5, -1.571), ('bucket', 22.9, 7.4, 0), ('shelf', 10.12, 5, 1.571), ('shelf', 13.38, 5, -1.571), ('shelf', 13.38, 3.4, -1.571), ('crate', 10.6, 6.9, .1), ('sheet_figure', 13, 6.9, -2.0)] +
    [p for (x0, z0, sx, hd) in ((2, 10.2, 1, 0), (8, 10.2, 1, 0), (14, 10.2, 1, 0), (20, 10.2, 1, 0)) for p in (('bed', x0 + .1, z0 + 2.5, 1.571), ('nightstand', x0 + .1, z0 + 1.25, 1.571), ('lamp', x0 + .3, z0 + 1.25, 0, .58), ('wardrobe', x0 + 5.88, z0 + 1.2, -1.571), ('dresser', x0 + 1.6, z0 + 4.7, 3.142), ('curtain', x0 + 4.6, z0 + 4.78, 3.142, .2), ('chair', x0 + 4.9, z0 + 3.2, -.9 - x0 * .3))] +
    [('bed', 4.3, 5.2, 1.571), ('nightstand', 4.3, 3.9, 1.571), ('lamp', 4.5, 3.9, 0, .58), ('wardrobe', 9.9, 4, -1.571), ('dresser', 6.5, 2.3, 0), ('sheet_arm', 8.8, 6.9, 2.6), ('bed', 18.9, 5.4, -1.571), ('nightstand', 18.9, 6.8, -1.571), ('lamp', 18.7, 6.8, 0, .58), ('wardrobe', 13.62, 4, 1.571), ('dresser', 15.5, 7.9, 3.142), ('fallen', 16.2, 5.2, 1)] +
    [(f'pic{i % 8}', x, z, r, 1.3) for i, (x, z, r) in enumerate(((9, 8 + HT, 0), (14.6, 8 + HT, 0), (18.6, 8 + HT, 0), (13.6, 10.2 - HT, 3.142), (20.6, 10.2 - HT, 3.142), (4.2 - HT, 5, -1.571), (23.8 + HT, 6, 1.571), (7, 2.2 - HT, 3.142)))] + [('sconce', x, 10.2 - HT, 3.142, 1.75) for x in (8.8, 14.6, 19.0)] + [('sconce', x, 8 + HT, 0, 1.75) for x in (9.9, 20)] + [('sconce', x, 2.2 - HT, 3.142, 1.75) for x in (9, 18.6)] + [('exitsign', 2 + HT, 9.1, 1.571, 2.4)],
  start=(3.2, 9.1, 4.71), runner=[])
P['cellar'] = dict(
  rooms=dict(kitchen=R(0, 0, 9, 7, 3.1, 'concrete', 'tile', 1.6), passage=R(9, 0, 11.4, 16, 2.8, 'concrete', 'brick', 0), laundry=R(11.4, 0, 19, 5.5, 3.0, 'concrete', 'tile', 1.6), boiler=R(11.4, 5.5, 20, 14, 3.8, 'concrete', 'brick', 0), cold=R(2, 7, 9, 11, 2.8, 'concrete', 'tile', 2.6), pantry=R(2, 11, 9, 16, 2.8, 'concrete', 'plaster', 0)),
  doors=[(9, 3, 'z', 'd'), (6, 7, 'x', 'd'), (9, 9.4, 'z', 'd'), (4, 11, 'x', 'd'), (9, 13.6, 'z', 'd'), (11.4, 2.6, 'z', 'd'), (15.5, 5.5, 'x', 'd'), (11.4, 9.6, 'z', 'a'), (10.2, 16, 'x', 'D')],
  windows=[(3, 0, 'n'), (6.5, 0, 'n'), (14, 0, 'n'), (17, 0, 'n'), (20, 11.5, 'e'), (2, 13.5, 'w')], win=(1.1, 1.95, 2.65), turn=.35,
  lamps=[(10.2, 2.66, 6.4, 9, 'bulb'), (15.8, .85, 9.0, 7, 'fire'), (3, 2.95, 4.2, 8, 'bulb')],
  props=[('bulb', 10.2, 6.4, 0, 2.8), ('bulb', 3, 4.2, 0, 3.1), ('stove', 2.2, .1, 0), ('stove', 5.0, .1, 0), ('worktop', 3, 3.4, 0), ('worktop', 6, 3.4, .05), ('shelf', .12, 2.6, 1.571), ('shelf', .12, 5, 1.571), ('worktop', 7.3, 6.45, 0), ('basin', 1.4, 6.9, 3.142), ('hooks', 4.5, 3.4, 0, 2.5), ('bucket', 7.6, 1, 0), ('crate', 8.3, .6, .2),
    ('washer', 12.4, .1, 0), ('washer', 13.35, .1, 0), ('washer', 15.4, .1, 0), ('washer', 16.35, .1, 0), ('sheet_table', 16.8, 3.6, .2), ('basin', 18.9, 2.2, -1.571), ('shelf', 18.88, 4, -1.571), ('sheet_figure', 12.1, 4.7, .8), ('bucket', 14.4, 1.0, 0),
    ('boiler', 15.8, 13.9, 3.142), ('boiler', 18.4, 13.9, 3.142), ('crate', 12, 13.3, .1), ('crate', 12.1, 13.2, .5, .53), ('crate', 12.9, 13.4, 0), ('shelf', 19.88, 7.4, -1.571), ('worktop', 14.2, 9.2, 1.571),
    ('hooks', 5.5, 8.6, 0, 2.2), ('hooks', 5.5, 9.8, 0, 2.2), ('shelf', 2.12, 9, 1.571), ('crate', 8.4, 7.6, 0), ('shelf', 5, 15.88, 3.142), ('shelf', 7, 15.88, 3.142), ('shelf', 6.4, 11.12, 0), ('crate', 5.6, 13.6, .3), ('crate', 5.0, 13.4, .9), ('crate', 5.4, 13.5, .1, .54), ('exitsign', 10.2, 16 - HT, 3.142, 2.3)],
  valves=[(.08, 6.2, 1.571), (18.92, .9, -1.571), (11.48, 12.0, 1.571), (8.92, 11.8, -1.571)],
  start=(10.2, 14.8, 0), water=.09)
P['ball'] = dict(
  rooms=dict(ball=R(0, 0, 18, 13, 5.6, 'parquet', 'blue'), foyer=R(18, -2.4, 20.6, 13, 3.4, 'carpet', 'blue'), dress=R(20.6, -2.4, 27, 5, 3.0, 'plank', 'rose'), gallery=R(20.6, 5, 27, 13, 3.4, 'parquet', 'red'), back=R(0, -2.4, 18, 0, 2.8, 'plank', 'plaster', 0), tower=R(-5, 3.5, 0, 9.5, 4.6, 'plank', 'brick', 0)),
  doors=[(18, 3.2, 'z', 'd'), (18, 9.6, 'z', 'a'), (20.6, 1.5, 'z', 'd'), (20.6, 7, 'z', 'd'), (20.6, 11.4, 'z', 'd'), (24, 5, 'x', 'd'), (18, -1.2, 'z', 'd'), (3, 0, 'x', 'd'), (13.6, 0, 'x', 'd'), (0, 6.5, 'z', 'd')],
  windows=[(2.4, 13, 's'), (5.7, 13, 's'), (9, 13, 's'), (12.3, 13, 's'), (15.6, 13, 's'), (19.3, 13, 's'), (27, 7.5, 'e'), (27, 10.5, 'e'), (27, 1.4, 'e'), (-5, 6.5, 'w'), (5.5, -2.4, 'n'), (11, -2.4, 'n')], win=(1.6, .35, 4.3), wins={(27, 1.4): (1.2, .7, 2.6), (27, 7.5): (1.2, .7, 2.8), (27, 10.5): (1.2, .7, 2.8), (19.3, 13): (1.3, .7, 2.8), (5.5, -2.4): (1.1, .9, 2.4), (11, -2.4): (1.1, .9, 2.4)}, turn=.4,
  lamps=[(18.25, 1.96, 6.3, 9, 'sconceE'), (25.9, 1.1, -2.0, 8, 'none')],
  props=[('chandelier', 5, 6.5, 0, 5.6), ('chandelier', 13, 6.5, 0, 5.6), ('piano', 9.6, .1, 0), ('stool', 9.6, 1.1, 0), ('gramophone', 7.4, .45, .3, .56), ('nightstand', 7.4, .1, 0), ('dtable', 2, 3.2, 1.571), ('dtable', 16, 11, 0), ('candelabra', 2, 3.2, 0, .77), ('candelabra', 16, 11, 0, .77), ('sheet_sofa', 5.2, .6, 0), ('sheet_arm', 16.9, 1.2, -.6), ('sheet_table', 1.4, 11.4, .2), ('sheet_figure', 6.4, 9.6, 2.0), ('sheet_figure', 11.2, 8.8, -.9), ('sheet_figure', 12.4, 4.0, .4), ('sheet_figure', 5.0, 4.4, 1.2), ('fallen', 8.2, 7, 2), ('plant', 17.5, 12.4, 0), ('plant', .5, .6, 0),
    ('dresser', 21.9, -2.2, 0), ('dresser', 23.6, -2.2, 0), ('dresser', 25.6, -2.2, 0), ('lamp', 26.0, -1.95, 0, .8), ('chair', 21.9, -.9, 3.142), ('chair', 23.6, -.8, 2.8), ('wardrobe', 26.88, 3.6, -1.571), ('wardrobe', 21.6, 4.9, 3.142), ('suitcase', 25.4, 4.3, .4), ('sheet_figure', 24.6, 2.6, -2.2),
    ('sheet_sofa', 23.8, 9.2, 0), ('crate', 2, -1.9, 0), ('crate', 8, -.5, .1), ('crate', 8.1, -.5, .3, .54), ('shelf', 15.6, -2.3, 0), ('sheet_table', 11.6, -1.8, .4), ('rope', -2.6, 6.5, 0, 4.6), ('crate', -4.3, 9, .1), ('crate', -4.4, 4, .3), ('bucket', -.7, 8.9, 0), ('radiator', 18.05, 11.6, 1.571)] +
    [(f'pic{i}', x, z, r, 1.35) for i, (x, z, r) in enumerate(((22, 13 - HT, 3.142), (23.8, 13 - HT, 3.142), (25.6, 13 - HT, 3.142), (20.6 + HT, 9.2, 1.571), (22.2, 5 + HT, 0), (25.8, 5 + HT, 0), (27 - HT, 9.0, -1.571), (18 + HT, .8, 1.571)))] + [('curtain', x, 12.98, 3.142, 1.9) for x in (2.4, 5.7, 9, 12.3, 15.6)] + [('sconce', 18 + HT, z, 1.571, 1.85) for z in (6.3, 12.4)] + [('sconce', x, HT, 0, 2.1) for x in (1.4, 7, 11.4, 16.4)],
  start=(19.3, 5, 3.14))
TEX = dict(checker=2.4, plank=1.6, parquet=1.8, concrete=3.0, carpet=1.6, tilef=1.2, green=2.3, rose=2.3, red=2.3, blue=2.3, plaster=2.6, brick=2.6, tile=1.2, panel=1.2, wood=1.2)
DW, DH = 1.0, 2.14
class Atlas:
    """every big flat surface gets its own rectangle in the light picture"""
    def __init__(s, size): s.S = size; s.r = []
    def add(s, w, h): s.r.append((w, h)); return len(s.r) - 1
    def pack(s):
        lo, hi = 6., 90.
        for _ in range(18):
            d = (lo + hi) / 2; ok = s.tryp(d)
            if ok: lo = d; s.out = ok; s.d = d
            else: hi = d
        return s.d
    def tryp(s, d):
        x = y = rowh = 0; out = {}; q = [(int(np.ceil(h * d)) + 5, int(np.ceil(w * d)) + 5, i) for i, (w, h) in enumerate(s.r)]; q.sort(reverse=True)
        for h, w, i in q:
            if w > s.S: return None
            if x + w > s.S: x = 0; y += rowh; rowh = 0
            if y + h > s.S: return None
            out[i] = (x + 2.5, y + 2.5, s.r[i][0] * d, s.r[i][1] * d); x += w; rowh = max(rowh, h)
        return out
def segs(a, b, cuts):
    """what is left of a..b after taking out the cuts"""
    out = []; p = a
    for c0, c1 in sorted(cuts):
        if c0 > p: out.append((p, c0))
        p = max(p, c1)
    if p < b: out.append((p, b))
    return out
def build(name, size=2048):
    D = P[name]; A = Atlas(size); arch = {}; trim = {}; wins = []
    def face(room, tex, o, u, v, w, h):
        """flat surface from corner o along unit vectors u, v"""
        if w < .01 or h < .01: return
        o, u, v = (np.array(q, float) for q in (o, u, v)); n = np.cross(u, v); i = A.add(w, h); k = TEX.get(tex, 1.5); C = [(0, 0), (w, 0), (w, h), (0, h)]; pr = [o @ np.abs(u), o @ np.abs(v)]; su = np.sign(u.sum()); sv = np.sign(v.sum())
        nu = max(1, int(np.ceil(w / 4))); arch.setdefault((room, tex), []).append(dict(V=np.array([o + u * a + v * b for a, b in C]), N=np.tile(n, (4, 1)), U=np.array([((pr[0] + su * a) / k, (pr[1] + sv * b) / k) for a, b in C]), i=i, C=C))
    for rn, r in D['rooms'].items():
        x0, z0, x1, z1 = r['b']; h = r['h']; T = trim.setdefault(rn, Mesh()); X0, Z0, X1, Z1 = x0 + HT, z0 + HT, x1 - HT, z1 - HT
        face(rn, r['floor'], (X0, 0, Z1), (1, 0, 0), (0, 0, -1), X1 - X0, Z1 - Z0); face(rn, r['ceil'], (X0, h, Z0), (1, 0, 0), (0, 0, 1), X1 - X0, Z1 - Z0)
        for side in 'nswe':
            ax = 'x' if side in 'ns' else 'z'; at = dict(n=z0, s=z1, w=x0, e=x1)[side]; a, b = (X0, X1) if ax == 'x' else (Z0, Z1); I = dict(n=Z0, s=Z1, w=X0, e=X1)[side]; inn = dict(n=(0, 0, 1), s=(0, 0, -1), w=(1, 0, 0), e=(-1, 0, 0))[side]
            pt = (lambda t, y, d=0: (t, y, I + d * inn[2])) if ax == 'x' else (lambda t, y, d=0: (I + d * inn[0], y, t)); fwd = side in 'ne' and side == 'n' or side == 'e'; fl = side in ('n', 'e')   # direction in which "right" goes when you look at the wall
            U = np.array((1, 0, 0) if ax == 'x' else (0, 0, 1), float) * (1 if side in 'ne' else -1)
            U = U if side in ('n', 's') else -U * -1 if side == 'e' else -U * -1
            def wall(tex, t0, t1, y0, y1, d=0):
                u = np.array((1., 0, 0) if ax == 'x' else (0, 0, 1.)); o = pt(t0, y0, d)
                if np.cross(u, (0, 1, 0)) @ np.array(inn) < 0: u = -u; o = pt(t1, y0, d)
                face(rn, tex, o, u, (0, 1, 0), t1 - t0, y1 - y0)
            def bar(t0, t1, y, hh, d, mat='wood', c='#ffffff', r_=.008, off=0):
                w = t1 - t0; p = pt((t0 + t1) / 2, y, d / 2 + off); T.box(mat, *((w, hh, d) if ax == 'x' else (d, hh, w)), *p, c, r_)
            op = []; 
            for x, z, k, kind in D['doors']:
                q, t = (z, x) if k == 'x' else (x, z)
                if k == ax and abs(q - at) < .01 and a < t < b: wd = dict(a=1.5, a2=1.9).get(kind, DW); op.append((t - wd / 2, t + wd / 2, 0, 2.35 if kind[0] == 'a' else DH, kind))
            for x, z, s in D['windows']:
                q, t = (z, x) if s in 'ns' else (x, z)
                if s == side and abs(q - at) < .01 and a < t < b: ww, y0, y1 = D.get('wins', {}).get((x, z), D['win']); op.append((t - ww / 2, t + ww / 2, y0, y1, 'w'))
            wn = r['wain']; low = 'tile' if r['wall'] == 'tile' else 'wood'; hi = 'plaster' if r['wall'] == 'tile' else 'wood' if r['wall'] == 'panel' else r['wall']
            for t0, t1 in segs(a, b, [(o[0], o[1]) for o in op]):
                if wn: wall(low, t0, t1, 0, wn); wall(hi, t0, t1, wn, h)
                else: wall(hi, t0, t1, 0, h)
                if low == 'wood' and wn:
                    L = t1 - t0; n = max(1, round(L / .62))
                    if L > .3:
                        for i in range(n):
                            c = t0 + (i + .5) * L / n; w2 = L / n - .13
                            if w2 > .12:
                                for yy in (.24, wn - .13): bar(c - w2 / 2, c + w2 / 2, yy, .022, .016)
                                for s in (-1, 1): p = pt(c + s * w2 / 2, .24, .008); T.box('wood', *((.022, wn - .35, .016) if ax == 'x' else (.016, wn - .35, .022)), *p, r=.005)
                    bar(t0, t1, wn - .03, .05, .045, r_=.014)
                elif wn: bar(t0, t1, wn - .02, .04, .02, 'enamel', '#3a5a50')
                if r['skirt'] and rn not in ('lift',) and low == 'wood' and r['wall'] not in ('brick', 'plaster'): bar(t0, t1, 0, .16, .026, r_=.01)
            if r['wall'] not in ('brick', 'tile', 'panel') and wn: bar(a, b, h - .10, .10, .10, 'enamel', '#8a8272', .03); bar(a, b, h - .17, .07, .045, 'enamel', '#8a8272', .02); bar(a, b, h - .52, .035, .022, 'wood')
            for t0, t1, y0, y1, kind in op:
                if y1 < h: 
                    if y1 < wn: wall(low, t0, t1, y1, wn); wall(hi, t0, t1, wn, h)
                    else: wall(hi, t0, t1, y1, h)
                if kind == 'w':
                    if wn and wn > y0: wall(low, t0, t1, 0, y0)
                    elif wn: wall(low, t0, t1, 0, wn); wall(hi, t0, t1, wn, y0)
                    else: wall(hi, t0, t1, 0, y0)
                dp = -.22 if kind == 'w' else -HT; tex = 'wood' if r['wall'] not in ('brick', 'plaster', 'tile') or kind != 'w' else 'plaster'; o = np.array(inn, float); u = np.array((1., 0, 0) if ax == 'x' else (0, 0, 1.))
                for t, sg in ((t0, 1), (t1, -1)):    # sides of the opening, facing each other
                    p = np.array(pt(t, y0, dp)); q = o * 1.; n = np.cross(q, (0, 1, 0)); 
                    if n @ (u * sg) < 0: p = np.array(pt(t, y0, 0)); q = -o
                    face(rn, tex, p, q, (0, 1, 0), -dp, y1 - y0)
                for y, sg in ((y1, -1),) + (((y0, 1),) if kind == 'w' else ()):
                    p = np.array(pt(t0, y, dp)); e = u
                    if np.cross(e, o)[1] * sg < 0: p = np.array(pt(t1, y, dp)); e = -u
                    face(rn, tex, p, e, o, t1 - t0, -dp)
                cm, cc = ('wood', '#ffffff') if r['wall'] not in ('brick', 'tile') else ('metal', '#4a544c'); cw = .11
                for t in (t0 - cw / 2, t1 + cw / 2): bar(t - cw / 2, t + cw / 2, y0 if kind == 'w' else 0, y1 - y0 + .0, .035, cm, cc, .01); bar(t - .012, t + .012, y0 if kind == 'w' else 0, y1 - y0, .05, cm, cc, .008)
                bar(t0 - cw - .02, t1 + cw + .02, y1, cw + .01, .045, cm, cc, .012); bar(t0 - cw - .04, t1 + cw + .04, y1 + cw, .035, .075, cm, cc, .012)
                if kind == 'w':
                    bar(t0 - cw - .03, t1 + cw + .03, y0 - .05, .05, .12, cm, cc, .014); H = y1 - y0; W_ = t1 - t0; m = Mesh(); nx, ny = 3 if W_ > 1.25 else 2, max(1, round(H / .62))
                    for i in range(nx + 1): m.box('wood', .05 if i in (0, nx) else .028, H, .04, -W_ / 2 + i * W_ / nx, 0, 0, '#d8d0c0', .006)
                    for j in range(ny + 1): m.box('wood', W_, .06 if j in (0, ny) else .028, .036, 0, j * H / ny - (.03 if j else 0), 0, '#d8d0c0', .006)
                    ang = dict(n=0, s=np.pi, w=np.pi / 2, e=-np.pi / 2)[side]; T.put(m, *pt((t0 + t1) / 2, y0, -.15), ang); g = Mesh().quad('glass', (-W_ / 2, 0, 0), (W_ / 2, 0, 0), (W_ / 2, H, 0), (-W_ / 2, H, 0), [[0, 0], [W_, 0], [W_, H], [0, H]]); T.put(g, *pt((t0 + t1) / 2, y0, -.17), ang); wins.append(dict(p=[round(float(q), 3) for q in pt((t0 + t1) / 2, y0, -.12)], w=W_, h=H, n=list(inn), room=rn, nx=nx, ny=ny))
        if rn in ('lobby', 'ball', 'dining', 'gallery'):       # ceiling beams
            nx, nz = max(1, round((x1 - x0) / 4)), max(1, round((z1 - z0) / 4))
            for i in range(1, nx): T.box('wood', .22, .2, Z1 - Z0, x0 + (x1 - x0) * i / nx, h - .2, (z0 + z1) / 2, r=.02)
            for i in range(1, nz): T.box('wood', X1 - X0, .16, .18, (x0 + x1) / 2, h - .16, z0 + (z1 - z0) * i / nz, r=.02)
        if rn in ('passage', 'boiler', 'laundry', 'kitchen'):
            for j in range(3): xx = x0 + .35 + j * .2; T.tube('metal', [(xx, h - .2 - j * .05, z) for z in np.linspace(Z0, Z1, 8)], [.07, .05, .035][j], ['#5a4a40', '#8a5a3a', '#6a6a64'][j], 12)
    for x, z, ry in D.get('valves', []): pass
    d = A.pack(); ch = []; print(name, 'light map', round(d, 1), 'px/m', len(A.r), 'surfaces')
    rect = {}
    for (rn, tex), L in arch.items():
        V = []; N = []; U = []; U2 = []; F = []
        for q in L:
            x, y, w, h = A.out[q['i']]; a, b = q['C'][2]; o = len(V) * 4; V.append(q['V']); N.append(q['N']); U.append(q['U']); U2.append(np.array([((x + c[0] / a * w) / size, (y + c[1] / b * h) / size) for c in q['C']])); F += [[o, o + 1, o + 2], [o, o + 2, o + 3]]
        U = np.concatenate(U); U -= np.floor(U.min(0)); n = len(U); ch.append(dict(r=rn, m='A:' + tex, V=np.concatenate(V), N=np.concatenate(N), U=U, U2=np.concatenate(U2), C=np.full((n, 4), 255), F=F))
    for rn, T in trim.items():
        for m in T.p: V, N, U, C, F = T.get(m); ch.append(dict(r=rn, m=m, V=V, N=N, U=U, C=C, F=F))
    return D, A, ch, wins
def nav(D, props, step=.125):
    """distance to the nearest solid thing (red), walls that block sight (green), room number (blue)"""
    from scipy.ndimage import distance_transform_edt as edt
    b = np.array([r['b'] for r in D['rooms'].values()]); x0, z0 = b[:, :2].min(0) - .5; x1, z1 = b[:, 2:].max(0) + .5; nx, nz = int(np.ceil((x1 - x0) / step)), int(np.ceil((z1 - z0) / step)); X, Z = np.meshgrid(x0 + (np.arange(nx) + .5) * step, z0 + (np.arange(nz) + .5) * step); free = np.zeros((nz, nx), bool); room = np.zeros((nz, nx), int)
    for i, r in enumerate(D['rooms'].values()): a = r['b']; k = (X > a[0] + HT) & (X < a[2] - HT) & (Z > a[1] + HT) & (Z < a[3] - HT); free |= k; room[k] = i + 1
    for x, z, ax, kind in D['doors']:
        if kind == 'D': continue
        w = dict(a=1.5, a2=1.9).get(kind, DW) / 2; k = (np.abs((X if ax == 'x' else Z) - (x if ax == 'x' else z)) < w) & (np.abs((Z if ax == 'x' else X) - (z if ax == 'x' else x)) <= HT + step); free |= k
    walls = ~free; solid = walls.copy(); foot = {}
    for c in props:
        V = c['V']; k = V[(V[:, 1] < 1.7) & (V[:, 1] > .02)]
        if len(k): mn, mx = k[:, [0, 2]].min(0), k[:, [0, 2]].max(0); f = foot.get(c['n']); foot[c['n']] = (np.minimum(mn, f[0]), np.maximum(mx, f[1])) if f else (mn, mx)
    skip = ('chandelier', 'bulb', 'hooks', 'rope', 'sconce', 'exitsign', 'curtain', 'keyrack', 'bucket', 'lamp', 'bell', 'phone', 'candelabra', 'gramophone')
    for p in D['props']:
        n, x, z, ry = p[:4]; y = p[4] if len(p) > 4 else 0
        if n in skip or n.startswith('pic') or y > .1: continue
        mn, mx = foot[n]; c, s = np.cos(ry), np.sin(ry); dx, dz = X - x, Z - z; lx, lz = c * dx - s * dz, s * dx + c * dz; q = .06 if n.startswith('sheet') else 0; solid |= (lx > mn[0] + q) & (lx < mx[0] - q) & (lz > mn[1] + q) & (lz < mx[1] - q)
    d = edt(~solid) * step; img = np.stack([np.clip(d / 2 * 255, 0, 255), walls * 255, room * 12], -1).astype('u1'); return img, dict(x=float(x0), z=float(z0), step=step, w=nx, h=nz)
def bake(name, D, A, ch, wins, props, out, size=2048):
    import bpy, mathutils, time; from PIL import Image; from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; w3 = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    def mat(n, c): m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; return m
    AL = dict(checker=.35, plank=.16, parquet=.22, concrete=.25, carpet=.12, tilef=.4, green=.18, rose=.28, red=.16, blue=.14, plaster=.5, brick=.35, tile=.5, wood=.14); S = {'cloth': .4, 'wood': .16, 'metal': .3, 'enamel': .5, 'art': .2}; MT = {k: mat(k, (v,) * 3) for k, v in {**AL, **S}.items()}; img = bpy.data.images.new('b', size, size, float_buffer=True); half = bpy.data.images.new('h', size // 2, size // 2, float_buffer=True); TN = []; FAST = '--fast' in sys.argv
    for k in AL: nt = MT[k].node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; TN.append(t)
    def obj(n, V, F, m, U2=None):
        me = bpy.data.meshes.new(n); me.from_pydata(w3(np.asarray(V, float)).tolist(), [], np.asarray(F).tolist()); me.materials.append(m)
        if U2 is not None: uv = me.uv_layers.new(name='l'); uv.data.foreach_set('uv', np.asarray(U2)[np.asarray(F).ravel()].ravel())
        o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
    V = []; F = []; U = []; mi = []; o0 = 0; arch = [c for c in ch if c['m'][:2] == 'A:']; names = sorted({c['m'][2:] for c in arch})
    for c in arch: V.append(c['V']); F += (np.array(c['F']) + o0).tolist(); U.append(c['U2']); mi += [names.index(c['m'][2:])] * len(c['F']); o0 += len(c['V'])
    main = obj('arch', np.concatenate(V), F, MT[names[0]], np.concatenate(U)); [main.data.materials.append(MT[n]) for n in names[1:]]; main.data.polygons.foreach_set('material_index', mi)
    for c in ch:
        if c['m'] in S: obj('t', c['V'], c['F'], MT[c['m']])
    lib = {}
    for c in props:
        if c['m'] in S: me = bpy.data.meshes.new(c['n']); me.from_pydata(w3(c['V']).tolist(), [], c['F'].tolist()); me.materials.append(MT[c['m']]); lib.setdefault(c['n'], []).append(me)
    for p in D['props']:
        for me in lib.get(p[0], []): o = bpy.data.objects.new('p', me); o.location = (p[1], -p[2], p[4] if len(p) > 4 else 0); o.rotation_euler = (0, 0, p[3]); sc.collection.objects.link(o)
    # probes: a tiny six-sided cross at every point of a coarse grid
    b = np.array([r['b'] for r in D['rooms'].values()]); lo = b[:, :2].min(0); hi = b[:, 2:].max(0); hm = max(r['h'] for r in D['rooms'].values()); st = .5; gx, gz = int(round((hi[0] - lo[0]) / st)), int(round((hi[1] - lo[1]) / st)); ny = 5; ys = np.linspace(.25, hm - .35, ny); X, Y, Z = np.meshgrid(lo[0] + (np.arange(gx) + .5) * st, ys, lo[1] + (np.arange(gz) + .5) * st, indexing='ij'); c = np.stack([X, Y, Z], -1).reshape(-1, 3); inside = np.zeros(len(c), bool)
    for r in D['rooms'].values(): a = r['b']; inside |= (c[:, 0] > a[0] + .1) & (c[:, 0] < a[2] - .1) & (c[:, 2] > a[1] + .1) & (c[:, 2] < a[3] - .1) & (c[:, 1] < r['h'] - .05)
    ci = np.where(inside)[0]; e = .012; T = []; 
    for n in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)): n = np.array(n, float); a = np.roll(n, 1); q = np.cross(n, a); T.append(np.stack([n * .02 + a * e, n * .02 + q * e, n * .02 - (a + q) * e]))
    pv = (c[ci][:, None, None] + np.array(T)[None]).reshape(-1, 3); pr = obj('probe', pv, np.arange(len(pv)).reshape(-1, 3), MT['plaster']); ca = pr.data.color_attributes.new('b', 'FLOAT_COLOR', 'POINT'); pr.data.color_attributes.active_color = ca; pr.visible_diffuse = pr.visible_shadow = False
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 5; sc.cycles.sample_clamp_indirect = 6; sc.render.bake.margin = 2; sc.render.bake.use_clear = True; sc.render.bake.use_pass_color = False
    mask = np.zeros((size, size), int); 
    for i, (x, y, w, h) in A.out.items(): mask[int(y - 1.5):int(np.ceil(y + h + 1.5)), int(x - 1.5):int(np.ceil(x + w + 1.5))] = i + 1
    def sel(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    def run(direct, spp, o=main, tgt='IMAGE_TEXTURES'):
        sel(o); sc.cycles.samples = spp // 4 if FAST else spp; im = half if direct is False or FAST else img; sc.render.bake.margin = 2
        for t in TN: t.image = im
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'} if direct else {'INDIRECT'} if direct is False else {'DIRECT', 'INDIRECT'}, target=tgt)
        if tgt == 'IMAGE_TEXTURES': n_ = im.size[0]; a = np.empty(n_ * n_ * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(n_, n_, 4)[..., 0]; return a.copy() if n_ == size else np.repeat(np.repeat(a, 2, 0), 2, 1)
        a = np.empty(len(o.data.vertices) * 4, 'f4'); ca.data.foreach_get('color', a); return a.reshape(-1, 4)[:, 0].copy()
    def smooth(a, s):
        a = np.nan_to_num(a, posinf=0, neginf=0); g = np.zeros_like(a); own = np.zeros(a.shape, bool)
        for i, (x, y, w, h) in A.out.items(): q = np.s_[int(y):int(np.ceil(y + h)), int(x):int(np.ceil(x + w))]; g[q] = gaussian_filter(a[q], s, mode='nearest'); own[q] = True
        k = mask > 0; hole = ~own; ind = edt(hole, return_distances=False, return_indices=True); return np.where(k, g[tuple(ind)], 0)
    def lights(kind):
        for o in [o for o in sc.collection.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
        def L(t, p, e, **k): l = bpy.data.lights.new('l', t); l.energy = e; [setattr(l, a, b_) for a, b_ in k.items()]; o = bpy.data.objects.new('l', l); o.location = (p[0], -p[2], p[1]); sc.collection.objects.link(o); return o
        if kind == 'lamp':
            for x, y, z, e_, k in D['lamps']: L('POINT', (x, y, z), e_, shadow_soft_size=.05)
            return
        for i, w in enumerate(wins):
            n = np.array(w['n'], float); s = np.cross((0, 1, 0), n); c_ = np.array(w['p']) + [0, w['h'] / 2, 0]; tilt = .62 if kind == 'moon' else .2; d = -n + s * D['turn'] * (1 if kind == 'moon' else -.4) + np.array([0, tilt, 0]); d /= np.linalg.norm(d); f = d * 30 + c_; R_ = np.hypot(w['w'], w['h']) / 2 + .1; o = L('SPOT', f, (30000 if kind == 'moon' else 60000), spot_size=2 * np.arctan(R_ / 30), spot_blend=0, shadow_soft_size=.16 if kind == 'moon' else .25); q = mathutils.Vector((-d[0], d[2], -d[1])); o.rotation_euler = q.to_track_quat('-Z', 'Y').to_euler(); w['d'] = np.round(-d, 4).tolist() if kind == 'moon' else w['d']
            if kind == 'dawn': w['e'] = np.round(-d, 4).tolist()
            a = L('AREA', np.array(w['p']) + [0, w['h'] / 2, 0] - n * .02, (3.0 if kind == 'moon' else 34) * w['w'] * w['h'], shape='RECTANGLE', size=w['w'], size_y=w['h']); q = mathutils.Vector((n[0], -n[2], n[1])); a.rotation_euler = q.to_track_quat('-Z', 'Y').to_euler()
    lm = []; pb = []; sca = []
    for kind in ('moon', 'lamp', 'dawn'):
        t0 = time.time(); lights(kind); d = run(True, 14); i = run(False, 40); g = smooth(d, .8) + smooth(i, 9); v = run(None, 96, pr, 'VERTEX_COLORS').reshape(-1, 18).mean(1); full = np.zeros(len(c)); full[ci] = v; full = full.reshape(gx, ny, gz); hole = ~inside.reshape(gx, ny, gz); ind = edt(hole, return_distances=False, return_indices=True); full = full[tuple(ind)]
        g = np.nan_to_num(g, posinf=0, neginf=0); full = np.nan_to_num(full, posinf=0, neginf=0); s = np.percentile(g[mask > 0], 99.8); sca.append(float(s)); lm.append((np.clip(g / s, 0, 1) ** .5 * 255).round().astype('u1')); pb.append((np.clip(full / s, 0, 1) ** .5 * 255).round().astype('u1')); print(name, kind, 'scale %.2f mean %.3f  %.0fs' % (s, g[mask > 0].mean(), time.time() - t0), flush=True)
    Image.fromarray(np.concatenate(lm)).save(f'{out}/lm-{name}.webp', quality=86, method=6); a = np.stack(pb, -1); Image.fromarray(np.concatenate([a[:, y] for y in range(ny)], 0)).save(f'{out}/pb-{name}.webp', lossless=True, quality=100)
    return dict(scale=sca, probe=dict(x=float(lo[0]), z=float(lo[1]), nx=gx, ny=ny, nz=gz, st=st, y0=float(ys[0]), y1=float(ys[-1])))
if __name__ == '__main__':
    out, pf = sys.argv[1:3]; import struct
    from PIL import Image
    from rd import read
    props = read(pf)[1]; todo = [a for a in sys.argv[3:] if a in P] or list(P); 
    for n in todo:
        D, A, ch, wins = build(n); im, nv = nav(D, props); Image.fromarray(im).save(f'{out}/nav-{n}.webp', lossless=True, quality=100)
        for x, z, r in D.get('valves', []): D['props'].append(('valve', x, z, r))
        ex = dict(rooms={k: dict(b=r['b'], h=r['h']) for k, r in D['rooms'].items()}, doors=D['doors'], wins=wins, props=D['props'], lamps=D['lamps'], start=D['start'], water=D.get('water', 0), nav=nv)
        try: old = read(f'{out}/{n}.bin')[0]; ex.update(scale=old['scale'], probe=old['probe']); [w.update(d=o['d'], e=o['e']) for w, o in zip(wins, old['wins'])]
        except Exception: pass
        if '--bake' in sys.argv: ex.update(bake(n, D, A, ch, wins, props, out))
        write(f'{out}/{n}.bin', ch, ex)
