// The story: 12 shootouts on 4 grounds.
//  D = penalty spot to goal line, gw/gh = goal size, all in metres. ai: how the striker shoots.
//  T = seconds in the air for an ordinary shot, wide = how close to the posts (0..1), mix = shot habits,
//  lie = how often the eyes look the wrong way, reb = chance they pounce on a loose ball
export const PLACES = {
  lane: { gnd: '#8c3c20', name: 'Mango Lane', sub: 'Goa · the red ground behind the bakery', D: 8, gw: 5.0, gh: 2.1, post: 'pipe', exp: .1, env: .95, key: ['#ffc487', 3.2, [-7.8, 3.8, -1.2]], shade: .50, fill: ['#bcd2ff', .35], watch: ['tino', 'savio'], crowd: 0 },
  beach: { gnd: '#a9663f', name: 'Palmar Beach', sub: 'Low tide, sun going down', D: 8.5, gw: 5.4, gh: 2.1, post: 'bamboo', exp: .15, env: 1.15, key: ['#ffab6a', 2.6, [1.6, 2.6, -11]], shade: .34, fill: ['#ffd9c0', .75], watch: ['tino', 'savio'], crowd: 0 },
  town: { gnd: '#5b5548', name: 'Municipal Ground', sub: 'Semi-final week · raining sideways', D: 10, gw: 6.4, gh: 2.3, post: 'white', exp: .35, env: 1.0, key: ['#e6efff', 2.8, [-5, 8, -5]], shade: .42, fill: ['#8fb0e0', .55], watch: ['tino', 'savio'], crowd: .6, rain: 1 },
  cup: { gnd: '#35602f', name: 'The Monsoon Cup Final', sub: '40,000 people and one old man', D: 11, gw: 7.32, gh: 2.44, post: 'white', exp: .05, env: 1.0, key: ['#f7faff', 2.9, [4, 9, -5]], shade: .36, fill: ['#b9d0ff', .5], watch: ['tino', 'savio'], crowd: 1 },
};
export const PLACE_ORDER = ['lane', 'beach', 'town', 'cup'];
export const WHO = { lia: 'Lia', tino: 'Avô Tino', savio: 'Savio', pinto: 'Pinto', agnes: 'Miss Agnes', dodo: 'Dodo', zelia: 'Zelia', bosco: 'Captain Bosco', ishaan: 'Ishaan', tomba: 'Tomba', zara: 'Zara Sheikh', arjun: 'Arjun Rathod', kiara: 'Kiara Lobo', rocky: 'Rocky D’Mello' };
const L = (id, place, who, team, n, allow, ai, mission, say, tip, win) => ({ id, place, who, team, n, allow, ai, mission, say, tip, win });
export const LEVELS = [
  L(1, 'lane', 'savio', 'Practice', 5, 3, { T: 1.12, wide: .45, mix: { place: 6, low: 2 }, lie: 0, reb: 0 }, { k: 'catch', n: 1, t: 'Catch one ball cleanly' }, ['savio', 'Our keeper hurt his arm, Lia, and you were the last one to say “not me”. So you’re in goal! Don’t worry. I’ll shoot nicely.'], 'swipe', ['savio', 'Wait. You’re actually good at this?']),
  L(2, 'lane', 'pinto', 'Bakery Boys', 5, 3, { T: .98, wide: .55, mix: { power: 6, place: 3 }, lie: 0, reb: 0 }, { k: 'save', n: 3, t: 'Save 3 shots' }, ['pinto', 'I carry flour sacks all morning. When I kick a ball it stays kicked. Today’s prize is warm bread.'], 'hips', ['pinto', 'Take the bread. Take two.']),
  L(3, 'lane', 'agnes', 'St Anne’s Staff', 5, 2, { T: 1.0, wide: .85, mix: { place: 6, low: 4 }, lie: 0, reb: 0 }, { k: 'dive', n: 1, t: 'Hold on to the ball in a full dive' }, ['agnes', 'I teach geometry, child. The corner of a goal is a right angle, and I never miss a right angle.'], null, ['agnes', 'Full marks. Now stretch properly before the next one.']),
  L(4, 'beach', 'dodo', 'Palmar Lifeguards', 5, 3, { T: .95, wide: .7, mix: { chip: 4, place: 4, power: 2 }, lie: 0, reb: 0 }, { k: 'chip', n: 1, t: 'Save a chip' }, ['dodo', 'Keepers always dive early. So I just lift it slowly down the middle. Too easy, no?'], 'chip', ['dodo', 'You waited for me. Nobody waits for me.']),
  L(5, 'beach', 'zelia', 'Palmar Surf Club', 5, 2, { T: 1.0, wide: .8, mix: { curl: 8, place: 2 }, lie: 0, reb: 0 }, { k: 'curl', n: 2, t: 'Save 2 curling shots' }, ['zelia', 'The wind comes off the sea at six. I let the ball borrow a little of it. Watch where it ends, not where it starts.'], 'curl', ['zelia', 'You read the wind. Come surfing sometime.']),
  L(6, 'beach', 'bosco', 'Fisherfolk United', 5, 2, { T: .80, wide: .7, mix: { power: 8, low: 3 }, lie: 0, reb: .85 }, { k: 'reb', n: 1, t: 'Save the shot, then the rebound' }, ['bosco', 'Thirty years I pull nets. Today I break one. If you drop the ball, girl, I am coming for it.'], 'reb', ['bosco', 'Ha! Hands like an anchor. You’re in the Cup now. Go.']),
  L(7, 'town', 'ishaan', 'Panjim Pinks', 5, 2, { T: .90, wide: .8, mix: { stut: 6, place: 3, chip: 1 }, lie: .2, reb: 0 }, { k: 'row', n: 3, t: 'Save 3 in a row' }, ['ishaan', 'Rain stopped the match again, so it’s penalties again. I do a small dance in the run-up. Please enjoy it.'], 'stut', ['ishaan', 'You didn’t even look at my dance.']),
  L(8, 'town', 'tomba', 'Loktak FC', 5, 2, { T: .86, wide: .8, mix: { low: 5, power: 4, curl: 2 }, lie: .1, reb: .85 }, { k: 'catch', n: 2, t: 'Catch 2 cleanly, so no rebound' }, ['tomba', 'We came three days by train from Manipur. I will not go home over one save. I always get a second kick.'], null, ['tomba', 'Good. If I lose, I want to lose to that.']),
  L(9, 'town', 'zara', 'Capital Comets', 5, 2, { T: .84, wide: .9, mix: { place: 6, curl: 3, chip: 2 }, lie: .85, reb: 0 }, { k: 'row', n: 3, t: 'Save 3 in a row' }, ['zara', 'I’ll tell you exactly where I’m shooting. I’m going to look right at it. Trust me.'], 'lie', ['zara', 'You watched my hips. Who taught you that?']),
  L(10, 'cup', 'arjun', 'Deccan Tigers', 5, 2, { T: .84, wide: .75, mix: { knuck: 7, power: 3 }, lie: .3, reb: .2 }, { k: 'save', n: 4, t: 'Save 4 shots' }, ['arjun', 'I hit it dead in the middle so it doesn’t spin. Even I don’t know where it goes. Good luck to both of us.'], 'knuck', ['arjun', 'My own ball betrayed me. Well kept.']),
  L(11, 'cup', 'kiara', 'Bombay Harbour', 5, 1, { T: .85, wide: .9, mix: { curl: 4, place: 4, power: 3, stut: 2 }, lie: .45, reb: .3 }, { k: 'dive', n: 2, t: 'Make 2 diving catches' }, ['kiara', 'I’ve watched every shot you’ve saved this month. All forty-one. You lean left when you’re nervous.'], null, ['kiara', 'Forty-two. I should have watched one more.']),
  L(12, 'cup', 'rocky', 'Royal Goa', 5, 1, { T: .82, wide: .9, mix: { power: 5, curl: 3, knuck: 2, stut: 2, low: 2 }, lie: .5, reb: .35, last: 'chip' }, { k: 'chip', n: 1, t: 'Save the last kick' }, ['tino', 'In 1988 I stood right there. Last kick of the final. I was so sure, I dived. The ball went down the middle, slowly. Lia, when it matters most, wait.'], null, ['tino', 'You waited. Thirty-eight years, and somebody finally waited. Give me back my gloves. No. Keep them.']),
];
// what a rookie needs to know, once each
export const TIPS = {
  swipe: ['Dive!', 'Swipe towards the ball. A long swipe is a full stretch, a short one is a step.', 'Go when the ball leaves the boot. Too early and you are on the ground, too late and it is in the net.'],
  mouse: ['Dive!', 'Your gloves follow the mouse. Move them to where the ball is going to arrive.', 'They need a moment to get there, so go when the ball leaves the boot.'],
  tilt: ['Dive!', 'Lean the phone left or right to dive. Tip the top away from you to go low, towards you to go high.', 'Swiping still works too.'],
  phone: ['Dive!', 'Hold the phone in both hands like a ball at your chest. Lean it, and yourself, to the side you want to dive.', 'Raise it for high balls, dip it for low ones. It buzzes when you make a save.'],
  cam: ['Dive!', 'Your hands are the gloves. Reach out to the ball, up high or down low.', 'Lean your whole body for the corners.'],
  hips: ['Read the hips', 'Watch the striker during the run-up. The body turns towards the corner they have picked.', 'Start leaning before the kick and you save half a second.'],
  chip: ['Don’t fall for the chip', 'Some shots are slow and go down the middle. If you have already dived, it floats past you.', 'Wait until you see it.'],
  curl: ['It bends', 'A curling ball starts at one spot and ends at another. Watch the trail and go where it is bending to.', ''],
  reb: ['It isn’t over', 'Pushed the ball back into play? The striker runs in for a second kick. Get back to the middle quickly.', ''],
  stut: ['The stutter', 'He stops in the middle of the run-up and hopes you dive. Watch the ball, not the feet.', ''],
  lie: ['Eyes lie', 'She looks at one corner and shoots at the other. Hips can’t lie.', ''],
  knuck: ['The wobble', 'A ball with no spin swerves twice. Keep your gloves moving until the very end.', ''],
};
// gloves: grip = how far from the palm still counts, reach = speed of the dive
export const GLOVES = [
  { id: 'tino', name: 'Tino’s 1988', note: 'Old leather, one lucky stitch.', stars: 0, grip: 1, speed: 1, focus: 1 },
  { id: 'mango', name: 'Mango Lane', note: 'Softer palms. Catches more.', stars: 6, grip: 1.12, speed: 1, focus: 1 },
  { id: 'tide', name: 'Tide', note: 'Light. Dives faster.', stars: 13, grip: 1.04, speed: 1.10, focus: 1 },
  { id: 'storm', name: 'Storm', note: 'Focus fills twice as fast.', stars: 21, grip: 1.08, speed: 1.05, focus: 2 },
  { id: 'gold', name: 'No. 1', note: 'A bit of everything.', stars: 30, grip: 1.15, speed: 1.12, focus: 1.5 },
];
