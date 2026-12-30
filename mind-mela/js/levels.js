// The fair: its places, people, stalls and the twelve nights of the story.
// d is difficulty, 0 (first try) to 1 (as hard as a stall gets).
export const PLACES = {
  rann: { name: 'The White Desert', sub: 'Where the fair stands at full moon', exp: .55, env: 1.0, key: ['#ffd9a8', 2.6, [-1.4, 2.6, 1.9]], rim: ['#8f9cff', 1.6], shade: .55, air: '#ffcf8f', tune: 0 },
  bazaar: { name: 'Lantern Lane', sub: 'A hundred lamps and a lot of noise', exp: .40, env: 1.15, key: ['#ffc98f', 2.9, [-1.2, 2.6, 1.9]], rim: ['#ff8fb8', 1.4], shade: .55, air: '#ffb870', tune: 1 },
  mirror: { name: 'The Mirror Tent', sub: 'Every wall is watching you', exp: .25, env: 1.05, key: ['#ffd6a0', 2.8, [-1.2, 2.8, 1.8]], rim: ['#7fe0d4', 1.2], shade: .5, air: '#ffd98f', tune: 2 },
  fog: { name: 'The Forgotten Edge', sub: 'Here the signs have gone blank', exp: .75, env: .95, key: ['#cfc2ff', 2.2, [-1.3, 2.6, 1.9]], rim: ['#a58bff', 2.0], shade: .5, air: '#b7a6ff', tune: 3 },
};
export const PLACE_ORDER = ['rann', 'bazaar', 'mirror', 'fog'];
export const WHO = { tara: 'Tara', naani: 'Naani', gulab: 'Ustad Gulab', rani: 'Rani Bai', moti: 'Seth Moti', billu: 'Billu', bhool: 'Bhool' };
export const CATS = { memory: ['Memory', '#ff5f9a'], focus: ['Focus', '#ffb52e'], maths: ['Quick maths', '#2bd0c0'], reaction: ['Reaction', '#a88bff'] };
export const STALLS = {
  cups: { name: 'Three Cups', cat: 'focus', host: 'gulab', how: 'Watch the cup with the ruby. When the cups stop, point to it.' },
  puppets: { name: 'Odd Puppet Out', cat: 'focus', host: 'billu', how: 'The puppets all dance the same dance, except one. Point to the odd one.' },
  bells: { name: 'Bell Song', cat: 'memory', host: 'rani', how: 'Listen to the bells, then ring them back in the same order.' },
  shawl: { name: 'Mirror Shawl', cat: 'memory', host: 'naani', how: 'Some mirrors light up. When they go dark, touch the same ones.' },
  scale: { name: 'Moti’s Scale', cat: 'maths', host: 'moti', how: 'Which side is heavier? Work out both sums and pick left or right. Three weighings in a row.' },
  lanterns: { name: 'Sky Lanterns', cat: 'maths', host: 'rani', how: 'Pick lanterns that add up to the number on the slate. Pick one again to put it back.' },
  balloons: { name: 'Balloon Burst', cat: 'reaction', host: 'billu', how: 'Read the rule, then burst only the balloons that match it before they fly away.' },
  genie: { name: 'Genie’s Lamp', cat: 'reaction', host: 'gulab', how: 'Wait for the blue genie, then react at once. Do nothing for any other smoke.' },
};
export const STALL_ORDER = ['cups', 'puppets', 'bells', 'shawl', 'scale', 'lanterns', 'balloons', 'genie'];
const run = (id, a, b, n) => Array.from({ length: n }, (_, i) => [id, n < 2 ? a : a + (b - a) * i / (n - 1)]);
// two or more stalls, taking turns in blocks of two
const mixd = (ids, a, b, n) => Array.from({ length: n }, (_, i) => [ids[Math.floor(i / 2) % ids.length], a + (b - a) * i / (n - 1)]);
export const LEVELS = [
  { id: 1, place: 'rann', who: 'gulab', title: 'The first lamp', seq: run('cups', .0, .30, 6), need: 4, mission: { k: 'row', n: 3, t: 'Get 3 right in a row' },
    say: ['naani', 'Tara, this fair stands only while somebody remembers it. Tonight the lamps are out and I… what do we call this stall, beta?'], win: ['naani', 'Three Cups! Of course. Your grandfather lost his watch at this table.'] },
  { id: 2, place: 'rann', who: 'billu', title: 'Blue ones only', seq: run('balloons', .0, .35, 6), need: 4, mission: { k: 'clean', n: 2, t: 'Clear 2 rounds without a wrong burst' },
    say: ['billu', 'A man in a mask walked past and I forgot my own rules. You read them out, Tara. I’ll blow up the balloons.'], win: ['billu', 'That’s it! And the red ones are for birthdays. It’s all coming back.'] },
  { id: 3, place: 'rann', who: 'rani', title: 'The bell song', seq: run('bells', .0, .36, 7), need: 5, mission: { k: 'row', n: 4, t: 'Get 4 right in a row' },
    say: ['rani', 'My mother’s song opens Lantern Lane. I have the first few notes. After that, nothing. Will you ring them back to me?'], win: ['rani', 'You have her ear, Tara. Look, the lane is lighting up.'] },
  { id: 4, place: 'bazaar', who: 'moti', title: 'An honest scale', seq: run('scale', .0, .40, 6), need: 4, mission: { k: 'fast', n: 2, s: 9, t: 'Finish 2 rounds in under 9 seconds' },
    say: ['moti', 'Thirty years I never needed to write a sum down. Now I look at five and three and see two strangers. Help me weigh, quickly!'], win: ['moti', 'Five and three, my old friends! Take a laddoo. Take two.'] },
  { id: 5, place: 'bazaar', who: 'billu', title: 'One puppet too many', seq: run('puppets', .05, .5, 7), need: 5, mission: { k: 'fast', n: 3, s: 3, t: 'Spot 3 of them in under 3 seconds' },
    say: ['billu', 'Someone slipped a puppet of his own into my show. It dances almost right. Almost.'], win: ['billu', 'Got him. There’s a name sewn in his collar, but it’s been unpicked.'] },
  { id: 6, place: 'bazaar', who: 'gulab', title: 'Smoke and paper', seq: mixd(['genie', 'lanterns'], .1, .5, 8), need: 6, mission: { k: 'ms', n: 1, s: 380, t: 'Catch the genie in under 380 ms' },
    say: ['gulab', 'The masked one is called Bhool. He takes what people forget, and helps them forget more. He hates two things: quick hands and sky lanterns.'], win: ['gulab', 'Ha! Did you see him run? He dropped the key to the Mirror Tent.'] },
  { id: 7, place: 'mirror', who: 'naani', title: 'Naani’s shawl', seq: run('shawl', .1, .62, 7), need: 5, mission: { k: 'row', n: 4, t: 'Get 4 right in a row' },
    say: ['naani', 'I sewed a mirror on this shawl for every person who ever kept a stall here. One of them stays dark. Who was it?'], win: ['naani', 'So many faces came back. Only that one mirror is still dark.'] },
  { id: 8, place: 'mirror', who: 'moti', title: 'Rubies and rice', seq: mixd(['cups', 'scale'], .35, .68, 8), need: 6, mission: { k: 'row', n: 5, t: 'Get 5 right in a row' },
    say: ['moti', 'I weigh, Gulab shuffles, and whoever slips pays for the tea. Keep up with both of us.'], win: ['gulab', 'You beat two old cheats at once. Moti is paying.'] },
  { id: 9, place: 'mirror', who: 'rani', title: 'Bells and balloons', seq: mixd(['bells', 'balloons'], .4, .72, 8), need: 6, mission: { k: 'all', id: 'bells', t: 'Get every bell song right' },
    say: ['rani', 'Every bell you ring back, he forgets to steal. Billu’s balloons will try to pull your eyes away. Don’t let them.'], win: ['rani', 'He was listening at the back. I think he was humming along.'] },
  { id: 10, place: 'fog', who: 'billu', title: 'Out in the fog', seq: mixd(['puppets', 'lanterns'], .5, .82, 8), need: 6, mission: { k: 'fast', n: 3, s: 5, t: 'Finish 3 rounds in under 5 seconds' },
    say: ['billu', 'This is as far as the fair goes. Past here the signs are blank. Is that a cart over there, with its lamp still on?'], win: ['tara', 'Someone kept that lamp burning all these years. Someone is waiting to be asked.'] },
  { id: 11, place: 'fog', who: 'bhool', title: 'The masked man', seq: mixd(['genie', 'shawl', 'cups'], .6, .9, 9), need: 7, mission: { k: 'ms', n: 2, s: 340, t: 'Catch the genie twice in under 340 ms' },
    say: ['bhool', 'You remember so much, little one. Do you remember me? No. Nobody does. So why should I leave them anything?'], win: ['bhool', 'You play like someone who used to stand at my cart. One last night, then. All eight stalls.'] },
  { id: 12, place: 'fog', who: 'bhool', title: 'What was his name?', seq: STALL_ORDER.map((s, i) => [s, .62 + .28 * i / 7]).concat([['shawl', .95]]), need: 7, mission: { k: 'row', n: 6, t: 'Get 6 right in a row' },
    say: ['bhool', 'Light seven lamps and the fair is yours. Fail, and by morning this is only salt.'], win: ['tara', 'I remember the dark mirror. It’s Bholu! You sold kulfi shaped like the moon.'],
    end: ['naani', 'Bholu. We never put your name on the sign. Come and sit, it’s your fair too.'] },
];
export const TIPS = {
  touch: ['Tap to answer', 'Tap the cup, bell, mirror or puppet you want. On the genie’s lamp, tap anywhere or shake the phone.'],
  tilt: ['Tilt to point', 'Lean the phone and the little light moves. Tap anywhere to pick what it is on. Lean left or right to weigh, and shake for the genie.'],
  mouse: ['Point and click', 'Click what you want to pick. The arrow keys and Space work too.'],
  phone: ['The phone is your wand', 'Point it at the screen to move your light and tap the phone to pick. Lean it to weigh, shake it for the genie.'],
  cam: ['Play with your hand', 'Raise one hand to move the light and hold it still on something to pick it. Lean your hand to one side to weigh. For the genie, throw your hand up.'],
};
