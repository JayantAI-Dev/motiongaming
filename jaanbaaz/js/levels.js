// The four places, the twelve missions and every number that decides how hard they are. No pictures here.
// place light: how strong sun, lamps and alarm lamps are; out: things standing outside [name, x, y, z, turn]
export const PLACES = {
  air: { name: 'Nilgiri Airport', load: 'Landing at Nilgiri Airport', view: 0, sun: [-.45, .42, -.80], sunC: '#ffcf9a', lampC: '#fff0dc', accC: '#ff2a18', light: { sun: .8, lamp: .8, acc: 0 }, fog: .007, shafts: 1, surf: 'st_hard', air: { wind: .35, hall: .5 }, out: [['airliner', 24, -3.2, -19, 0], ['bus', 40, -3.2, -9, .5], ['bus', 8, -3.2, -11, 2.8]], cam: [15.0, 9.4, -1.0, .02, 1.45] },
  mahal: { name: 'Rangmahal Palace', load: 'Climbing over the palace wall', view: 1, sun: [-.74, .50, -.45], sunC: '#ffcfa0', lampC: '#ffeccc', accC: '#ffa040', light: { sun: .38, lamp: .45, acc: .5 }, fog: .005, shafts: 1, surf: 'st_hard', air: { crickets: .5, wind: .25 }, cam: [12.6, 24.2, -.72, .06, 1.5] },
  metro: { name: 'Sitara Chowk, Line 4', load: 'Going down to Line 4', view: 2, sun: null, sunC: '#eef4ff', lampC: '#eef3ff', accC: '#ff2a18', light: { sun: 0, lamp: 2.0, acc: 0 }, fog: .010, surf: 'st_hard', air: { hum: .6, hall: .3 }, cam: [3.0, 12.6, -1.12, .02, 1.5] },
  fort: { name: 'Scorpion Island', load: 'Crossing to the island in the storm', view: 3, sun: [.35, .75, .5], sunC: '#9ab4d8', lampC: '#ffe0b0', accC: '#ff2412', light: { sun: .34, lamp: 1.8, acc: .5 }, fog: .010, surf: 'st_hard', air: { rain: .6, wind: .7, waves: .4 }, cam: [15.4, 15.6, .82, .04, 1.5] },
};
// what the men of the Kaala Bichhoo can take and do: hp; see: seconds until he fires back; aim: seconds from raising the rifle to the first shot; n: shots in a burst; hit: chance at 8 m; dmg; v: speed; vest: body shots count less
export const FOES = {
  g: { hp: 72, see: .60, aim: .62, n: 3, hit: .46, dmg: 12, v: 2.7, looks: ['g1', 'g2', 'g3', 'g4'] },
  s: { hp: 84, see: .55, aim: .62, n: 1, hit: .85, dmg: 34, v: 3.3, rush: 1, looks: ['g2', 'g4'] },
  h: { hp: 150, see: .75, aim: .80, n: 6, hit: .44, dmg: 12, v: 1.7, vest: .5, looks: ['g1', 'g3'], heavy: 1 },
  khanjar: { hp: 150, see: .6, aim: .8, n: 3, hit: .45, dmg: 13, v: 2.4, boss: 'Khanjar', looks: ['khanjar'] }, dhamaka: { hp: 300, see: .7, aim: .85, n: 6, hit: .45, dmg: 12, v: 1.9, vest: .6, boss: 'Dhamaka', looks: ['dhamaka'] },
  sannata: { hp: 200, see: .6, aim: 1.3, n: 1, hit: .95, dmg: 55, v: 2.6, boss: 'Sannata', looks: ['sannata'], long: 1 }, ustad: { hp: 200, see: .6, aim: .8, n: 3, hit: .5, dmg: 14, v: 2.4, boss: 'Ustad Veer', looks: ['ustad'] },
};
// the people to bring home
export const FOLK = {
  asha: { name: 'Asha', job: 'a teacher on her way home' }, dev: { name: 'Mr Dev', job: 'a retired postman' }, imran: { name: 'Imran', job: 'a cricket coach' }, pilot: { name: 'Captain Leela', job: 'the pilot of the morning flight' },
  meera: { name: 'Meera', job: 'the bride' }, kabir: { name: 'Kabir', job: 'the groom' }, tara: { name: 'Tara', job: 'the wedding singer' }, uncle: { name: 'Mr Khanna', job: 'a wedding guest who saw too much' },
  nisha: { name: 'Nisha', job: 'a nurse after a night shift' }, joseph: { name: 'Joseph', job: 'the train driver' }, pixel: { name: 'Pixel', job: 'our own analyst' },
};
// A stage: k = kind, t = what to do, tip = help, say = radio line at its start, end = radio line when done.
// go {to, r, lim}: walk there (lim = seconds). clear {en}: every man listed is out of the fight. free {h}: untie everybody listed. escort {to, r}: bring them. do {p, s}: hold USE. bomb {p, s}: cut wires. hold {s, waves}. shield {who, h, at}. breach [x, z] = that door is shut until it is kicked in.
// men: [kind, x, z, looks towards, options { to: he walks between two points, w: comes this many seconds later, from: door he comes from }]
export const MISSIONS = [
  { id: 1, place: 'air', name: 'Gate 3', aim: 'Three travellers are held at the gate. Bring them to the jet bridge.', start: [2.2, 18, -1.5708], folk: ['asha', 'dev', 'imran'], bonus: { k: 'cuff', n: 1, t: 'Cuff a man who gives up' }, light: {},
    stages: [
      { k: 'go', to: [10.6, 18], r: 1.0, t: 'Go to the door of the café', tip: 'walk', say: 'k1a' },
      { k: 'clear', breach: [12, 18], t: 'Clear the security hall', tip: 'breach', say: 'p1b', en: [['g', 16.2, 19.4, 'e'], ['g', 21.4, 16.2, 's']] },
      { k: 'clear', t: 'Clear the departure hall', tip: 'shoot', say: 'k1c', en: [['g', 13.2, 9.8, 'w', { to: [20, 9.8] }], ['g', 24.8, 6.8, 'n'], ['g', 7.0, 7.4, 'e'], ['g', 27.6, 9.6, 's', { w: 7 }]] },
      { k: 'free', h: [['asha', 36.4, 2.6], ['dev', 37.4, 2.6], ['imran', 41.6, 5.6]], t: 'Free the travellers at Gate 3', tip: 'free', say: 'p1d', en: [['g', 35.0, 6.4, 'e'], ['g', 41.0, 9.0, 'n'], ['s', 33.0, 12.2, 'n']] },
      { k: 'escort', to: [52.2, 4.5], r: 1.6, t: 'Bring everyone to the jet bridge', tip: 'escort', say: 'k1e', en: [['g', 27.4, 10.4, 'e', { w: 5 }], ['g', 26.8, 4.4, 'e', { w: 7 }]], end: 'k1z' }] },
  { id: 2, place: 'air', name: 'Blackout', aim: 'The power is cut. Two people are hidden behind the luggage belts.', start: [13.4, 16.0, -1.5708], folk: ['nisha', 'joseph2'], bonus: { k: 'flash', n: 2, t: 'Stun two men with one flashbang' }, light: { sun: .16, lamp: .05, acc: 1 }, dark: 1,
    stages: [
      { k: 'clear', t: 'Clear the staff corridor', say: 'p2a', breach: [24, 18], en: [['g', 25.4, 21.0, 'n'], ['g', 25.6, 26.4, 'n', { to: [25.4, 23.4] }]] },
      { k: 'do', p: [18.7, 1.2, 24.2], s: 2.6, t: 'Switch the power back on', tip: 'use', say: 'k2b', act: 'Pull the main switch', en: [['g', 21.4, 28.0, 'e']], end: 'lampsOn' },
      { k: 'clear', breach: [27, 18], t: 'Clear the baggage hall', say: 'p2c', tip: 'flash', en: [['g', 30.2, 16.6, 'w'], ['s', 33.2, 22.0, 'n'], ['g', 39.4, 16.4, 'w'], ['h', 43.6, 24.4, 'w'], ['g', 36.4, 25.6, 'n', { w: 9 }]] },
      { k: 'free', h: [['nisha', 44.6, 18.8], ['joseph2', 44.6, 20.2]], t: 'Free the two behind the belts', en: [] , say: 'k2d' },
      { k: 'do', p: [15.6, 1.0, 24.9], s: 2.2, t: 'Take the phone from the office desk', act: 'Take the phone', say: 'p2e', en: [['g', 14.2, 27.6, 'n'], ['g', 13.6, 23.4, 'e']] },
      { k: 'escort', to: [52.2, 4.5], r: 1.6, t: 'Bring both to the jet bridge', say: 'k2f', en: [['g', 21.0, 9.8, 's'], ['g', 9.0, 8.0, 'e'], ['s', 38.0, 7.0, 'w']], end: 'k2z' }] },
  { id: 3, place: 'air', name: 'The tower', aim: 'Khanjar holds the pilot in the control tower.', start: [28.6, 2.2, 2.3], folk: ['pilot'], bonus: { k: 'time', s: 200, t: 'Finish in 3:20' }, light: { sun: 1.0, lamp: .8 },
    stages: [
      { k: 'clear', t: 'Fight across the departure hall', say: 'k3a', en: [['g', 20.6, 9.4, 'e'], ['g', 14.8, 4.6, 'e'], ['h', 11.0, 9.0, 'e'], ['g', 18.6, 12.4, 'n', { w: 6 }]] },
      { k: 'clear', t: 'Clear the way to the lift', en: [['g', 21.0, 20.0, 'n'], ['s', 25.6, 24.8, 'n'], ['g', 25.4, 28.4, 'n']], say: 'p3b' },
      { k: 'go', to: [29.6, 29.2], r: .9, t: 'Step into the lift', end: 'warp', warp: [52.6, 30.0, 0], down: 24 },
      { k: 'shield', who: 'khanjar', h: 'pilot', at: [56.0, 18.8], breach: [53, 26], t: 'Stop Khanjar. Do not hit the pilot', tip: 'shield', say: 'p3d', en: [['g', 60.2, 23.6, 'w']] },
      { k: 'free', h: [['pilot', 0, 0]], t: 'Free Captain Leela', say: 'k3e' },
      { k: 'do', p: [58.8, 1.1, 17.6], s: 2.4, t: 'Call the plane on the tower radio', act: 'Use the radio', say: 'l3f', end: 'k3z' }] },
  { id: 4, place: 'mahal', name: 'Uninvited', aim: 'Gunmen came to a wedding as waiters. Get the guests out.', start: [20, 31.6, 0], folk: ['tara', 'uncle', 'dev'], bonus: { k: 'head', n: 4, t: 'Four hits to the helmet' }, light: {},
    stages: [
      { k: 'clear', t: 'Clear the wedding courtyard', say: 'k4a', en: [['g', 16.2, 20.6, 's'], ['g', 24.6, 20.4, 's'], ['g', 13.0, 15.6, 'e', { to: [13.0, 21.6] }], ['g', 27.0, 14.6, 's', { w: 6 }], ['s', 20.0, 12.4, 's', { w: 9 }]] },
      { k: 'free', h: [['tara', -3.6, 2.6]], breach: [4, 1], t: 'Free the singer in the music room', say: 'p4b', en: [['g', -1.0, 2.4, 'w'], ['g', -4.6, -1.0, 'e'], ['g', 7.2, 3.2, 's']] },
      { k: 'free', h: [['uncle', 18.6, -1.6], ['dev', 21.6, -1.6]], t: 'Free the guests in the Darbar hall', say: 'k4c', en: [['h', 20.0, .6, 's'], ['g', 14.8, 4.0, 'e'], ['g', 25.2, 4.2, 'w'], ['s', 27.8, -2.0, 'w']] },
      { k: 'escort', to: [20, 30.4], r: 1.8, t: 'Bring the guests to the front gate', say: 'p4d', en: [['g', 13.4, 20.4, 'e', { w: 3 }], ['g', 27.0, 21.0, 'w', { w: 6 }]], end: 'k4z' }] },
  { id: 5, place: 'mahal', name: 'The bride’s room', aim: 'Go in through the kitchen. No noise. Find Meera and Kabir.', start: [-4.6, 25.0, 0], shut: [[39, 6], [39, 15]], folk: ['meera', 'kabir'], bonus: { k: 'quiet', n: 2, t: 'Cuff two men who never saw you' }, light: { sun: .5, lamp: .75, acc: 1 },
    stages: [
      { k: 'clear', t: 'Clear the kitchen without waking the house', tip: 'quiet', say: 'k5a', en: [['g', -4.2, 15.8, 'n'], ['g', 1.8, 20.0, 'e']] },
      { k: 'clear', breach: [-1, 14], t: 'Clear the storeroom', say: 'b5b', en: [['g', -3.8, 9.8, 'n'], ['g', 1.0, 9.6, 'e']] },
      { k: 'clear', t: 'Cross the Darbar hall', say: 'p5c', en: [['g', 7.2, 5.6, 'n', { to: [7.2, -1.6] }], ['g', 16.6, 1.2, 'e'], ['h', 23.4, 5.2, 'e'], ['g', 28.0, .6, 's']] },
      { k: 'free', h: [['meera', 40.2, 4.4]], breach: [34, 1], t: 'Free Meera', say: 'k5d', en: [['g', 38.8, -1.6, 'w'], ['g', 36.4, 3.6, 'e'], ['g', 32.0, 12.0, 'n', { w: 8 }]] },
      { k: 'free', h: [['kabir', 40.0, 17.0]], breach: [34, 20], t: 'Free Kabir in the guest room', say: 'm5e', en: [['s', 37.2, 22.6, 'w'], ['g', 41.0, 19.4, 's'], ['h', 32.2, 17.6, 's']] },
      { k: 'escort', to: [20, 30.4], r: 1.8, t: 'Bring the couple to the front gate', say: 'p5f', en: [['g', 20.0, 18.4, 'e'], ['g', 14.6, 17.0, 'e'], ['g', 26.8, 23.6, 'n', { w: 2 }]], end: 'k5z' }] },
  { id: 6, place: 'mahal', name: 'Three timers', aim: 'Dhamaka has hidden three bombs under the palace.', start: [20, 31.6, 0], shut: [[39, 6], [39, 15]], folk: [], bonus: { k: 'wires', n: 0, t: 'Never cut a wrong wire' }, light: { sun: .25, lamp: 1, acc: 1 },
    stages: [
      { k: 'clear', t: 'Reach the mandap', say: 'd6a', en: [['g', 17.0, 21.2, 's'], ['g', 23.8, 15.6, 's'], ['h', 20.0, 12.2, 's']] },
      { k: 'bomb', p: [21.2, .5, 17.5], s: 75, t: 'Open the bomb at the mandap', tip: 'bomb', say: 'p6b' },
      { k: 'clear', t: 'Clear the Darbar hall', en: [['g', 14.2, 3.6, 's'], ['s', 25.8, 3.4, 's'], ['g', 22.4, .4, 's'], ['g', 18.0, 1.0, 's']] },
      { k: 'bomb', p: [20.0, .5, -1.1], s: 65, t: 'Open the bomb at the throne', say: 'p6d' },
      { k: 'clear', breach: [34, 10], t: 'Take Dhamaka in the treasury', say: 'd6e', en: [['dhamaka', 40.4, 12.6, 'w'], ['g', 36.6, 13.2, 'n'], ['g', 41.4, 8.0, 'w']] },
      { k: 'bomb', p: [40.2, .5, 9.6], s: 60, t: 'Open the last bomb', say: 'p6f', end: 'k6z' }] },
  { id: 7, place: 'metro', name: 'The last train', aim: 'Hold the platform until our train comes in.', start: [2.0, 23.6, -1.5708], folk: ['nisha', 'asha', 'uncle'], bonus: { k: 'time', s: 230, t: 'Finish in 3:50' }, light: {},
    stages: [
      { k: 'clear', t: 'Clear the ticket hall', say: 'k7a', en: [['g', 11.0, 18.6, 'w'], ['g', 16.0, 21.4, 'w'], ['g', 21.4, 25.2, 'w'], ['s', 24.8, 16.4, 'w', { w: 6 }]] },
      { k: 'free', h: [['nisha', 32.6, 27.6], ['asha', 32.6, 28.4]], breach: [30, 21], t: 'Free the people in the staff corridor', say: 'p7b', en: [['g', 32.0, 25.6, 's'], ['g', 32.2, 17.0, 's']] },
      { k: 'free', h: [['uncle', 41.0, 6.4]], t: 'Find the last passenger on the platform', say: 'k7c', en: [['g', 38.0, 8.6, 'w'], ['h', 32.6, 6.8, 'w'], ['g', 24.6, 8.0, 'e']] },
      { k: 'hold', at: [31.0, 8.4], r: 9, s: 62, t: 'Hold the platform until the train comes', tip: 'hold', say: 'p7d', waves: [[3, [['g', 8, 15.4, 'n'], ['g', 22, 15.4, 'n']]], [18, [['g', 23, 16.0, 'n'], ['s', 8.6, 16, 'n'], ['g', 41, 15.6, 'n']]], [36, [['h', 22, 16.0, 'n'], ['g', 9, 16.0, 'n'], ['s', 42, 16, 'n']]]], end: 'train' },
      { k: 'escort', to: [27.6, 2.6], r: 2.6, t: 'Everybody into the train', say: 'j7e', en: [], end: 'k7z' }] },
  { id: 8, place: 'metro', name: 'The dark tunnel', aim: 'Sannata shoots from the dark. Two people are behind her.', start: [53.0, 7.6, -1.5708], folk: ['joseph', 'imran'], bonus: { k: 'head', n: 3, t: 'Three hits to the helmet' }, light: { lamp: .5, acc: 1.1 }, dark: 1,
    stages: [
      { k: 'clear', breach: [58, 7.6], t: 'Fight along the tunnel', tip: 'cover', say: 'k8a', en: [['g', 66.0, 6.2, 'w'], ['g', 72.4, 8.6, 'w'], ['h', 79.0, 6.6, 'w'], ['g', 82.6, 9.0, 'w', { w: 8 }]] },
      { k: 'clear', t: 'Stop Sannata', tip: 'sniper', say: 's8b', en: [['sannata', 97.6, 6.4, 'w'], ['g', 91.6, 3.4, 'w'], ['g', 91.4, 10.4, 'w']] },
      { k: 'free', h: [['joseph', 89.0, 18.4], ['imran', 93.0, 18.4]], breach: [91, 13], t: 'Free the two in the cell', say: 'k8c', en: [['s', 91.2, 17.4, 'n']] },
      { k: 'do', p: [97.0, 1.0, 3.2], s: 2.2, t: 'Take the papers from the desk', act: 'Take the papers', say: 'p8d' },
      { k: 'escort', to: [53.0, 8.2], r: 1.7, t: 'Bring both out of the tunnel', say: 'b8e', en: [['g', 63.6, 6.4, 'e'], ['g', 70.0, 8.4, 'e'], ['s', 76.0, 7.4, 'e']], end: 'k8z' }] },
  { id: 9, place: 'metro', name: 'No brakes', aim: 'A train full of gunmen, a bomb at the front, and no brakes.', start: [3.4, 2.5, -1.5708], folk: ['joseph', 'tara'], bonus: { k: 'time', s: 150, t: 'Finish in 2:30' }, light: { lamp: .2, sun: 1 }, ride: 1,
    stages: [
      { k: 'clear', t: 'Fight your way through the train', say: 'j9a', en: [['g', 12.6, 2.5, 'e'], ['g', 18.4, 2.5, 'w'], ['s', 22.0, 2.5, 'w']] },
      { k: 'free', h: [['tara', 25.4, 2.4]], t: 'Free Tara', say: 'k9b', en: [['g', 30.0, 2.5, 'w']] },
      { k: 'clear', t: 'Reach the front of the train', en: [['h', 36.8, 2.5, 'w'], ['g', 41.0, 2.5, 'w'], ['g', 33.0, 2.5, 'w', { w: 3 }]], say: 'p9c' },
      { k: 'bomb', p: [44.6, .5, 2.6], s: 60, t: 'Open the bomb on the driver’s door', say: 'p9d' },
      { k: 'do', p: [45.5, 1.2, 2.5], s: 3.5, t: 'Pull the emergency brake', act: 'Pull the brake', say: 'j9e', end: 'brake' }] },
  { id: 10, place: 'fort', name: 'Scorpion Island', aim: 'Land in the storm and open the three cells.', start: [3.0, 15.4, -2.4], folk: ['nisha', 'uncle', 'imran'], bonus: { k: 'cuff', n: 2, t: 'Cuff two men who give up' }, light: {},
    stages: [
      { k: 'clear', t: 'Take the landing deck', say: 'k10a', en: [['g', 13.6, 5.2, 'w'], ['g', 15.8, 12.4, 'w'], ['g', 12.0, 14.2, 'w', { w: 5 }], ['h', 15.6, 8.2, 'w', { w: 8 }]] },
      { k: 'clear', breach: [18, 8], t: 'Clear the entry and the guard room', say: 'b10b', en: [['g', 27.4, 7.4, 'w'], ['g', 24.6, 15.4, 'n'], ['s', 21.6, 15.2, 'n']] },
      { k: 'free', h: [['nisha', 33.6, -2.0], ['uncle', 38.6, -2.0], ['imran', 44.4, -2.0]], breach: [30, 7], t: 'Open the three cells', say: 'p10c', en: [['g', 35.0, 3.6, 'w'], ['g', 41.8, 3.0, 'w'], ['h', 44.0, 4.4, 'w'], ['s', 43.0, -1.4, 's']] },
      { k: 'escort', to: [11.2, 11.4], r: 2.4, t: 'Bring all three to the helicopter', say: 'k10d', en: [['g', 26.0, 8.8, 'e', { w: 1 }], ['g', 14.0, 3.6, 'e'], ['g', 14.4, 15.6, 'e']], end: 'k10z' }] },
  { id: 11, place: 'fort', name: 'Lights out', aim: 'Kill the power, then copy the ransom list.', start: [19.6, 26.4, -.8], folk: ['meera2'], bonus: { k: 'flash', n: 2, t: 'Stun two men with one flashbang' }, light: { lamp: 1.2, acc: .2 },
    stages: [
      { k: 'clear', t: 'Clear the mess hall', say: 'k11a', en: [['g', 24.4, 24.6, 'n'], ['g', 28.0, 23.0, 'w'], ['s', 27.8, 20.6, 'w', { w: 5 }]] },
      { k: 'clear', breach: [30, 21], t: 'Cross the command room', say: 'p11b', en: [['g', 35.6, 18.8, 'w'], ['g', 38.0, 21.4, 'n'], ['h', 40.6, 14.0, 'w'], ['g', 35.6, 11.2, 's'], ['g', 44.0, 19.6, 'w', { w: 8 }]] },
      { k: 'do', p: [50.0, 1.0, -2.6], s: 3, t: 'Stop the generators', act: 'Shut it down', say: 'b11c', en: [['g', 53.4, 5.2, 'w'], ['g', 50.8, 5.4, 's'], ['s', 57.0, .4, 'w']], end: 'lampsOff' },
      { k: 'hold', at: [52.0, 13.4], r: 5.5, s: 48, t: 'Guard the server until the list is copied', say: 'p11d', waves: [[4, [['g', 44.4, 12.6, 'e'], ['g', 52.2, 6.4, 's']]], [17, [['s', 44.4, 15.4, 'e'], ['g', 44.0, 13.2, 'e']]], [30, [['h', 44.4, 14.0, 'e'], ['g', 53.0, 6.0, 's']]]] },
      { k: 'free', h: [['meera2', 24.2, 4.2]], breach: [24, 6], t: 'Free the engineer in the armoury', say: 'k11e', en: [['g', 22.0, 3.4, 's'], ['g', 26.4, 3.0, 's'], ['g', 24.0, 8.4, 'e']] },
      { k: 'escort', to: [11.2, 11.4], r: 2.4, t: 'Bring her to the helicopter', say: 'p11f', en: [['g', 13.4, 6.0, 'e'], ['h', 15.0, 13.4, 'e']], end: 'k11z' }] },
  { id: 12, place: 'fort', name: 'Count the people', aim: 'Pixel has been taken. Bichhoo is waiting for you.', start: [19.4, 8.0, -1.5708], folk: ['pixel'], bonus: { k: 'acc', n: 40, t: 'Hit with 40 of every 100 shots' }, light: { sun: .7, lamp: .95, acc: 1 },
    stages: [
      { k: 'clear', breach: [30, 9], t: 'Take the command room', say: 'k12a', en: [['g', 34.4, 14.2, 'n'], ['h', 38.4, 18.6, 'n'], ['g', 41.8, 14.6, 'w'], ['g', 36.0, 20.0, 'n'], ['s', 43.8, 21.0, 'w', { w: 7 }], ['g', 32.0, 21.4, 'n', { w: 10 }]] },
      { k: 'shield', who: 'ustad', h: 'pixel', at: [52.0, 25.2], breach: [46, 22], t: 'Face Bichhoo. Do not hit Pixel', say: 'u12b', en: [['h', 48.6, 27.4, 'w']], hits: 4 },
      { k: 'free', h: [['pixel', 0, 0]], t: 'Free Pixel', say: 'x12c' },
      { k: 'bomb', p: [50.4, .9, 23.4], s: 55, t: 'Stop the bomb he set under the fort', say: 'x12d' },
      { k: 'escort', to: [11.2, 11.4], r: 2.4, lim: 110, t: 'Get everyone to the helicopter', tip: 'race', say: 'k12e', fx: 'quake', en: [['g', 40.0, 12.6, 's'], ['g', 26.4, 7.4, 'e'], ['g', 13.6, 5.6, 'e'], ['s', 14.6, 14.4, 'e']], end: 'k12z' }] },
];
Object.assign(FOLK, { joseph2: { name: 'Joseph', job: 'a train driver on holiday', as: 'joseph' }, meera2: { name: 'Dr Rao', job: 'the engineer who built the fort’s alarms', as: 'nisha' } });
export const LOOK = k => FOLK[k] && FOLK[k].as || k;
// the endless drill: rooms where somebody can be held, and the way home
export const DRILL = {
  air: { home: [52.2, 4.5], start: [42.6, 4.6, 1.5708], rooms: ['hall', 'security', 'cafe', 'baggage', 'gate', 'office', 'power'] }, mahal: { home: [20, 30.4], start: [20, 31.4, 0], rooms: ['court', 'darbar', 'kitchen', 'music', 'bride', 'treasury', 'guest', 'pantry'] },
  metro: { home: [2.6, 23.4], start: [3.0, 23.4, -1.5708], rooms: ['hall', 'platform', 'staff', 'switch', 'store', 'control'] }, fort: { home: [11.2, 11.4], start: [11.4, 13.0, -1.2], rooms: ['guard', 'armoury', 'cells', 'hub', 'server', 'gen', 'mess', 'office'] },
};
