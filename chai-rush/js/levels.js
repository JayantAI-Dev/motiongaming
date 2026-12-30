// The story: 12 shifts at 4 places, who comes to the stall, and the kettles you can win.
export const PLACES = {
  chowk: { name: 'Peru Chowk', sub: 'The old crossing, 8 in the morning', exp: .3, env: 0.62, key: ['#ffe2b4', 3.6, [-2.2, 3.4, 3.0]], fill: ['#dfeaf5', '#8a6a48', 0.3], rim: ['#ffdca8', 2.2], steam: '#fff4e4', who: ['salim', 'zoya', 'iyer', 'kabir', 'maushi', 'pawar', 'meena', 'bhola'] },
  station: { name: 'Chandrapeth Junction', sub: 'Platform 1, when the lamps come on', exp: .45, env: 0.65, key: ['#ffd6a2', 3.2, [1.4, 3.2, 2.2]], fill: ['#cdd6ff', '#6a4a34', 0.3], rim: ['#ffb066', 2.2], steam: '#ffe9d2', who: ['bhola', 'meena', 'dev', 'iyer', 'kabir', 'rhea', 'pawar', 'zoya'] },
  ghat: { name: 'Tiger Ghat', sub: 'A wet hill road above the clouds', exp: .35, env: 0.7, key: ['#fff1d6', 2.5, [-1.6, 3.4, 2.6]], fill: ['#dbe8ec', '#5a6a54', 0.35], rim: ['#e6f2ff', 1.6], steam: '#f4f8f8', who: ['dev', 'zoya', 'salim', 'rhea', 'kabir', 'meena', 'iyer', 'maushi'] },
  mela: { name: 'The Chai Mela', sub: 'One night, one Golden Kettle', exp: .55, env: 0.8, key: ['#ffc98a', 3.6, [1.2, 3.0, 2.4]], fill: ['#8a7cff', '#5a2f2a', 0.3], rim: ['#ff9ad0', 2.6], steam: '#ffe0bc', who: ['rhea', 'salim', 'maushi', 'dev', 'pawar', 'zoya', 'bhola', 'sethi'] },
};
export const PLACE_ORDER = ['chowk', 'station', 'ghat', 'mela'];
// like: what they usually ask for. pat: how long they wait compared with others. pay: how well they pay
export const CAST = {
  tara: { name: 'Tara' }, maushi: { name: 'Shanta Maushi', like: { full: 2, masala: 2 }, pat: 1.15, pay: 1 },
  salim: { name: 'Salim', like: { cut: 4, masala: 1 }, pat: .85, pay: 1 }, pawar: { name: 'Constable Pawar', like: { full: 3, masala: 1 }, pat: .75, pay: 2, vip: 1 },
  iyer: { name: 'Professor Iyer', like: { full: 3, long: 1 }, pat: 1.4, pay: 1 }, zoya: { name: 'Zoya', like: { cut: 3, long: 1 }, pat: 1, pay: 1, more: 1 },
  kabir: { name: 'Kabir', like: { cut: 4 }, pat: 1, pay: 1, more: 1 }, bhola: { name: 'Bhola', like: { cut: 4, full: 1 }, pat: .95, pay: 1, more: 1 },
  rhea: { name: 'Rhea', like: { long: 5 }, pat: 1.05, pay: 1.2 }, meena: { name: 'Meena', like: { cut: 2, full: 2 }, pat: .8, pay: 1.2 },
  dev: { name: 'Dev', like: { masala: 4, full: 1 }, pat: 1.1, pay: 1.2 }, sethi: { name: 'Mr. Sethi', like: { full: 1 }, pat: .7, pay: 1.5, vip: 1 },
};
// line: where the chai must reach. pay: rupees
export const KINDS = {
  cut: { name: 'Cutting', line: .52, pay: 10 }, full: { name: 'Full', line: .84, pay: 15 },
  masala: { name: 'Masala', line: .74, pay: 20, mix: 1 }, long: { name: 'Long pour', line: .70, pay: 22, froth: .5 },
};
/* mix = how often each kind comes, max = glasses in one order, gap = seconds between customers, pat = seconds they wait,
   rush = moments (seconds) when a crowd arrives, vs = QuikCup's seconds per cup, tol = how far from the line is still fine */
export const LEVELS = [
  { id: 1, place: 'chowk', time: 60, goal: 180, mix: { cut: 1 }, max: 1, gap: 4.2, pat: 22, tol: .12, rush: [], mission: { k: 'perfect', n: 4, t: 'Pour 4 perfect glasses' }, say: ['maushi', 'My arm is in plaster for a month. Never arm-wrestle Constable Pawar. The kettle is yours, Tara. Start with cutting chai: pour up to the line, then stop.'], win: ['maushi', 'Not one drop on Professor Iyer. I could cry.'], tip: 'pour' },
  { id: 2, place: 'chowk', time: 65, goal: 380, mix: { cut: 2, full: 2 }, max: 2, gap: 3.7, pat: 19, tol: .115, rush: [], mission: { k: 'streak', n: 8, t: '8 good glasses in a row' }, say: ['salim', 'Two chais, one for me and one for my auto. It also likes it hot. Different glasses have different lines, so look before you pour.'], win: ['salim', 'My auto started on the first kick. That is your chai.'], tip: 'line' },
  { id: 3, place: 'chowk', time: 70, goal: 480, mix: { cut: 3, full: 2, masala: 2 }, max: 2, gap: 3.4, pat: 17.5, tol: .11, rush: [38], mission: { k: 'masala', n: 4, t: 'Serve 4 masala chais' }, say: ['sethi', 'Sethi, from QuikCup. My machine makes tea in four seconds. This corner would suit it very well. Enjoy your little kettle while you can.'], win: ['iyer', 'Four seconds! I have waited forty years at this stall and never minded one minute.'], tip: 'mix' },
  { id: 4, place: 'station', time: 70, goal: 560, mix: { cut: 4, full: 2, masala: 1 }, max: 3, gap: 3.3, pat: 16, tol: .105, rush: [22, 52], train: 1, mission: { k: 'tray', n: 2, t: 'Fill 2 orders in one single pour' }, say: ['bhola', 'When the train comes in, sixty people want chai in one minute. Don’t stop the kettle between glasses. Just slide it along, like so.'], win: ['bhola', 'I have carried pianos that were lighter work than that rush.'], tip: 'tray' },
  { id: 5, place: 'station', time: 75, goal: 620, mix: { cut: 2, full: 1, long: 3 }, max: 2, gap: 3.2, pat: 15.5, tol: .10, rush: [40], train: 1, mission: { k: 'long', n: 5, t: 'Serve 5 long pours' }, say: ['rhea', 'Okay, camera is on! Lift the kettle really high and make it foam. My followers only like the tall ones.'], win: ['rhea', 'Two lakh views and it’s been ten minutes. You’re famous, Tara.'], tip: 'long' },
  { id: 6, place: 'station', time: 80, goal: 680, mix: { cut: 3, full: 2, masala: 2, long: 1 }, max: 3, gap: 2.9, pat: 14.5, tol: .095, rush: [20, 56], train: 1, mission: { k: 'kadak', n: 1, t: 'Start Kadak mode' }, say: ['pawar', 'Mr. Sethi has complained about “an unlicensed kettle”. I will have to inspect it. With two spoons of sugar.'], win: ['pawar', 'Inspection complete. The kettle is innocent. One more, please.'], tip: 'kadak' },
  { id: 7, place: 'ghat', time: 75, goal: 540, mix: { full: 2, masala: 3, cut: 1 }, max: 2, gap: 3.0, pat: 14.5, tol: .095, rush: [45], wind: .6, mission: { k: 'fast', n: 8, t: 'Serve 8 people while they still smile' }, say: ['dev', 'Rode ninety kilometres in the rain for this. Careful, the wind up here pushes the chai sideways. Lean into it.'], win: ['dev', 'I can feel my fingers again. Best ninety kilometres of my life.'], tip: 'wind' },
  { id: 8, place: 'ghat', time: 80, goal: 680, mix: { cut: 2, long: 2, masala: 2 }, max: 2, gap: 2.8, pat: 13.5, tol: .09, rush: [25, 60], wind: .8, mission: { k: 'perfect', n: 10, t: 'Pour 10 perfect glasses' }, say: ['zoya', 'The Chai Mela is on Sunday. The best stall wins the Golden Kettle and a licence for life. I wrote your name on the form. Don’t be angry.'], win: ['zoya', 'You aren’t angry! You’re smiling! I’m telling everyone.'], tip: null },
  { id: 9, place: 'ghat', time: 85, goal: 800, mix: { cut: 3, full: 2, masala: 2, long: 2 }, max: 3, gap: 2.6, pat: 12.5, tol: .085, rush: [18, 46, 70], wind: 1, mission: { k: 'tray', n: 3, t: 'Fill 3 orders in one single pour' }, say: ['maushi', 'My mother poured chai on this road through the storm of 1978. If the wind wins today, we don’t go to the Mela.'], win: ['maushi', 'She would have said nothing, and drunk three glasses. That was her highest praise.'], tip: null },
  { id: 10, place: 'mela', time: 80, goal: 800, mix: { cut: 3, full: 1, masala: 2, long: 2 }, max: 3, gap: 2.5, pat: 12.5, tol: .085, rush: [24, 56], mission: { k: 'long', n: 7, t: 'Serve 7 long pours' }, say: ['kabir', 'Forty stalls, one Golden Kettle. The judges are hiding in the queue, so be nice to everybody. Even me.'], win: ['kabir', 'You’re through to the semi-final! I told them I taught you everything.'], tip: null },
  { id: 11, place: 'mela', time: 85, goal: 900, mix: { cut: 3, full: 2, masala: 2, long: 2 }, max: 3, gap: 2.3, pat: 11.5, tol: .08, rush: [16, 42, 68], mission: { k: 'kadak', n: 2, t: 'Start Kadak mode twice' }, say: ['sethi', 'You again? My machine has served nine hundred cups tonight. It doesn’t get tired. It doesn’t have an aunt.'], win: ['meena', 'I tried the machine. It said “Have a nice cup” and gave me hot water. I’ll have yours.'], tip: null },
  { id: 12, place: 'mela', time: 95, goal: 34, mix: { cut: 4, full: 2, masala: 2, long: 2 }, max: 3, gap: 2.0, pat: 11.5, tol: .08, rush: [14, 38, 62, 80], vs: 2.75, mission: { k: 'perfect', n: 16, t: 'Pour 16 perfect glasses' }, say: ['maushi', 'The final. You against his machine: whoever serves more glasses wins. He has a plug. You have a wrist. Go.'], win: ['sethi', 'I… may I have a cutting, please? Extra ginger. Don’t tell the machine.'], tip: 'vs' },
];
export const TIPS = {
  pour: ['Pour up to the line', '{pour}', 'The ring on the glass turns green when you should stop. Too little? Just add more. Too much spills.'],
  line: ['Every glass has its own line', 'Cutting is half a glass. Full is nearly to the top.', 'Look at the ring on the glass before you pour.'],
  mix: ['Masala chai needs a shake', '{shake} when the glass shows the spice star.', 'The same shake brews fresh chai when your kettle runs low.'],
  tray: ['One pour, many glasses', 'Keep pouring while you slide across all the glasses of one order.', 'Filling a whole order without stopping pays a bonus.'],
  long: ['The long pour', '{high}', 'A high pour makes foam, but the chai takes longer to land. Stop a little early.'],
  kadak: ['Kadak mode', '10 good glasses in a row start Kadak mode.', 'For 8 seconds the kettle stops itself at the line and everyone pays double.'],
  wind: ['Mind the wind', 'Gusts push the chai sideways, most of all when you pour from high up.', 'Watch the rain. Pour a little into the wind.'],
  vs: ['Beat the machine', 'QuikCup never stops. Serve more glasses than it does before the bell.', 'Orders of three filled in one pour are the fastest way ahead.'],
};
// look: colours for the kettle. cap: how many full glasses it holds. perk text is what the player reads
export const KETTLES = [
  { id: 0, name: 'Maushi’s old one', stars: 0, cap: 8, note: 'Dented, and it knows the job.', d: { body: '#c9cccd', metal: 1, rough: .28, knob: '#1b1b1b', band: '#9ea2a4' } },
  { id: 1, name: 'Blue enamel', stars: 6, cap: 10, note: 'Holds 10 glasses.', d: { body: '#1d5fa8', metal: .05, rough: .18, knob: '#f7efd8', band: '#f7efd8' } },
  { id: 2, name: 'Copper', stars: 13, cap: 9, calm: .5, note: 'A steady spout: the chai sways half as much.', d: { body: '#c8693a', metal: 1, rough: .22, knob: '#3a2417', band: '#e2a06a' } },
  { id: 3, name: 'Painted truck', stars: 21, cap: 10, wait: 1.12, note: 'People love to look at it. They wait longer.', d: { body: '#c2261d', metal: .05, rough: .25, knob: '#ffd23f', band: '#ffd23f', art: 1 } },
  { id: 4, name: 'The Golden Kettle', stars: 30, cap: 12, calm: .6, wait: 1.1, note: 'Holds 12, pours steady, turns heads.', d: { body: '#e8b23a', metal: 1, rough: .16, knob: '#7a1f2b', band: '#fff0b8' } },
];
