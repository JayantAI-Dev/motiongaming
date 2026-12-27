// The story, the twelve waters' days, the fish and the rods. All the numbers that decide how hard it is live here.
export { PLACES, PLACE_ORDER } from './places.js?v=1';
// kg: usual weights; k: kilos of a one metre fish; lure: 0 surface, 1 middle, 2 bottom; likes: how the lure should move;
// pull: how strong for its size; tire: how fast it gives up; acts: what it does in a fight and how often
export const FISH = {
  rohu: { name: 'Rohu', kg: [1.2, 6], k: 13, lure: 1, likes: 'steady', pull: .55, tire: 1.25, nib: 0, acts: { side: 3, run: 1, dive: 1 }, note: 'Follows anything that swims slow and steady.' },
  catla: { name: 'Catla', kg: [3, 13], k: 17, lure: 1, likes: 'still', pull: .72, tire: 1.05, nib: 1, acts: { side: 2, dive: 2, run: 1 }, note: 'Big head, big doubts. Let the lure hang still.' },
  murrel: { name: 'Murrel', kg: [1.5, 7], k: 9, lure: 0, likes: 'hop', pull: .66, tire: 1.1, nib: 0, acts: { side: 3, dive: 2, jump: 2 }, note: 'Breathes air and hunts frogs. Hop the lure.' },
  mahseer: { name: 'Golden mahseer', kg: [4, 22], k: 12, lure: 1, likes: 'dart', pull: .92, tire: .9, nib: 0, acts: { run: 3, side: 3, jump: 1 }, note: 'The tiger of the river. Twitch while you reel.' },
  trevally: { name: 'Giant trevally', kg: [6, 34], k: 20, lure: 0, likes: 'dart', pull: 1.02, tire: .92, nib: 0, acts: { run: 3, side: 3, dive: 2 }, note: 'A bully. Make the lure panic.' },
  barracuda: { name: 'Barracuda', kg: [4, 19], k: 7.4, lure: 1, likes: 'steady', pull: .82, tire: 1.1, nib: 0, acts: { run: 2, side: 2, jump: 2 }, note: 'All teeth. Hits a fast, straight lure.' },
  sailfish: { name: 'Sailfish', kg: [22, 52], k: 3.4, lure: 0, likes: 'steady', pull: .98, tire: .85, nib: 1, acts: { jump: 4, run: 3, side: 1 }, note: 'The fastest fish there is. Bow when it leaps.' },
  marlin: { name: 'Black marlin', kg: [160, 420], k: 7.4, lure: 0, likes: 'dart', pull: 1.2, tire: .7, nib: 0, acts: { run: 4, jump: 3, side: 2 }, note: 'It does not run from the boat. It takes the boat.' },
  wallago: { name: 'Wallago', kg: [5, 24], k: 7.6, lure: 2, likes: 'still', pull: .84, tire: 1, nib: 2, acts: { dive: 3, side: 2, run: 1 }, note: 'Tastes twice before it bites. Wait for the big pull.' },
  goonch: { name: 'Goonch', kg: [18, 95], k: 11, lure: 2, likes: 'hop', pull: 1.08, tire: .8, nib: 1, acts: { sulk: 3, dive: 3, side: 1 }, note: 'Lies on the bottom like a rock. Pump the rod.' },
  raja: { name: 'Raja', kg: [60, 80], k: 10.5, lure: 1, likes: 'dart', pull: 1.15, tire: .70, nib: 0, acts: { run: 3, side: 3, jump: 2, dive: 1, sulk: 1 }, note: 'The golden king. Dadi\'s fish.' },
};
export const BOOK = Object.keys(FISH);
export const metres = (sp, kg) => (kg / FISH[sp].k) ** (1 / 3);
export const LURES = [{ name: 'Frog', sub: 'Stays on top' }, { name: 'Spoon', sub: 'Swims in the middle' }, { name: 'Jig', sub: 'Sinks to the bottom' }];
export const LIKES = { still: ['Let it hang', 'Do nothing'], steady: ['Slow and steady', 'Hold the reel'], hop: ['Hop, hop', 'Twitch, no reel'], dart: ['Dart and run', 'Reel and twitch'] };
// str: how much pull the line takes, reel: metres a second, cast: how far; look = [blank, grip, bindings, length]
export const RODS = [
  { name: 'Dadi\'s bamboo', need: 0, str: 1, reel: 1, cast: 27, look: ['#c89a4a', '#6a3a18', '#d8452c', 2.5], note: 'Cut from the lake bank forty years ago.' },
  { name: 'Brass and cane', need: 6, str: 1.14, reel: 1.1, cast: 31, look: ['#8a4a22', '#2a1c14', '#e8b84a', 2.6], note: 'Bends more, breaks less.' },
  { name: 'River glass', need: 13, str: 1.3, reel: 1.2, cast: 35, look: ['#1d7a78', '#1c1c20', '#f2ead4', 2.7], note: 'Ira\'s spare. Throws a long way.' },
  { name: 'Deep blue', need: 21, str: 1.48, reel: 1.32, cast: 39, look: ['#1c3c9a', '#20242c', '#ff8a3a', 2.6], note: 'Built for fish that tow boats.' },
  { name: 'The king\'s rod', need: 30, str: 1.7, reel: 1.45, cast: 43, look: ['#d8a030', '#5a1420', '#fff0c0', 2.8], note: 'Gold thread, old wood, no excuses.' },
];
// goal: count n | boss | beat (rival's kilos); mission and third star are checked in game.js by their id
export const LEVELS = [
  { place: 'lake', name: 'First light', sp: { rohu: 4, catla: 1 }, kg: .8, goal: { t: 'count', n: 2 }, m2: ['perfect', 1, 'Strike within a blink once'], m3: ['big', 3.5, 'Land one over 3.5 kg'], teach: 1, lure: 1 },
  { place: 'lake', name: 'Ira\'s survey', sp: { rohu: 3, catla: 3, murrel: 3 }, kg: .9, goal: { t: 'count', n: 3 }, time: 150, m2: ['kinds', 3, 'Three different kinds'], m3: ['spot', 3, 'Drop three casts right on the ring'], lure: 1 },
  { place: 'lake', name: 'The ghost in the lotus', boss: 'murrel', bname: 'Bhoot', bkg: 26, goal: { t: 'boss' }, m2: ['nosnag', 0, 'Keep Bhoot out of the lotus'], m3: ['fast', 70, 'Win the fight in 70 seconds'], lure: 0 },
  { place: 'gorge', name: 'Snow water', sp: { mahseer: 1 }, kg: .75, goal: { t: 'count', n: 2 }, m2: ['spot', 2, 'Drop two casts right on the ring'], m3: ['big', 13, 'Land one over 13 kg'], lure: 1 },
  { place: 'gorge', name: 'White rapids', sp: { mahseer: 1 }, kg: .95, snag: 1.6, goal: { t: 'count', n: 3 }, time: 200, m2: ['nosnag', 0, 'Never touch the rocks'], m3: ['perfect', 2, 'Strike within a blink twice'], lure: 1 },
  { place: 'gorge', name: 'The captain\'s contest', sp: { mahseer: 1 }, kg: 1.1, goal: { t: 'beat', rival: [[34, 8], [78, 11], [120, 7], [158, 14]] }, time: 190, m2: ['big', 18, 'Land one over 18 kg'], m3: ['by', 10, 'Win by 10 kg'], lure: 1 },
  { place: 'sea', name: 'Under the birds', sp: { trevally: 3, barracuda: 3 }, kg: .8, frenzy: 1, goal: { t: 'count', n: 4 }, time: 195, m2: ['kinds', 2, 'Both kinds of hunter'], m3: ['total', 60, '60 kg in all'], lure: 0 },
  { place: 'sea', name: 'The blue sail', sp: { sailfish: 1 }, kg: 1, goal: { t: 'count', n: 2 }, m2: ['bow', 3, 'Bow to three leaps'], m3: ['big', 40, 'Land one over 40 kg'], lure: 0 },
  { place: 'sea', name: 'Toofan', boss: 'marlin', bname: 'Toofan', bkg: 380, tow: 1, goal: { t: 'boss' }, m2: ['bow', 2, 'Bow to two leaps'], m3: ['line', .5, 'Finish with half the line unhurt'], lure: 0 },
  { place: 'night', name: 'By feel alone', sp: { wallago: 1 }, kg: .9, dark: 1, goal: { t: 'count', n: 3 }, m2: ['patient', 0, 'Never strike too early'], m3: ['total', 38, '38 kg in all'], lure: 2 },
  { place: 'night', name: 'Kaal', boss: 'goonch', bname: 'Kaal', bkg: 112, goal: { t: 'boss' }, m2: ['nosnag', 0, 'Keep Kaal off the rocks'], m3: ['fast', 95, 'Win the fight in 95 seconds'], lure: 2 },
  { place: 'night', name: 'Raja', boss: 'raja', bname: 'Raja', bkg: 78, last: 1, goal: { t: 'boss' }, m2: ['perfect', 1, 'Strike within a blink'], m3: ['line', .4, 'Finish with 40% of the line unhurt'], lure: 1 },
];
export const OPEN = { lake: { sp: { rohu: 3, catla: 3, murrel: 3 } }, gorge: { sp: { mahseer: 1 } }, sea: { sp: { trevally: 4, barracuda: 4, sailfish: 2, marlin: .5 }, frenzy: 1 }, night: { sp: { wallago: 3, goonch: 2 } } };
// who speaks before (a) and after (b) each day
export const STORY = [
  { a: [['ira', 'You are Bansi? I am Dr. Ira. I count fish. The captain says the giants are all gone, so he wants to bring his net boats in.'], ['bansi', 'My Dadi hooked one as long as this jetty. Nobody believed her.'], ['ira', 'Then show me. Catch, measure, let go. Start small. Two fish.']], b: [['ira', 'Both back in the water, both healthy. Good hands.']] },
  { a: [['ira', 'I need three fish before the sun gets high. Different kinds like different things.'], ['dadi', 'Rohu likes a slow swimmer. Catla likes laziness. Murrel likes a frog that is having a bad day.']], b: [['ira', 'Three in one morning. This lake is not dead at all.']] },
  { a: [['dadi', 'Under the lotus lives Bhoot. He comes up to breathe, like a person. When you see bubbles, be ready.'], ['bansi', 'And if he goes into the lotus?'], ['dadi', 'Then you say goodbye to your line. Turn his head.']], b: [['bansi', 'Dadi. He looked at me.'], ['dadi', 'Of course he did. He was measuring you too.']] },
  { a: [['dhanraj', 'A boy, a stick and a lady with a tape. I have sonar, son. There is nothing big in this river.'], ['ira', 'The mahseer sits where fast water meets slow. Cast to the rings.']], b: [['ira', 'Look at those scales. Each one is as big as a biscuit.']] },
  { a: [['bansi', 'The water is louder today.'], ['ira', 'Rapids. If a fish gets behind a rock, the rock wins. Pull it the other way, early.']], b: [['ira', 'Three from the white water. The captain has stopped laughing.']] },
  { a: [['dhanraj', 'Let us settle it. Three minutes. Most kilos wins. If I win, the nets go in tomorrow.'], ['bansi', 'And if I win, you put the sonar away.']], b: [['dhanraj', 'Lucky. Rivers are small. Come out to sea and say that again.']] },
  { a: [['ira', 'See the birds? Small fish below, big ones below that. When the water boils, throw into it.']], b: [['bansi', 'My arms are not my arms any more.'], ['ira', 'Rest them. Tomorrow is worse.']] },
  { a: [['dadi', 'When a sailfish jumps, lower your rod. We say you must bow to it.'], ['bansi', 'Is that manners or fishing?'], ['dadi', 'Both.']], b: [['ira', 'It crossed the whole bay before I could start my stopwatch.']] },
  { a: [['dhanraj', 'Toofan broke my winch and took my anchor. You have a wooden boat.'], ['bansi', 'Then it cannot pull anything off it.'], ['ira', 'It will pull us. Let it. Everybody gets tired.']], b: [['dhanraj', '...I have been out here thirty years. I never saw him. Only the holes he left.']] },
  { a: [['ira', 'No moon under the trees. You will see almost nothing.'], ['dadi', 'Good. The rod will tell you. Small taps are only questions. Wait for the answer.']], b: [['ira', 'You did not look at the water once.']] },
  { a: [['dadi', 'Kaal does not run. He sits down. He has all night, so you lift him, a little at a time.']], b: [['ira', 'One hundred and twelve kilos. He was here before the temple steps.'], ['dhanraj', 'I have called the net boats back. Go and find the last one, boy.']] },
  { a: [['dadi', 'Forty years ago I had him for one hour, right here. Then I was frightened, and I pulled too hard.'], ['bansi', 'What should I do?'], ['dadi', 'When he runs, let him. When he rests, do not. And do not be frightened. He is only a king.']], b: [['dadi', 'There he is. He got old too.'], ['ira', 'Seventy-eight kilos, alive and swimming. The four waters are closed to nets from today.'], ['bansi', 'Go home, Raja. She only wanted to say hello.']] },
];
export const RAMBLE = ['Every fish goes back. That is the whole point.', 'The best cast lands where the ring is, not where you wish it was.', 'A line sings before it snaps. Listen to it.'];
