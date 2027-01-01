// What can be put on a gun. Every piece gives something and takes something.
// slot: where it goes. fits: guns, or none for all long guns. x: times a number of weapons.js, set: puts a number. good, bad: said in the workbench. need: { trek: after this mission }, { stars: n } or { find: place in the valley }
export const SLOTS = [['optic', 'Sight'], ['muzzle', 'Muzzle'], ['under', 'Under the barrel'], ['mag', 'Magazine'], ['stock', 'Stock'], ['side', 'Side'], ['ammo', 'Bullets'], ['skin', 'Colour']];
export const ATTACH = {
  iron: { slot: 'optic', name: 'Iron sights', x: { ads: 1.12 }, set: { zoom: [28, 38], sight: 'iron' }, good: 'Fastest to raise', bad: 'No glass' },
  dot: { slot: 'optic', name: 'Red dot', x: { ads: 1.05 }, set: { zoom: [22, 34], sight: 'dot' }, good: 'Clear and quick', bad: 'Little reach', need: { stars: 2 } },
  glass4: { slot: 'optic', name: 'Glass, 4x', x: { ads: .95 }, set: { zoom: [9, 14], sight: 'glass', glint: .5 }, good: 'Wide view', bad: 'Slower to raise', need: { stars: 3 } },
  glass8: { slot: 'optic', name: 'Glass, 8x', x: {}, set: { zoom: [2.6, 11], sight: 'glass', glint: 1 }, good: 'Sees far', bad: 'Its glint can be seen' },
  vario: { slot: 'optic', name: 'Glass, 3 to 14x', x: { ads: .85, sway: 1.08 }, set: { zoom: [2, 18], sight: 'glass', glint: 1.2 }, good: 'From wide to very far', bad: 'Heavy, strong glint', need: { trek: 5 } },
  heat: { slot: 'optic', name: 'Heat glass', x: { ads: .78, sway: 1.12 }, set: { zoom: [4, 14], sight: 'heat', glint: 0 }, good: 'Warm bodies show, no glint', bad: 'Slow and shaky, no colours', need: { stars: 20 } },
  can: { slot: 'muzzle', name: 'Suppressor', x: { loud: .36, v0: .90, ads: .94, up: .9 }, set: { can: 1 }, good: 'Heard only near', bad: 'Slower bullet, drops more', need: { trek: 1 } },
  brake: { slot: 'muzzle', name: 'Muzzle brake', x: { up: .55, side: .7, loud: 1.35 }, set: { brake: 1 }, good: 'Much less recoil', bad: 'Louder', need: { stars: 4 } },
  bipod: { slot: 'under', name: 'Two legs', x: { ads: .92, move: .97 }, set: { rest: .30 }, good: 'Very steady lying down or resting on something', bad: 'Slower to raise and carry', need: { trek: 3 } },
  grip: { slot: 'under', name: 'Front grip', x: { side: .6, up: .85, sway: 1.06 }, good: 'Holds recoil', bad: 'A little less steady', need: { find: 'yard' } },
  long: { slot: 'mag', name: 'Long magazine', x: { mag: 1.6, rel: 1.18, relE: 1.18, move: .98 }, good: 'More rounds', bad: 'Slower to change', need: { find: 'fort' } },
  quick: { slot: 'mag', name: 'Quick magazine', x: { rel: .68, relE: .72, mag: .8 }, good: 'Fast to change', bad: 'Fewer rounds', need: { trek: 4 } },
  light: { slot: 'stock', name: 'Light stock', x: { ads: 1.25, move: 1.04, up: 1.25, sway: 1.12 }, good: 'Quick to raise', bad: 'Kicks more, less steady', need: { find: 'boat' } },
  heavy: { slot: 'stock', name: 'Heavy stock', x: { sway: .72, up: .82, ads: .82, move: .95 }, good: 'Steady', bad: 'Slow to raise and carry', need: { trek: 6 } },
  laser: { slot: 'side', name: 'Laser', x: { hip: .45 }, set: { laser: 1, seen: 1.15 }, good: 'Sure from the hip', bad: 'They notice you sooner', need: { find: 'mast' } },
  range: { slot: 'side', name: 'Rangefinder', x: { ads: .97 }, set: { range: 1 }, good: 'Shows distance and where to hold', bad: 'A little slower to raise', need: { trek: 2 } },
  std: { slot: 'ammo', name: 'Standard', x: {}, good: 'Good at everything', bad: 'Best at nothing' },
  ap: { slot: 'ammo', name: 'Armour-piercing', x: { pierce: 2.4, up: 1.12, most: .7 }, good: 'Goes through walls and engines', bad: 'Kicks more, you carry fewer', need: { trek: 5 } },
  sub: { slot: 'ammo', name: 'Subsonic', x: { v0: .55, loud: .6, pierce: .5 }, good: 'No crack in the air', bad: 'Slow, drops a lot', need: { trek: 4 } },
  tracer: { slot: 'ammo', name: 'Tracer', x: { seenShot: 1.5 }, set: { tracer: 1 }, good: 'You see where it goes', bad: 'So do they', need: { find: 'station' } },
  plain: { slot: 'skin', name: 'As it was made', good: '', bad: '' },
  pine: { slot: 'skin', name: 'Pine', set: { skin: 'pine' }, good: '', bad: '', need: { trek: 2 } },
  snow: { slot: 'skin', name: 'Snow', set: { skin: 'snow' }, good: '', bad: '', need: { trek: 5 } },
  rust: { slot: 'skin', name: 'Dry grass', set: { skin: 'rust' }, good: '', bad: '', need: { find: 'fields' } },
};
const LONG = ['baaz', 'cheel', 'toofan', 'bijli', 'garaj'];
// pieces that do not go on every long gun
export const FITS = { heat: ['baaz', 'cheel'], glass8: ['baaz', 'cheel'], vario: ['baaz', 'cheel'], glass4: ['baaz', 'cheel', 'toofan'], bipod: ['baaz', 'cheel', 'toofan'], grip: ['toofan', 'bijli', 'garaj', 'cheel'], can: ['baaz', 'cheel', 'toofan', 'bijli'], ap: ['baaz', 'cheel', 'toofan'], sub: ['baaz', 'cheel', 'bijli', 'toofan'], iron: [...LONG, 'jugnu'], dot: [...LONG, 'jugnu'], laser: [...LONG, 'jugnu'], tracer: ['baaz', 'cheel', 'toofan', 'bijli'], long: ['baaz', 'cheel', 'toofan', 'bijli', 'jugnu'], quick: ['baaz', 'cheel', 'toofan', 'bijli', 'jugnu'], light: LONG, heavy: LONG, std: [...LONG, 'jugnu'], plain: [...LONG, 'jugnu'], pine: [...LONG, 'jugnu'], snow: [...LONG, 'jugnu'], rust: [...LONG, 'jugnu'] };
