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
  rooms=dict(lobby=R(0, 0, 12, 10, 4.4, 'checker', 'green'), lift=R(-2.2, 6.4, 0, 8.4, 2.5, 'plank', 'panel', 2.4), hall=R(12, 3, 26, 5.4, 3.1, 'plank', 'green'), dining=R(12, 5.4, 22, 13, 3.6, 'parquet', 'rose'), office=R(12, -2, 17, 3, 3.1, 'plank', 'green'), lounge=R(17, -3, 23, 3, 3.1, 'plank', 'rose'), store=R(22, 5.4, 26, 10, 3.0, 'concrete', 'plaster', 0)),
  doors=[(0, 7.4, 'z', 'a'), (12, 4.2, 'z', 'a'), (14.5, 5.4, 'x', 'd'), (12, 9, 'z', 'a'), (14.5, 3, 'x', 'd'), (12, .9, 'z', 'd'), (20, 3, 'x', 'd'), (24.4, 5.4, 'x', 'd'), (22, 8.6, 'z', 'd'), (5.5, 10, 'x', 'D'), (6.5, 10, 'x', 'D')],
  windows=[(2.6, 10, 's'), (9.4, 10, 's'), (15, 13, 's'), (19, 13, 's'), (26, 4.2, 'e'), (20, -3, 'n'), (14.5, -2, 'n')], win=(1.3, .75, 2.75), turn=.5,
  lamps=[(-1.1, 2.4, 7.4, 6, 'none'), (8.3, 1.14, 1.2, 14, 'lamp'), (17.2, 1.9, 5.3, 9, 'sconceN'), (24, 3.0, 7.6, 12, 'bulb')],
  props=[('desk', 6, .85, 0), ('keyrack', 6, HT, 0), ('bell', 5.2, 1.3, 0, 1.11), ('phone', 6.9, 1.2, .2, 1.11), ('lamp', 8.3 - .75, 1.15, 0, 1.11), ('balus', 1.35, 3.2, 0), ('clock', 11.72, 6.6, -1.571), ('sheet_sofa', 3.4, 6.6, 1.571), ('sheet_arm', 5.4, 8.4, 2.7), ('sheet_table', 5.3, 6.4, .1), ('sheet_arm', 8.6, 7.6, -2.2), ('plant', 11.4, .5, 0), ('plant', .6, 5.6, 1), ('chandelier', 6, 5.4, 0, 4.4), ('trolley', 9.9, 9.1, .3), ('suitcase', 9.7, 2.9, .5), ('suitcase', 3.0, 4.2, 1.2), ('curtain', 2.6, 9.98, 3.142, .45), ('curtain', 9.4, 9.98, 3.142, .45), ('radiator', .06, 9.1, 1.571), ('exitsign', .1, 7.4, 1.571, 2.5),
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
# ---- the other stories. r = round windows, o = open ones (no glazing bars); set = which props file; sky = no ceiling; moon = the sides the moon stands on
def wallrow(n, xs, z, ry, *y): return [(n, x, z, ry, *y) for x in xs]
P['hold'] = dict(set='ship', win=(.5, 1.45, 1.95), glaze='r', turn=.3, water=.09, start=(2.4, 9.8, 4.9),
  rooms=dict(cargo=R(0, 0, 12, 12, 4.6, 'deck', 'hull', 0, 'hull'), passage=R(12, 4, 30, 6, 2.5, 'deck', 'hull', 0, 'hull'), pump=R(12, -2, 19, 4, 2.8, 'deck', 'hull', 0, 'hull'), crew=R(19, -2, 27, 4, 2.6, 'deck', 'hull', 0, 'hull'), stores=R(27, -2, 33, 4, 2.6, 'deck', 'hull', 0, 'hull'), mess=R(12, 6, 20, 12, 2.7, 'lino', 'hull', 0, 'hull'), engine=R(20, 6, 33, 15, 5, 'deck', 'hull', 0, 'hull'), stair=R(30, 4, 33, 6, 2.5, 'deck', 'hull', 0, 'hull')),
  doors=[(12, 5, 'z', 'd'), (15.5, 4, 'x', 'd'), (23, 4, 'x', 'd'), (29, 4, 'x', 'd'), (16, 6, 'x', 'd'), (26, 6, 'x', 'd'), (20, 10, 'z', 'd'), (19, 1, 'z', 'd'), (27, 1, 'z', 'd'), (30, 5, 'z', 'a'), (31.5, 6, 'x', 'd')],
  windows=[(0, 3, 'w'), (0, 6.4, 'w'), (3, 0, 'n'), (9, 0, 'n'), (6, 12, 's'), (15.5, -2, 'n'), (21.6, -2, 'n'), (24.8, -2, 'n'), (30, -2, 'n'), (14, 12, 's'), (17.8, 12, 's'), (23, 15, 's'), (29.6, 15, 's'), (33, 1, 'e')],
  lamps=[(15.0, 2.0, 5.74, 9, 'bulkS'), (27.6, 2.0, 4.26, 9, 'bulkN'), (6.0, 2.6, .3, 12, 'bulkN'), (26.4, 2.4, 14.7, 14, 'bulkS'), (31.5, 2.1, 5.74, 7, 'bulkS')],
  props=[('crate', 3, .9, .1), ('crate', 4.2, .9, -.1), ('crate', 3.5, .9, .3, .54), ('crate', 8.2, 5.2, .5), ('crate', 9.3, 5.4, -.2), ('crate', 8.7, 5.3, .1, .54), ('crate', 4.72, 6.2, .35), ('crate', 5.55, 6.62, .2), ('crate', 5.0, 6.3, 1.1, .54), ('drum', 1.0, 1.0, 0), ('drum', 1.7, .7, 1), ('drum', 10.8, 11.2, 0), ('drum', 11.3, 10.5, 2), ('drum', 7.2, 9.6, 0), ('coil', 9.6, 2.2, 0), ('coil', 2.6, 6.6, 1), ('locker', 7.0, 11.9, 3.142), ('locker', .1, 8.2, 1.571), ('shelf', 5.6, .14, 0), ('ladder', 11.88, 2.2, -1.571), ('lifebuoy', 11.9, 8.0, -1.571, 1.3), ('bucket', 6.8, 3.4, 0),
    ('locker', 13.1, 3.88, 3.142), ('drum', 18.3, -1.4, 0), ('drum', 18.4, 3.3, 0), ('worktop', 12.7, .6, 1.571), ('shelf', 17.3, 3.86, 3.142), ('bucket', 14.2, 2.6, 0),
    ('bunk', 20.2, -1.88, 0), ('bunk', 25.9, -1.88, 0), ('bunk', 23.2, -1.88, 0), ('locker', 21.2, 3.88, 3.142), ('locker', 25.2, 3.88, 3.142), ('table', 22.6, 1.6, .1), ('fallen', 24.4, 1.3, .9), ('chair', 21.4, 1.4, 1.5), ('suitcase', 20.0, 3.4, .4),
    ('shelf', 32.86, .2, -1.571), ('shelf', 32.86, 2.4, -1.571), ('crate', 28.0, -1.4, 0), ('crate', 28.0, -1.4, .3, .54), ('drum', 30.4, 3.3, 0), ('locker', 32.0, -1.9, 0), ('sheet_table', 29.6, .2, .5),
    ('table', 14.6, 9.6, 0), ('table', 17.6, 9.4, .06), ('chair', 14.2, 8.5, 0), ('chair', 15.0, 10.7, 3.142), ('chair', 17.4, 8.3, .1), ('fallen', 18.6, 10.6, 2), ('stove', 13.4, 6.14, 0), ('basin', 18.6, 6.1, 0), ('locker', 19.4, 11.88, 3.142), ('shelf', 12.14, 11.0, 1.571),
    ('engine', 26.4, 10.4, 0), ('generator', 22.0, 14.8, 3.142), ('drum', 32.3, 14.3, 0), ('drum', 31.6, 14.4, 0), ('locker', 20.12, 7.4, 1.571), ('locker', 32.88, 9.6, -1.571), ('worktop', 28.2, 14.4, 0), ('shelf', 25.4, 14.86, 3.142), ('fusebox', 30.6, 14.9, 3.142), ('bucket', 24.0, 13.0, 0), ('coil', 30.6, 7.4, 0), ('ladder', 32.88, 5.0, -1.571), ('lifebuoy', 20.5, 4.1, 0, 1.3), ('exitsign', 31.5, 4.1, 0, 2.1)] +
    [('bulkhead', 15.0, 5.92, 3.142, 2.0), ('bulkhead', 27.6, 4.08, 0, 2.0), ('bulkhead', 21.6, 5.92, 3.142, 2.0), ('bulkhead', 6.0, .08, 0, 2.6), ('bulkhead', 26.4, 14.92, 3.142, 2.4), ('bulkhead', 31.5, 5.92, 3.142, 2.1)],
  valves=[(14.0, -1.92, 0), (17.4, -1.92, 0), (20.08, 13.2, 1.571), (.08, 4.8, 1.571)])
P['ship'] = dict(set='ship', win=(.9, 1.0, 1.9), glaze='b', turn=.25, start=(1.5, 7.6, 4.71),
  rooms=dict(prom=R(0, 0, 35, 3, 2.9, 'plank', 'hull', 0, 'hull'), stair=R(0, 3, 3, 9, 2.5, 'deck', 'hull', 0, 'hull'), corridor=R(3, 7, 27, 9, 2.5, 'carpet', 'panelt', 1.0, 'panelt'), c1=R(3, 3, 9, 7, 2.5, 'plank', 'panel', 2.4, 'panelt'), c2=R(9, 3, 15, 7, 2.5, 'plank', 'panel', 2.4, 'panelt'), salon=R(15, 3, 27, 7, 2.8, 'parquet', 'red', 1.0), captain=R(3, 9, 10, 14, 2.6, 'plank', 'green', 1.0), radio=R(10, 9, 15, 14, 2.5, 'lino', 'hull', 0, 'hull'), dining=R(15, 9, 27, 16, 2.9, 'parquet', 'blue', 1.0), bridge=R(27, 3, 35, 12, 3.0, 'plank', 'hull', 0, 'hull')),
  doors=[(3, 8, 'z', 'a'), (1.5, 3, 'x', 'd'), (6, 7, 'x', 'd'), (12, 7, 'x', 'd'), (21, 7, 'x', 'd'), (6.5, 9, 'x', 'd'), (12.5, 9, 'x', 'd'), (21, 9, 'x', 'd'), (27, 8, 'z', 'd'), (31, 3, 'x', 'd'), (18, 3, 'x', 'd')],
  windows=[(x, 0, 'n') for x in (3.5, 8, 12.5, 17, 21.5, 26, 30.5)] + [(5, 14, 's'), (8.4, 14, 's'), (12.5, 14, 's'), (17.6, 16, 's'), (21, 16, 's'), (24.4, 16, 's'), (35, 5, 'e'), (35, 7.5, 'e'), (35, 10, 'e'), (29, 12, 's'), (32.6, 12, 's')],
  wins={**{(x, 0): (3.0, .95, 2.6) for x in (3.5, 8, 12.5, 17, 21.5, 26, 30.5)}, (35, 5): (1.9, 1.15, 2.3), (35, 7.5): (1.9, 1.15, 2.3), (35, 10): (1.9, 1.15, 2.3)}, open=[(x, 0) for x in (3.5, 8, 12.5, 17, 21.5, 26, 30.5)],
  lamps=[(9.0, 2.0, 8.74, 8, 'bulkS'), (19.4, 2.0, 7.26, 8, 'bulkN'), (10.6, 2.0, 2.74, 9, 'bulkS'), (25.6, 2.0, 2.74, 9, 'bulkS'), (21, 2.2, 12.6, 11, 'none'), (4.4, .98, 13.2, 6, 'none')],
  props=[('lifeboat', 5.2, -1.1, 0, .1), ('winch', 9.8, 2.86, 3.142), ('coil', 7.4, 2.4, 0), ('locker', 13.4, 2.86, 3.142), ('locker', 23.4, 2.86, 3.142), ('lifebuoy', 15.4, 2.9, 3.142, 1.3), ('lifebuoy', 28.4, 2.9, 3.142, 1.3), ('coil', 33.6, 2.2, 0), ('drum', 34.4, .6, 0), ('ladder', 34.88, 2.2, -1.571), ('ladder', .12, 6.4, 1.571), ('lifebuoy', 2.9, 5.6, -1.571, 1.3), ('crate', .8, 8.4, .1),
    ('bunk', 4.2, 3.12, 0), ('bunk', 7.6, 3.12, 0), ('locker', 3.12, 6.3, 1.571), ('dresser', 8.86, 5.2, -1.571), ('suitcase', 5.6, 4.6, .6), ('bunk', 10.2, 3.12, 0), ('bunk', 13.6, 3.12, 0), ('locker', 14.88, 6.3, -1.571), ('dresser', 9.14, 5.2, 1.571), ('fallen', 12.4, 5.0, 1.2),
    ('sheet_sofa', 16.4, 6.4, 3.142), ('sheet_arm', 19.2, 6.2, 2.6), ('piano', 24.4, 3.12, 0), ('stool', 24.4, 4.1, 0), ('gramophone', 26.6, 4.6, -1.571, .56), ('nightstand', 26.88, 4.6, -1.571), ('sheet_figure', 22.8, 5.2, -.6), ('plant', 15.5, 3.5, 0), ('chandelier', 21, 5, 0, 2.8), ('locker', 25.4, 6.86, 3.142),
    ('bunk', 4.2, 9.12, 0), ('table', 6.6, 12.8, 0), ('chair', 6.6, 13.6, 3.142), ('lamp', 7.1, 12.8, 0, .78), ('wardrobe', 9.88, 11.4, -1.571), ('shelf', 3.12, 12.0, 1.571), ('helm', 3.8, 13.4, .7), ('nightstand', 8.4, 9.12, 0),
    ('table', 12.5, 13.4, 0), ('gramophone', 12.1, 13.5, 3.142, .78), ('phone', 13.0, 13.4, 3.0, .78), ('chair', 12.5, 12.3, 0), ('shelf', 14.86, 11.6, -1.571), ('locker', 10.12, 12.6, 1.571), ('fusebox', 14.9, 13.2, -1.571),
    ('dtable', 18, 11.6, 0), ('dtable', 18, 14.0, 0), ('dtable', 23.6, 11.6, .05), ('dtable', 23.6, 14.0, 0), ('candelabra', 18, 11.6, 0, .77), ('candelabra', 23.6, 14, 0, .77), ('chandelier', 21, 12.6, 0, 2.9), ('sheet_figure', 20.8, 14.8, 2.8), ('sheet_figure', 26.2, 10.2, -1.2), ('locker', 15.12, 15.2, 1.571), ('plant', 26.4, 15.4, 0), ('fallen', 20.6, 11.2, .4),
    ('helm', 33.0, 7.5, 1.571), ('console', 34.3, 7.5, -1.571), ('telegraph', 33.2, 5.6, -1.571), ('telegraph', 33.2, 9.4, -1.571), ('table', 28.6, 10.6, 1.571), ('logbook', 28.6, 10.6, 1.571, .78), ('chair', 29.7, 10.4, -1.571), ('locker', 27.12, 5.0, 1.571), ('shelf', 30.8, 11.86, 3.142), ('clock', 27.14, 6.4, 1.571), ('fusebox', 33.0, 3.1, 0)] +
    [('chair', x + dx, z + s * 1.0, 0 if s < 0 else 3.142) for x, z in ((18, 11.6), (18, 14.0), (23.6, 14)) for s in (-1,) for dx in (-.55, .5)] + [('sconce', x, 7.08 if i % 2 else 8.92, 0 if i % 2 else 3.142, 1.7) for i, x in enumerate((9.0, 15.0, 19.0, 24.4))] + [('bulkhead', 10.6, 2.92, 3.142, 2.0), ('bulkhead', 25.6, 2.92, 3.142, 2.0), ('bulkhead', 2.92, 7.2, -1.571, 1.9)] + [('pic2', 16.8, 7.08 - .16, 3.142, 1.3), ('pic4', 3.08, 10.9, 1.571, 1.3), ('pic5', 17.8, 9.08, 0, 1.35), ('pic6', 24.2, 9.08, 0, 1.35)])
P['ward'] = dict(set='ward', win=(1.3, 1.0, 2.7), turn=.5, start=(2.1, 2.7, 3.6), pipes=('morgue',),
  rooms=dict(ward=R(0, 0, 14, 8, 3.4, 'lino', 'mint', 1.3), corridor=R(0, 8, 30, 10.4, 3.0, 'lino', 'mint', 1.3), nurse=R(14, 3, 19, 8, 3.0, 'lino', 'mint', 1.3), theatre=R(19, 1, 27, 8, 3.4, 'tilef', 'tile', 1.8), records=R(0, 10.4, 7, 16, 3.0, 'plank', 'plaster', 0), xray=R(7, 10.4, 13, 16, 3.0, 'lino', 'mint', 1.3), children=R(13, 10.4, 21, 17, 3.0, 'lino', 'rose', 1.0), morgue=R(21, 10.4, 29, 17, 3.0, 'tilef', 'tile', 2.4), reception=R(30, 6, 37, 13, 3.4, 'lino', 'mint', 1.3)),
  doors=[(4, 8, 'x', 'd'), (11, 8, 'x', 'd'), (16.5, 8, 'x', 'd'), (23, 8, 'x', 'd'), (3.5, 10.4, 'x', 'd'), (10, 10.4, 'x', 'd'), (17, 10.4, 'x', 'd'), (25, 10.4, 'x', 'd'), (14, 5.5, 'z', 'd'), (7, 13, 'z', 'd'), (13, 14, 'z', 'd'), (21, 14, 'z', 'd'), (19, 5.5, 'z', 'd'), (30, 9.2, 'z', 'a'), (37, 9.5, 'z', 'D')],
  windows=[(2.4, 0, 'n'), (5.6, 0, 'n'), (8.6, 0, 'n'), (11.8, 0, 'n'), (0, 4, 'w'), (16.5, 3, 'n'), (21, 1, 'n'), (25, 1, 'n'), (0, 9.2, 'w'), (3.5, 16, 's'), (15, 17, 's'), (19, 17, 's'), (32.2, 13, 's'), (35, 13, 's'), (33.5, 6, 'n'), (37, 7.4, 'e'), (37, 11.6, 'e')],
  lamps=[(8, 2.86, 9.2, 11, 'tube'), (20, 2.86, 9.2, 11, 'tube'), (7, 3.22, 4, 11, 'tube'), (24.3, 2.2, 4.4, 12, 'none'), (10, 1.6, 15.5, 5, 'none'), (33.5, 3.22, 9.5, 11, 'tube')],
  props=[('hbed', x, .12, 0) for x in (1.0, 4.0, 7.1, 10.2, 13.0)] + [('hbed', x, 7.88, 3.142) for x in (1.8, 6.4, 8.8)] + [('nightstand', x, .12, 0) for x in (1.95, 6.1, 9.2)] + [('drip', 4.75, .5, 0), ('drip', 7.9, .6, 1), ('drip', 2.6, 7.2, 0), ('screen', 5.6, 2.6, 1.4), ('screen', 9.0, 5.2, 1.7), ('wheelchair', 11.6, 4.2, 2.2), ('sheet_figure', 10.2, 5.6, -2.6), ('basin', 13.9, 2.6, -1.571), ('bucket', 12.6, 7.3, 0), ('chair', .5, 6.4, 1.571), ('tube', 7, 4, 1.571, 3.4), ('tube', 8, 9.2, 0, 3.0), ('tube', 20, 9.2, 0, 3.0), ('tube', 13.6, 9.2, 0, 3.0), ('tube', 33.5, 9.5, 1.571, 3.4),
    ('gurney', 13.6, 8.62, 1.571), ('wheelchair', 1.0, 9.0, 1.2), ('gurney', 27.8, 9.82, 1.571), ('chair', 6.2, 8.16, 0), ('chair', 6.8, 8.16, 0), ('chair', 7.4, 8.16, 0), ('chair', 20.6, 10.3, 3.142), ('chair', 21.2, 10.3, 3.142), ('radiator', 14.6, 10.34, 3.142), ('exitsign', 29.9, 9.2, -1.571, 2.45),
    ('desk2', 16.5, 5.0, 0), ('chair', 16.4, 4.4, 0), ('cabinet', 18.86, 3.9, -1.571), ('cabinet', 14.14, 3.9, 1.571), ('phone', 15.9, 5.25, 3.0, 1.0), ('shelf', 18.86, 6.9, -1.571),
    ('optable', 23.2, 4.2, 0), ('oplamp', 22.95, 4.2, 0, 3.4), ('cabinet', 19.9, 1.16, 0), ('cabinet', 22.9, 1.16, 0), ('drip', 24.2, 3.4, 0), ('table', 25.9, 4.6, 1.571), ('basin', 26.9, 6.6, -1.571), ('sheet_figure', 20.4, 6.8, 2.0), ('bucket', 22.2, 5.0, 0),
    ('filing', .14, 12.2, 1.571), ('filing', .14, 14.2, 1.571), ('filing', 3.0, 13.2, 1.571), ('filing', 2.96, 13.2, -1.571), ('table', 5.6, 15.3, 0), ('chair', 5.4, 14.4, 0), ('crate', 6.3, 11.2, .2), ('shelf', 5.2, 10.52, 0),
    ('xraymachine', 8.6, 15.8, 3.142), ('lightbox', 10.4, 15.9, 3.142, 1.3), ('optable', 9.4, 13.4, 1.571), ('screen', 11.8, 12.6, .3), ('table', 11.8, 15.4, 0), ('chair', 11.6, 14.4, 0),
    ('crib', 14.0, 10.6, 0), ('crib', 15.3, 10.6, 0), ('crib', 19.0, 10.6, 0), ('crib', 20.2, 10.6, 0), ('crib', 15.0, 16.86, 3.142), ('crib', 17.2, 16.86, 3.142), ('crib', 19.4, 16.86, 3.142), ('rockhorse', 17.4, 13.4, .7), ('table', 14.2, 15.4, 1.571), ('sheet_figure', 20.2, 14.9, -2.2), ('stool', 16.0, 14.4, 0), ('curtain', 15, 16.98, 3.142, .5), ('curtain', 19, 16.98, 3.142, .5),
    ('drawers', 25, 16.86, 3.142), ('gurney', 22.4, 12.2, .2), ('gurney', 27.4, 13.2, 1.3), ('basin', 28.9, 11.6, -1.571), ('table', 22.0, 16.2, 1.571), ('bucket', 26.6, 11.2, 0), ('cabinet', 21.14, 12.4 - .6, 1.571),
    ('desk2', 33.6, 10.9, 3.142), ('chair', 33.4, 11.6, 3.142), ('chair', 31.0, 6.16, 0), ('chair', 31.6, 6.16, 0), ('chair', 32.2, 6.16, 0), ('plant', 36.5, 6.6, 0), ('wheelchair', 35.6, 11.9, -2.0), ('plant', 30.5, 12.5, 0), ('clock', 30.14, 11.0, 1.571), ('exitsign', 36.92, 9.5, -1.571, 2.5)] + [('pic1', 25.6, 10.32, 3.142, 1.4), ('pic3', 30.08, 7.2, 1.571, 1.4), ('pic7', 1.8, 10.32, 3.142, 1.4)])
P['train'] = dict(set='train', win=(1.15, .95, 1.75), glaze='b', turn=.4, moon='s', start=(1.0, 2.5, 4.71), ribs=1,
  rooms=dict(sleeper=R(0, 0, 18, 3.2, 2.5, 'rubber', 'panelt', 0, 'panelt'), vest1=R(18, .6, 20, 2.9, 2.4, 'deck', 'hull', 0, 'hull'), chairs=R(20, 0, 38, 3.2, 2.5, 'rubber', 'panelt', 0, 'panelt'), vest2=R(38, .6, 40, 2.9, 2.4, 'deck', 'hull', 0, 'hull'), pantry=R(40, 0, 52, 3.2, 2.5, 'tilef', 'panelt', 0, 'panelt'), vest3=R(52, .6, 54, 2.9, 2.4, 'deck', 'hull', 0, 'hull'), luggage=R(54, 0, 66, 3.2, 2.5, 'plank', 'hull', 0, 'hull'), vest4=R(66, .6, 68, 2.9, 2.4, 'deck', 'hull', 0, 'hull'), first=R(68, 1.95, 84, 3.2, 2.5, 'carpet', 'panel', 2.4, 'panelt'), f1=R(68, 0, 72, 1.95, 2.5, 'carpet', 'red', 1.0, 'panelt'), f2=R(72, 0, 76, 1.95, 2.5, 'carpet', 'red', 1.0, 'panelt'), f3=R(76, 0, 80, 1.95, 2.5, 'carpet', 'red', 1.0, 'panelt'), f4=R(80, 0, 84, 1.95, 2.5, 'carpet', 'red', 1.0, 'panelt'), vest5=R(84, .6, 86, 3.2, 2.4, 'deck', 'hull', 0, 'hull'), cab=R(86, 0, 91, 3.2, 2.5, 'deck', 'hull', 0, 'hull')),
  doors=[(x, 2.4, 'z', 'd') for x in (18, 20, 38, 40, 52, 54, 66)] + [(68, 2.4 + .1, 'z', 'd'), (84, 2.5, 'z', 'd'), (86, 2.4, 'z', 'd'), (70, 1.95, 'x', 'd'), (74, 1.95, 'x', 'd'), (78, 1.95, 'x', 'd'), (82, 1.95, 'x', 'd')],
  windows=[(x, 3.2, 's') for x in (1.6, 4.2, 6.8, 9.4, 12, 14.6, 16.9, 21.5, 24, 26.5, 29, 31.5, 34, 36.5, 42, 45, 48, 50.6, 57, 62, 70, 73, 76, 79, 82, 88.5)] + [(x, 0, 'n') for x in (2.0, 6.1, 10.2, 14.3, 21.5, 24, 26.5, 29, 31.5, 34, 36.5, 43, 48, 57, 63, 70, 74, 78, 82, 88.5)] + [(91, 1.6, 'e')], wins={(91, 1.6): (2.2, 1.1, 2.0)},
  lamps=[(5, 2.38, 2.6, 8, 'tube'), (14, 2.38, 2.6, 8, 'tube'), (24, 2.38, 1.6, 9, 'tube'), (34, 2.38, 1.6, 9, 'tube'), (46, 2.38, 2.2, 9, 'tube'), (60, 2.38, 1.6, 8, 'tube'), (72, 2.2, 2.7, 6, 'tube'), (80, 2.2, 2.7, 6, 'tube'), (88, 1.3, .8, 4, 'none')],
  props=[('berths', 1.1, .09, 0), ('berths', 5.2, .09, 0), ('berths', 7.25, .09, 0), ('berths', 11.35, .09, 0), ('berths', 13.4, .09, 0), ('freeberth', 2.7, 1.28, 0), ('freeberth', 3.65, 1.28, 0), ('freeberth', 8.85, 1.28, 0), ('freeberth', 9.8, 1.28, 0), ('freeberth', 15.0, 1.28, 0), ('basin', 17.3, .1, 0), ('suitcase', 16.4, .5, .3)] +
    [('sleeperlie', x + s * .65, 1.07, 0, y + .115) for x, s, y in ((1.1, 1, .42), (1.1, -1, 1.1), (5.2, -1, .42), (5.2, 1, 1.1), (7.25, 1, .42), (7.25, -1, 1.1), (11.35, -1, .42), (11.35, 1, .42), (13.4, 1, 1.1), (13.4, -1, .42))] +
    [('seat2', x, z, 1.571) for x in (21.6, 23.4, 25.2, 27.0, 30.6, 32.4, 34.2, 36.0) for z in (.55, 2.65)] + [('rack', x, z, r, 1.85) for x in (22.5, 25, 31.5, 34.5) for z, r in ((.08, 0), (3.12, 3.142))] +
    [('sleeper%d' % (i % 3), x + .0, z, 1.571) for i, (x, z) in enumerate(((21.6, .32), (21.6, 2.88), (23.4, .78), (25.2, 2.42), (25.2, .32), (27.0, 2.88), (30.6, .32), (32.4, 2.42), (32.4, .78), (34.2, 2.88), (36.0, .32), (36.0, 2.42)))] +
    [('freeberth', 28.75, .1, 0), ('counter', 43.6, .1, 0), ('urn', 43.0, .45, 0, .94), ('counter', 47.4, .1, 0), ('shelf', 50.4, .14, 0), ('shelf', 41.2, .14, 0), ('stove', 45.5, .1, 0), ('crate', 49.4, .6, .2), ('bucket', 51.2, 1.0, 0), ('coat', 51.92, 1.2, -1.571), ('freeberth', 51.0, .1, 0),
     ('trunkpile', 55.6, .1, 0), ('trunkpile', 60.2, .1, 0), ('trunkpile', 64.6, .1, 0), ('sacks', 58.2, .1, 0), ('sacks', 62.4, .1, 0), ('crate', 57.0, 2.75, .1), ('crate', 61.6, 2.7, .3), ('crate', 61.6, 2.7, -.2, .54), ('locker0', 64.6, 3.1, 3.142), ('suitcase', 59.4, 2.6, .5),
     ('freeberth', 71.4, .1, 0), ('freeberth', 79.4, .1, 0), ('cab', 90.5, 1.6, -1.571), ('brake', 88.0, 2.75, 0), ('stool', 89.4, .8, 0), ('fusebox', 86.1, .7, 1.571), ('coat', 85.92, 1.2, -1.571)] +
    [p for x0 in (68, 72, 76, 80) for p in (('seat2', x0 + .14, .95, 1.571), ('nightstand', x0 + 2, .1, 0))] + [('seat2', 75.86, .95, -1.571), ('seat2', 83.86, .95, -1.571), ('sleeper1', 75.86, .7, -1.571), ('sleeper0', 68.14, .7, 1.571), ('curtain', 70, .02, 0, -.55), ('curtain', 74, .02, 0, -.55), ('curtain', 78, .02, 0, -.55), ('curtain', 82, .02, 0, -.55), ('exitsign', 83.92, 2.5, -1.571, 2.18)] + [('tube', x, z, 0, h) for x, z, h in ((5, 2.6, 2.5), (14, 2.6, 2.5), (24, 1.6, 2.5), (34, 1.6, 2.5), (46, 2.2, 2.5), (60, 1.6, 2.5))])
P['train']['props'] = [p for p in P['train']['props'] if p[0] != 'locker0']
P['mine'] = dict(set='mine', win=(.6, 1.2, 2.0), turn=.3, start=(1.6, 9.0, 4.71), shrink=.12,
  rooms=dict(landing=R(0, 6, 6, 12, 3.2, 'dirt', 'rock', 0, 'rock'), main=R(6, 8, 34, 10.6, 2.7, 'dirt', 'rock', 0, 'rock'), heada=R(12, 0, 14.4, 8, 2.5, 'dirt', 'rock', 0, 'rock'), north=R(8, -3, 34, 0, 2.7, 'dirt', 'rock', 0, 'rock'), crib=R(17, 2.4, 24, 8, 2.8, 'dirt', 'plaster', 0, 'rock'), pump=R(16, 10.6, 23, 16, 3, 'concrete', 'rock', 0, 'rock'), powder=R(28, 10.6, 33, 15, 2.6, 'dirt', 'plaster', 0, 'rock'), far=R(34, 5, 41, 13, 3.6, 'dirt', 'rock', 0, 'rock'), ret=R(26, 0, 28.4, 8, 2.5, 'dirt', 'rock', 0, 'rock'), chapel=R(34, -3, 41, 2, 2.8, 'dirt', 'rock', 0, 'rock')),
  doors=[(6, 9.3, 'z', 'a'), (13.2, 8, 'x', 'a'), (13.2, 0, 'x', 'a'), (27.2, 8, 'x', 'a'), (27.2, 0, 'x', 'a'), (20.5, 8, 'x', 'd'), (19.5, 10.6, 'x', 'd'), (30.5, 10.6, 'x', 'd'), (34, 9.3, 'z', 'a'), (34, -1.5, 'z', 'a')],
  windows=[], lamps=[(3, 2.3, 9, 9, 'lantern'), (10.0, 1.9, 9.2, 8, 'lantern'), (24.6, 1.9, 9.2, 8, 'lantern'), (19.6, 2.0, 15.6, 9, 'bulk'), (37.5, 2.6, 9, 12, 'lantern'), (20.5, 2.0, 2.8, 8, 'bulk'), (18, 1.9, -1.5, 7, 'lantern')],
  props=[('rubble', 1.1, 6.3, 0), ('rubble', .5, 11.4, 1.571), ('rubble', 2.6, 11.8, 3.142), ('cart', 4.6, 7.1, 1.4), ('tools', 5.2, 11.8, 3.142), ('lantern', 3, 9, 0, 3.2), ('lantern', 10, 9.2, 0, 2.7), ('lantern', 24.6, 9.2, 0, 2.7), ('lantern', 37.5, 9, 0, 3.6), ('lantern', 18, -1.5, 0, 2.7), ('bellpull', 5.9, 7.2, -1.571), ('drum', 5.4, 10.9, 0)] +
    [('timber', x, 9.3, 1.571) for x in (8, 11.4, 16, 23.2, 29.4, 32.6)] + [('timber', 13.2, z, 0) for z in (2, 5.6)] + [('timber', 27.2, z, 0) for z in (2, 5.6)] + [('timber', x, -1.5, 1.571) for x in (10, 16, 21.5, 24.6, 31.4)] + [('rails', x, 9.7, 1.571) for x in np.arange(1.2, 40, 2.0)] + [('rails', x, -2.1, 1.571) for x in np.arange(9.2, 33.5, 2.0)] +
    [('cart', 21.6, 9.72, 1.571), ('cart', 16.4, -2.1, 1.571), ('rubble', 8.6, -2.7, .8), ('crate', 31.2, 8.6, .2), ('drum', 24.0, 8.5, 0), ('tools', 30, -2.9, 0),
     ('table', 20.6, 5.2, 0), ('chair', 20.2, 4.2, 0), ('chair', 21.2, 6.2, 3.142), ('fallen', 22.6, 4.6, 1), ('helmets', 17.12, 5.2, 1.571), ('hooks', 21.4, 3.2, 0, 2.6), ('shelf', 23.86, 6.4, -1.571), ('bulkhead', 20.5, 2.5, 0, 2.0), ('bucket', 17.6, 7.4, 0), ('clock', 23.86, 4.0, -1.571),
     ('generator', 18.2, 15.8, 3.142), ('valve', 22.92, 13.6, -1.571), ('drum', 16.7, 11.4, 0), ('drum', 16.6, 12.2, 1), ('worktop', 21.8, 15.4, 0), ('bulkhead', 19.6, 15.9, 3.142, 2.0), ('fusebox', 16.12, 13.6, 1.571),
     ('crate', 28.8, 14.2, .1), ('crate', 29.8, 14.3, 0), ('crate', 29.2, 14.2, .3, .54), ('crate', 32.4, 11.6, .2), ('crate', 32.3, 12.6, -.1), ('drum', 32.4, 14.3, 0), ('shelf', 28.14, 12.4, 1.571),
     ('cage', 39.2, 9.0, -1.571), ('winch', 36.0, 12.8, 3.142), ('drum', 40.3, 12.3, 0), ('tools', 38.0, 5.2, 0), ('rubble', 40.4, 5.6, -.7), ('cart', 35.8, 6.6, .3),
     ('shrine', 40.8, -.5, -1.571), ('stool', 38.6, .4, 0), ('stool', 38.4, -1.4, 0), ('crate', 35.0, 1.4, .3), ('helmets', 37.6, 1.92, 3.142)])
P['haveli'] = dict(set='haveli', win=(1.0, .75, 2.35), turn=.45, start=(14, 26.4, 0), shut=1,
  rooms=dict(court=R(8, 8, 20, 20, 5.6, 'marble', 'stone', 0, 'sky'), n=R(5, 5, 23, 8, 3.4, 'marble', 'fresco', 0), s=R(5, 20, 23, 23, 3.4, 'marble', 'fresco', 0), w=R(5, 8, 8, 20, 3.4, 'marble', 'fresco', 0), e=R(20, 8, 23, 20, 3.4, 'marble', 'fresco', 0), gate=R(11, 23, 17, 28, 4.0, 'marble', 'stone', 0), bride=R(23, 5, 30, 12, 3.4, 'carpet', 'fresco', 0), mirror=R(23, 12, 30, 20, 3.8, 'marble', 'fresco', 0), kitchen=R(-2, 14, 5, 22, 3.2, 'concrete', 'plaster', 0), music=R(-2, 5, 5, 13, 3.4, 'carpet', 'fresco', 0), shrine=R(10, 0, 18, 5, 3.4, 'marble', 'stone', 0), store=R(23, 20, 30, 25, 3.0, 'concrete', 'plaster', 0)),
  doors=[(x, z, 'x', 'a2') for z in (8, 20) for x in (9.5, 12.5, 15.5, 18.5)] + [(x, z, 'z', 'a2') for x in (8, 20) for z in (9.5, 12.5, 15.5, 18.5)] + [(6.5, 8, 'x', 'a'), (21.5, 8, 'x', 'a'), (6.5, 20, 'x', 'a'), (21.5, 20, 'x', 'a'), (14, 23, 'x', 'a2'), (13.5, 28, 'x', 'D'), (14.5, 28, 'x', 'D'), (23, 6.6, 'z', 'd'), (23, 15.5, 'z', 'd'), (26.5, 12, 'x', 'd'), (5, 17.5, 'z', 'd'), (5, 9, 'z', 'd'), (14, 5, 'x', 'a'), (26.5, 20, 'x', 'd')],
  windows=[(8, 5, 'n'), (19.8, 5, 'n'), (8, 23, 's'), (20, 23, 's'), (30, 7, 'e'), (30, 10, 'e'), (26.5, 5, 'n'), (30, 14, 'e'), (30, 17.6, 'e'), (-2, 16.4, 'w'), (-2, 19.6, 'w'), (-2, 7.4, 'w'), (-2, 10.6, 'w'), (1.6, 5, 'n'), (12, 0, 'n'), (16, 0, 'n'), (30, 22.5, 'e')],
  lamps=[(14, 2.2, 6.5, 8, 'hang'), (14, 2.2, 21.5, 8, 'hang'), (6.5, 2.2, 14, 8, 'hang'), (21.5, 2.2, 14, 8, 'hang'), (14, 2.8, 25.4, 9, 'hang'), (14, 1.1, 1.0, 6, 'none'), (26.6, 2.4, 16, 9, 'hang'), (28.8, 1.0, 6.0, 5, 'none')],
  props=[('tulsi', 14, 14, 0), ('swing', 17.3, 10.6, .5), ('charpai', 9.2, 16.6, 0), ('matka', 19.2, 19.2, 3.8), ('matka', 8.8, 8.9, .6), ('rug', 11.2, 11.6, .4), ('plant', 19.4, 8.7, 0), ('plant', 8.7, 19.3, 0), ('tripod', 11.0, 17.6, -2.5)] +
    [('garland', x, z, r, 2.35) for x, z, r in ((9.5, 8.1, 0), (12.5, 8.1, 0), (15.5, 8.1, 0), (18.5, 8.1, 0), (12.5, 19.9, 3.142), (15.5, 19.9, 3.142), (14, 22.9, 3.142))] + [('hanglamp', x, z, 0, 3.4) for x, z in ((14, 6.5), (14, 21.5), (6.5, 14), (21.5, 14))] + [('hanglamp', 14, 25.4, 0, 4.0), ('hanglamp', 26.6, 16, 0, 3.8)] +
    [('pillar', 5.4, 5.4, 0), ('pillar', 22.6, 5.4, 0), ('pillar', 5.4, 22.6, 0), ('pillar', 22.6, 22.6, 0), ('pillar', 11.5, 27.4, 0), ('pillar', 16.5, 27.4, 0),
     ('bridebed', 29.86, 8.6, -1.571), ('dresser', 24.6, 5.14, 0), ('chest', 23.2, 10.6, 1.571), ('candelabra', 24.6, 5.4, 0, .8), ('stool', 24.6, 6.2, 0), ('rug', 26.2, 8.4, 1.571), ('curtain', 26.5, 5.02, 0, .35), ('suitcase', 25.6, 11.4, .4), ('wardrobe', 28.6, 11.86, 3.142),
     ('bigmirror', 29.86, 15.8, -1.571), ('bigmirror', 28.6, 19.86, 3.142), ('bigmirror', 24.6, 19.86, 3.142), ('bigmirror', 25.0, 12.14, 0), ('bigmirror', 28.6, 12.14, 0), ('bigmirror', 23.14, 18.0, 1.571), ('sheet_figure', 27.8, 17.8, -2.2), ('nightstand', 29.8, 14.9, -1.571), ('rug', 26.4, 15.8, 0),
     ('stove', .6, 14.14, 0), ('stove', 2.9, 14.14, 0), ('worktop', 1.2, 18.4, 0), ('shelf', -1.86, 18, 1.571), ('matka', 3.4, 21.4, 3.142), ('matka', -1.2, 21.3, 2.6), ('crate', 4.3, 15.0, .2), ('bucket', 2.4, 17, 0), ('shelf', 1.0, 21.86, 3.142),
     ('dhol', 1.4, 7.6, .4), ('dhol', 2.6, 9.4, -1.0), ('rug', 1.8, 8.6, .1), ('rug', 1.2, 11.2, .1), ('sheet_sofa', 1.4, 12.4, 3.142), ('candelabra', -1.4, 9, 0, .56), ('nightstand', -1.86, 9.0, 1.571), ('fallen', 3.6, 6.2, .8), ('sheet_figure', 3.9, 11.6, -2.4), ('chandelier', 1.6, 9, 0, 3.4),
     ('chest', 14, .14, 0), ('diya', 13.6, .5, 0, .64), ('diya', 14.4, .5, 0, .64), ('candelabra', 14, .4, 0, .64), ('matka', 17.2, .6, 0), ('rug', 14, 2.2, 0), ('plant', 10.6, .6, 0), ('pillar', 11, 4.4, 0), ('pillar', 17, 4.4, 0),
     ('chest', 29.8, 21.4, -1.571), ('trolley', 25.2, 24.2, .3), ('crate', 23.6, 21.0, .1), ('crate', 23.6, 21.0, .4, .54), ('shelf', 27.6, 24.86, 3.142), ('sheet_table', 27.4, 22.4, .4), ('suitcase', 28.8, 24.2, 1), ('charpai', 5.7, 10.2, 0), ('sheet_figure', 18.7, 13.9, -1.9), ('chest', 5.14, 14.6, 1.571), ('sheet_sofa', 20.4, 5.7, 0)] + [('pic0', 10.6, 5.08, 0, 1.4), ('pic1', 17.6, 5.08, 0, 1.4), ('pic2', 10.4, 22.92, 3.142, 1.4), ('pic3', 17.6, 22.92, 3.142, 1.4), ('pic4', 5.08, 12.0, 1.571, 1.4), ('pic5', 22.92, 11.4, -1.571, 1.4), ('pic6', 4.92, 7.0, -1.571, 1.4), ('pic7', 23.08, 8.6, 1.571, 1.4)])
TEX = dict(hull=2.4, deck=1.6, lino=2.0, mint=2.4, dado=2.4, panelt=1.2, rubber=2.0, rock=3.2, dirt=2.6, stone=3.4, fresco=3.4, marble=3.0, checker=2.4, plank=1.6, parquet=1.8, concrete=3.0, carpet=1.6, tilef=1.2, green=2.3, rose=2.3, red=2.3, blue=2.3, plaster=2.6, brick=2.6, tile=1.2, panel=1.2, wood=1.2)
DW, DH = 1.0, 2.14
# how the openings are framed, by wall: material, colour, thickness
FRAME = dict(hull=('metal', '#52625a'), panelt=('metal', '#8d9296'), brick=('metal', '#4a544c'), tile=('metal', '#4a544c'), mint=('enamel', '#8f9a88'), rock=('wood', '#a08a70'), stone=('cloth', '#b08a68'), fresco=('cloth', '#b08a68'))
def bump(p):
    """smooth 3D noise 0..1 that depends on the place only, so that neighbouring faces of rock meet"""
    x, y, z = p.T; v = np.sin(x * 1.9 + np.sin(z * 1.3) * 1.4) * np.sin(y * 2.3 + x * .7 + 1) + np.sin(z * 2.1 + np.sin(y * 1.7) * 1.2 + 2) * np.sin(x * 1.1 - y * 1.9) + .55 * np.sin(x * 4.7 + y * 3.1) * np.sin(z * 4.3 - y * 3.7 + 1) + .3 * np.sin(x * 9.1 + z * 2) * np.sin(z * 8.3 + y * 7.7); return np.clip(.5 + v * .30, 0, 1)
def rockwork(V, b, h, doors):
    """push the skin of a tunnel inwards; nothing moves around the openings or on the floor"""
    x0, z0, x1, z1 = b; w = lambda t: np.clip(1 - np.maximum(t, 0) / .5, 0, 1); d = np.stack([w(V[:, 0] - x0) - w(x1 - V[:, 0]), -w(h - V[:, 1]) * .9, w(V[:, 2] - z0) - w(z1 - V[:, 2])], 1); a = .06 + .34 * bump(V)
    for x, z, *_ in doors: q = np.clip((np.hypot(V[:, 0] - x, V[:, 2] - z) - .85) / .8, 0, 1); a = a * q
    return V + d * a[:, None]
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
        if tex == 'rock':
            nu, nv = max(1, int(np.ceil(w / .3))), max(1, int(np.ceil(h / .3))); a, b = (q.ravel() for q in np.meshgrid(np.linspace(0, w, nu + 1), np.linspace(0, h, nv + 1))); P0 = o + np.outer(a, u) + np.outer(b, v); q = D['rooms'][room]; bb = q['b']; bb = (bb[0] + HT, bb[1] + HT, bb[2] - HT, bb[3] - HT); f = lambda p: rockwork(p, bb, q['h'], D['doors']); V = f(P0); e = 1e-3; N = np.cross(f(P0 + u * e) - V, f(P0 + v * e) - V); N /= np.linalg.norm(N, axis=1, keepdims=True); k0 = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)[None]).ravel(); F = np.concatenate([np.stack([k0, k0 + 1, k0 + nu + 2], 1), np.stack([k0, k0 + nu + 2, k0 + nu + 1], 1)])
            arch.setdefault((room, tex), []).append(dict(V=V, N=N, U=np.stack([(pr[0] + su * a) / k, (pr[1] + sv * b) / k], 1), i=i, C=np.stack([a, b], 1), wh=(w, h), F=F)); return
        arch.setdefault((room, tex), []).append(dict(wh=(w, h), F=np.array([[0, 1, 2], [0, 2, 3]]), V=np.array([o + u * a + v * b for a, b in C]), N=np.tile(n, (4, 1)), U=np.array([((pr[0] + su * a) / k, (pr[1] + sv * b) / k) for a, b in C]), i=i, C=C))
    for rn, r in D['rooms'].items():
        x0, z0, x1, z1 = r['b']; h = r['h']; T = trim.setdefault(rn, Mesh()); X0, Z0, X1, Z1 = x0 + HT, z0 + HT, x1 - HT, z1 - HT
        face(rn, r['floor'], (X0, 0, Z1), (1, 0, 0), (0, 0, -1), X1 - X0, Z1 - Z0); sky = r['ceil'] == 'sky'; face(rn, r['ceil'], (X0, h, Z0), (1, 0, 0), (0, 0, 1), X1 - X0, Z1 - Z0) if not sky else T.quad('glass', (X0 - .1, h + .02, Z0 - .1), (X1 + .1, h + .02, Z0 - .1), (X1 + .1, h + .02, Z1 + .1), (X0 - .1, h + .02, Z1 + .1), [[0, 0], [3, 0], [3, 3], [0, 3]])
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
            wn = r['wain']; wl = r['wall']; fm = FRAME.get(wl); low = 'tile' if wl == 'tile' else 'dado' if wl == 'mint' else 'panelt' if wl == 'panelt' else 'wood'; hi = 'plaster' if r['wall'] == 'tile' else 'wood' if r['wall'] == 'panel' else r['wall']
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
                elif wn: bar(t0, t1, wn - .02, .04, .02, 'enamel', '#3a5a50'); bar(t0, t1, 0, .09, .02, 'enamel', '#2c3a34') if wl == 'mint' else 0
                elif fm and wl in ('stone', 'fresco'): bar(t0, t1, 0, .22, .05, *fm, .015)
                elif wl == 'panelt': bar(t0, t1, 0, .12, .02, *fm, .006); bar(t0, t1, h - .06, .06, .05, *fm, .01)
                if r['skirt'] and rn not in ('lift',) and low == 'wood' and r['wall'] not in ('brick', 'plaster'): bar(t0, t1, 0, .16, .026, r_=.01)
            if not fm and wl != 'panel' and wn: bar(a, b, h - .10, .10, .10, 'enamel', '#8a8272', .03); bar(a, b, h - .17, .07, .045, 'enamel', '#8a8272', .02); bar(a, b, h - .52, .035, .022, 'wood')
            for t0, t1, y0, y1, kind in op:
                if y1 < h: 
                    if y1 < wn: wall(low, t0, t1, y1, wn); wall(hi, t0, t1, wn, h)
                    else: wall(hi, t0, t1, y1, h)
                if kind == 'w':
                    if wn and wn > y0: wall(low, t0, t1, 0, y0)
                    elif wn: wall(low, t0, t1, 0, wn); wall(hi, t0, t1, wn, y0)
                    else: wall(hi, t0, t1, 0, y0)
                dp = -.22 if kind == 'w' else -HT; tex = wl if fm and wl not in ('brick', 'tile', 'mint', 'rock') else 'plaster' if kind == 'w' and wl in ('brick', 'plaster', 'tile', 'mint') else 'wood'; tex = 'stone' if tex == 'fresco' else tex; o = np.array(inn, float); u = np.array((1., 0, 0) if ax == 'x' else (0, 0, 1.))
                for t, sg in ((t0, 1), (t1, -1)):    # sides of the opening, facing each other
                    p = np.array(pt(t, y0, dp)); q = o * 1.; n = np.cross(q, (0, 1, 0)); 
                    if n @ (u * sg) < 0: p = np.array(pt(t, y0, 0)); q = -o
                    face(rn, tex, p, q, (0, 1, 0), -dp, y1 - y0)
                for y, sg in ((y1, -1),) + (((y0, 1),) if kind == 'w' else ()):
                    p = np.array(pt(t0, y, dp)); e = u
                    if np.cross(e, o)[1] * sg < 0: p = np.array(pt(t1, y, dp)); e = -u
                    face(rn, tex, p, e, o, t1 - t0, -dp)
                cm, cc = fm or ('wood', '#ffffff'); cw = .11 if wl != 'rock' else .2; rnd_ = kind == 'w' and D.get('glaze') == 'r'
                if rnd_:      # a porthole: a plate with a round hole, a brass ring, two hinges
                    W_ = t1 - t0; H = y1 - y0; c0 = np.array(pt((t0 + t1) / 2, (y0 + y1) / 2, .004)); ang = dict(n=0, s=np.pi, w=np.pi / 2, e=-np.pi / 2)[side]; q = Mesh(); R0 = min(W_, H) / 2 - .02
                    def plate(u_, v_): a_ = u_ * 2 * np.pi; ca, sa = np.cos(a_), np.sin(a_); k_ = 1 / np.maximum(np.abs(ca), np.abs(sa)); e_ = (R0 * (1 - v_) + v_ * k_ * (W_ / 2 + .05)); return np.stack([ca * e_, sa * e_, 0 * u_], -1)
                    q.grid('metal', plate, 48, 2, '#5c6c64', (2, .3), flip=True); a_ = np.linspace(0, 2 * np.pi, 33); q.tube('metal', np.stack([np.cos(a_) * (R0 + .02), np.sin(a_) * (R0 + .02), 0 * a_ + .02], 1), .03, '#b08a48', 8); q.tube('metal', np.stack([np.cos(a_) * (R0 - .01), np.sin(a_) * (R0 - .01), 0 * a_ - .10], 1), .02, '#8a6a38', 6)
                    for a_ in np.arange(8) * np.pi / 4 + .39: q.lathe('metal', [(.014, 0), (.011, .009), (0, .011)], np.cos(a_) * (R0 + .02), np.sin(a_) * (R0 + .02), .045, '#8a6a38', 6, rx=np.pi / 2)
                    T.put(q, *c0, ang); g = Mesh().quad('glass', (-W_ / 2, -H / 2, 0), (W_ / 2, -H / 2, 0), (W_ / 2, H / 2, 0), (-W_ / 2, H / 2, 0), [[0, 0], [W_, 0], [W_, H], [0, H]]); T.put(g, *pt((t0 + t1) / 2, (y0 + y1) / 2, -.17), ang); wins.append(dict(p=[round(float(q_), 3) for q_ in pt((t0 + t1) / 2, y0, -.12)], w=W_, h=H, n=list(inn), room=rn, nx=1, ny=1)); continue
                if kind[0] == 'a' and wl in ('stone', 'fresco'):       # cusped arch
                    W_ = t1 - t0; ang = dict(n=0, s=np.pi, w=np.pi / 2, e=-np.pi / 2)[side]; y_ = lambda x_: 2.33 - .62 * np.abs(x_ / (W_ / 2)) ** 2.2 - .05 * np.abs(np.cos(np.abs(x_) / (W_ / 2) * np.pi * 2.5)); q = Mesh(); xx = lambda u_: (u_ - .5) * W_
                    q.grid('cloth', lambda u_, v_: np.stack([xx(u_), y_(xx(u_)) * (1 - v_) + 2.36 * v_, 0 * u_], -1), 40, 2, '#b08a68', (W_, .5)); q.grid('cloth', lambda u_, v_: np.stack([xx(u_), y_(xx(u_)), -.12 * (1 - v_)], -1), 40, 1, '#94704e', (W_, .2), flip=False); q.tube('cloth', [(x_, y_(x_), .012) for x_ in np.linspace(-W_ / 2, W_ / 2, 41)], .02, '#8a3a28', 6); T.put(q, *pt((t0 + t1) / 2, 0, .012), ang)
                for t in (t0 - cw / 2, t1 + cw / 2): bar(t - cw / 2, t + cw / 2, y0 if kind == 'w' else 0, y1 - y0 + .0, .035, cm, cc, .01); bar(t - .012, t + .012, y0 if kind == 'w' else 0, y1 - y0, .05, cm, cc, .008)
                bar(t0 - cw - .02, t1 + cw + .02, y1, cw + .01, .045, cm, cc, .012); bar(t0 - cw - .04, t1 + cw + .04, y1 + cw, .035, .075, cm, cc, .012)
                if kind == 'w':
                    bar(t0 - cw - .03, t1 + cw + .03, y0 - .05, .05, .12, cm, cc, .014); H = y1 - y0; W_ = t1 - t0; m = Mesh(); nx, ny = (1, 1) if D.get('glaze') == 'b' else (3 if W_ > 1.25 else 2, max(1, round(H / .62))); wc = '#d8d0c0' if (cm, cc) == ('wood', '#ffffff') or wl in ('mint', 'stone', 'fresco') else '#7c8884'; wm = 'wood' if wc == '#d8d0c0' else 'metal'
                    for i in range(nx + 1): m.box(wm, .05 if i in (0, nx) else .028, H, .04, -W_ / 2 + i * W_ / nx, 0, 0, wc, .006)
                    for j in range(ny + 1): m.box(wm, W_, .06 if j in (0, ny) else .028, .036, 0, j * H / ny - (.03 if j else 0), 0, wc, .006)
                    ang = dict(n=0, s=np.pi, w=np.pi / 2, e=-np.pi / 2)[side]; T.put(m, *pt((t0 + t1) / 2, y0, -.15), ang); g = Mesh().quad('glass', (-W_ / 2, 0, 0), (W_ / 2, 0, 0), (W_ / 2, H, 0), (-W_ / 2, H, 0), [[0, 0], [W_, 0], [W_, H], [0, H]]); T.put(g, *pt((t0 + t1) / 2, y0, -.17), ang); wins.append(dict(p=[round(float(q), 3) for q in pt((t0 + t1) / 2, y0, -.12)], w=W_, h=H, n=list(inn), room=rn, nx=nx, ny=ny))
        if rn in ('lobby', 'ball', 'dining', 'gallery', 'salon', 'mirror', 'bride', 'music'):       # ceiling beams
            nx, nz = max(1, round((x1 - x0) / 4)), max(1, round((z1 - z0) / 4))
            for i in range(1, nx): T.box('wood', .22, .2, Z1 - Z0, x0 + (x1 - x0) * i / nx, h - .2, (z0 + z1) / 2, r=.02)
            for i in range(1, nz): T.box('wood', X1 - X0, .16, .18, (x0 + x1) / 2, h - .16, z0 + (z1 - z0) * i / nz, r=.02)
        if name in ('cellar', 'hold') and rn in ('passage', 'boiler', 'laundry', 'kitchen', 'engine', 'pump') or name == 'ward' and rn in ('morgue', 'corridor'):
            for j in range(3): xx = x0 + .35 + j * .2; L_ = X1 - X0 > Z1 - Z0; T.tube('metal', [((xx, h - .2 - j * .05, z) if not L_ else (z, h - .2 - j * .05, xx - x0 + z0)) for z in (np.linspace(X0, X1, 8) if L_ else np.linspace(Z0, Z1, 8))], [.07, .05, .035][j], ['#5a4a40', '#8a5a3a', '#6a6a64'][j], 12)
        if wl == 'hull' and r['ceil'] == 'hull':       # ribs of the hull, every 1.6 m across the ceiling and down the walls where there is no opening
            L_ = X1 - X0 > Z1 - Z0; a, b = (X0, X1) if L_ else (Z0, Z1); n = max(1, round((b - a) / 1.6)); busy = [(x if L_ else z) for x, z, k, *_ in D['doors'] if (k == 'x') == L_ and x0 - .1 < x < x1 + .1 and z0 - .1 < z < z1 + .1] + [(x if L_ else z) for x, z, sd in D['windows'] if (sd in 'ns') == L_ and x0 - .1 < x < x1 + .1 and z0 - .1 < z < z1 + .1]; big = 1.75 if D.get('open') and rn == 'prom' else .75
            for i in range(1, n):
                t = a + (b - a) * i / n; T.box('metal', *((.07, .12, Z1 - Z0) if L_ else (X1 - X0, .12, .07)), *((t, h - .12, (z0 + z1) / 2) if L_ else ((x0 + x1) / 2, h - .12, t)), '#5c6c64', .01)
                if all(abs(t - q) > big for q in busy):
                    for q in ((Z0 + .035, Z1 - .035) if L_ else (X0 + .035, X1 - .035)): T.box('metal', .07, h - .1, .07, *((t, 0, q) if L_ else (q, 0, t)), '#5c6c64', .01)
        if D.get('ribs') and wl == 'panelt':
            n = max(1, round((X1 - X0) / 2.4))
            for i in range(1, n): T.box('metal', .05, .04, Z1 - Z0, X0 + (X1 - X0) * i / n, h - .04, (z0 + z1) / 2, '#8d9296', .01)
            for z in (Z0 + .55, Z1 - .55): T.tube('metal', [(x, h - .42, z) for x in np.linspace(X0, X1, 5)], .013, '#a8acae', 8)
    d = A.pack(); ch = []; print(name, 'light map', round(d, 1), 'px/m', len(A.r), 'surfaces')
    rect = {}
    for (rn, tex), L in arch.items():
        V = []; N = []; U = []; U2 = []; F = []
        for q in L:
            x, y, w, h = A.out[q['i']]; a, b = q['wh']; o = sum(map(len, V)); V.append(q['V']); N.append(q['N']); U.append(q['U']); U2.append(np.array([((x + c[0] / a * w) / size, (y + c[1] / b * h) / size) for c in q['C']])); F += (np.asarray(q['F']) + o).tolist()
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
    walls = ~free; solid = walls.copy(); foot = {}; sh = D.get('shrink', 0)
    for c in props:
        V = c['V']; k = V[(V[:, 1] < 1.7) & (V[:, 1] > .02)]
        if len(k): mn, mx = k[:, [0, 2]].min(0), k[:, [0, 2]].max(0); f = foot.get(c['n']); foot[c['n']] = (np.minimum(mn, f[0]), np.maximum(mx, f[1])) if f else (mn, mx)
    skip = ('chandelier', 'bulb', 'hooks', 'rope', 'sconce', 'exitsign', 'curtain', 'keyrack', 'bucket', 'lamp', 'bell', 'phone', 'candelabra', 'gramophone', 'garland', 'hanglamp', 'lantern', 'tube', 'bulkhead', 'oplamp', 'lifebuoy', 'coil', 'rug', 'rails', 'rack', 'lightbox', 'helmets', 'bellpull', 'coat', 'ladder', 'fusebox', 'valve', 'timber', 'lifeboat')
    for p in D['props']:
        n, x, z, ry = p[:4]; y = p[4] if len(p) > 4 else 0
        if n in skip or n.startswith('pic') or y > .1: continue
        mn, mx = foot[n]; c, s = np.cos(ry), np.sin(ry); dx, dz = X - x, Z - z; lx, lz = c * dx - s * dz, s * dx + c * dz; q = .06 if n.startswith('sheet') else 0; solid |= (lx > mn[0] + q) & (lx < mx[0] - q) & (lz > mn[1] + q) & (lz < mx[1] - q)
    d = edt(~solid) * step; d = np.where(edt(~walls) * step <= d + 1e-6, np.maximum(d - sh, 0), d); img = np.stack([np.clip(d / 2 * 255, 0, 255), walls * 255, room * 12], -1).astype('u1'); return img, dict(x=float(x0), z=float(z0), step=step, w=nx, h=nz)
def bake(name, D, A, ch, wins, props, out, size=2048):
    import bpy, mathutils, time; from PIL import Image; from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; w3 = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    def mat(n, c): m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; return m
    AL = dict(panel=.14, hull=.22, deck=.14, lino=.32, mint=.36, dado=.10, panelt=.4, rubber=.12, rock=.10, dirt=.10, stone=.28, fresco=.36, marble=.38, checker=.35, plank=.16, parquet=.22, concrete=.25, carpet=.12, tilef=.4, green=.18, rose=.28, red=.16, blue=.14, plaster=.5, brick=.35, tile=.5, wood=.14); S = {'cloth': .4, 'wood': .16, 'metal': .3, 'enamel': .5, 'art': .2}; MT = {k: mat(k, (v,) * 3) for k, v in {**AL, **S}.items()}; img = bpy.data.images.new('b', size, size, float_buffer=True); half = bpy.data.images.new('h', size // 2, size // 2, float_buffer=True); TN = []; FAST = '--fast' in sys.argv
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
        for x0_, z0_, x1_, z1_, h_ in [(*r_['b'], r_['h']) for r_ in D['rooms'].values() if r_['ceil'] == 'sky']:
            c_ = np.array([(x0_ + x1_) / 2, 0, (z0_ + z1_) / 2]); d = np.array([.42, .82, .38] if kind == 'moon' else [.8, .5, -.2]); d /= np.linalg.norm(d); o = L('SPOT', c_ + d * 40, 30000 if kind == 'moon' else 60000, spot_size=2 * np.arctan(9.5 / 40), spot_blend=.1, shadow_soft_size=.2); o.rotation_euler = mathutils.Vector((d[0], -d[2], d[1])).to_track_quat('Z', 'Y').to_euler(); a = L('AREA', c_ + [0, h_ + .3, 0], (2.0 if kind == 'moon' else 20) * (x1_ - x0_) * (z1_ - z0_), shape='RECTANGLE', size=x1_ - x0_, size_y=z1_ - z0_)
        for i, w in enumerate(wins):
            n = np.array(w['n'], float); s = np.cross((0, 1, 0), n); c_ = np.array(w['p']) + [0, w['h'] / 2, 0]; tilt = .62 if kind == 'moon' else .2; d = -n + s * D['turn'] * (1 if kind == 'moon' else -.4) + np.array([0, tilt, 0]); d /= np.linalg.norm(d); f = d * 30 + c_; R_ = np.hypot(w['w'], w['h']) / 2 + .1; o = L('SPOT', f, (30000 if kind == 'moon' else 60000), spot_size=2 * np.arctan(R_ / 30), spot_blend=0, shadow_soft_size=.16 if kind == 'moon' else .25); q = mathutils.Vector((-d[0], d[2], -d[1])); o.rotation_euler = q.to_track_quat('-Z', 'Y').to_euler(); o.data.energy *= 0 if D.get('moon') and 'nswe'[[(0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)].index(tuple(int(v) for v in w['n']))] not in D['moon'] else 1; w['d'] = np.round(-d, 4).tolist() if kind == 'moon' else w['d']
            if kind == 'dawn': w['e'] = np.round(-d, 4).tolist()
            a = L('AREA', np.array(w['p']) + [0, w['h'] / 2, 0] - n * .02, (3.0 if kind == 'moon' else 34) * w['w'] * w['h'], shape='RECTANGLE', size=w['w'], size_y=w['h']); q = mathutils.Vector((n[0], -n[2], n[1])); a.rotation_euler = q.to_track_quat('-Z', 'Y').to_euler()
    lm = []; pb = []; sca = []
    for kind in ('moon', 'lamp', 'dawn'):
        t0 = time.time(); lights(kind); d = run(True, 14); i = run(False, 40); g = smooth(d, .8) + smooth(i, 9); v = run(None, 96, pr, 'VERTEX_COLORS').reshape(-1, 18).mean(1); full = np.zeros(len(c)); full[ci] = v; full = full.reshape(gx, ny, gz); hole = ~inside.reshape(gx, ny, gz); ind = edt(hole, return_distances=False, return_indices=True); full = full[tuple(ind)]
        g = np.nan_to_num(g, posinf=0, neginf=0); full = np.nan_to_num(full, posinf=0, neginf=0); s = max(np.percentile(g[mask > 0], 99.8), 1e-3); sca.append(float(s)); lm.append((np.clip(g / s, 0, 1) ** .5 * 255).round().astype('u1')); pb.append((np.clip(full / s, 0, 1) ** .5 * 255).round().astype('u1')); print(name, kind, 'scale %.2f mean %.3f  %.0fs' % (s, g[mask > 0].mean(), time.time() - t0), flush=True)
    Image.fromarray(np.concatenate(lm)).save(f'{out}/lm-{name}.webp', quality=86, method=6); a = np.stack(pb, -1); Image.fromarray(np.concatenate([a[:, y] for y in range(ny)], 0)).save(f'{out}/pb-{name}.webp', lossless=True, quality=100)
    return dict(scale=sca, probe=dict(x=float(lo[0]), z=float(lo[1]), nx=gx, ny=ny, nz=gz, st=st, y0=float(ys[0]), y1=float(ys[-1])))
if __name__ == '__main__':
    out, pf = sys.argv[1:3]; import struct
    from PIL import Image
    from rd import read
    todo = [a for a in sys.argv[3:] if a in P] or list(P); 
    for n in todo:
        D, A, ch, wins = build(n); props = read(pf.replace('props.bin', f"props-{D['set']}.bin") if D.get('set') else pf)[1]; miss = {p[0] for p in D['props']} - {c['n'] for c in props}; assert not miss, miss; im, nv = nav(D, props); Image.fromarray(im).save(f'{out}/nav-{n}.webp', lossless=True, quality=100)
        for x, z, r in D.get('valves', []): D['props'].append(('valve', x, z, r))
        ex = dict(rooms={k: dict(b=r['b'], h=r['h']) for k, r in D['rooms'].items()}, doors=D['doors'], wins=wins, props=D['props'], lamps=D['lamps'], start=D['start'], water=D.get('water', 0), nav=nv, set=D.get('set', ''))
        try: old = read(f'{out}/{n}.bin')[0]; ex.update(scale=old['scale'], probe=old['probe']); [w.update(d=o['d'], e=o['e']) for w, o in zip(wins, old['wins'])]
        except Exception: pass
        if '--bake' in sys.argv: ex.update(bake(n, D, A, ch, wins, props, out))
        write(f'{out}/{n}.bin', ch, ex)
