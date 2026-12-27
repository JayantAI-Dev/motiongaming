// The four floors, the twelve nights, and what everyone says. Positions are metres: [x, y, z].
// Stage kinds: get (pick up), do (hold the light on it), hunt (follow the sound, no marker), rooms (one after another), odd (the painting without eyes), stay (hold out near a spot), go (walk there), free (let a ghost check out)
export const PLACES = {
  lobby: { name: 'Ground floor', sub: 'Nights 1 to 3', moon: '#86a4d8', moonK: 1.3, lampK: 1.25, fog: .03, ghost: 'babu' },
  guest: { name: 'Third floor', sub: 'Nights 4 to 6', moon: '#8fa8dc', moonK: 1.25, lampK: 1.05, fog: .032, ghost: 'roshni' },
  cellar: { name: 'Below stairs', sub: 'Nights 7 to 9', moon: '#8ab8b8', moonK: 1.8, lampK: 1.9, fog: .033, ghost: 'cook' },
  ball: { name: 'The ballroom', sub: 'Nights 10 to 12', moon: '#8aa0e0', moonK: 1.5, lampK: 1.6, fog: .02, ghost: 'pinto' },
};
export const GHOSTS = {
  babu: { name: 'Babu', job: 'the bellboy', rule: 'Moves only in the dark. Keep your light on him.', short: 'Keep the light on him' },
  roshni: { name: 'Roshni', job: 'the bride', rule: 'Comes to light. When you hear anklets, switch the torch off.', short: 'Torch off!' },
  cook: { name: 'Khansama', job: 'the cook', rule: 'Blind, but he hears everything. Stand still when he is near.', short: 'Stand still' },
  pinto: { name: 'Mr Pinto', job: 'the manager', rule: 'He runs at you. Hold the beam on his face until he breaks.', short: 'Burn him with the beam' },
};
// places where small things may lie
const LOB = [[4.95, 1.13, 1.2], [15, .79, 8.35], [19.2, .79, 7.85], [15.5, .79, 11.2], [18.6, .79, 10.8], [17.3, .58, 2.2], [12.5, .81, -1.4], [22.6, 1.1, 6.1], [12.4, .59, 12.1], [8.6, .02, 9.4], [2.2, .02, 5.0], [10.9, .02, 2.2]];
const GUE = [[2.35, .59, 11.25], [8.35, .59, 11.25], [14.35, .59, 11.25], [3.9, .8, 14.72], [9.9, .8, 14.72], [15.9, .8, 14.72], [8.1, .59, .35], [6.2, .8, 2.55], [15.2, .8, 7.65], [10.4, .8, 5.3], [18.6, .59, 6.95], [25.2, .8, 4.8], [23.4, .9, 4.2]];
const CEL = [[2.6, .92, 3.5], [6.5, .92, 3.4], [7.4, .92, 6.4], [2.4, .22, 9.2], [5.2, .22, 15.7], [6.6, .22, 11.4], [16.8, .82, 3.5], [14.2, .92, 9.6], [12.1, 1.08, 13.1], [5.4, 1.08, 13.5], [18.7, .22, 4.2]];
const BAL = [[2, .79, 2.8], [2.2, .79, 3.8], [15.6, .79, 11], [16.5, .79, 11.1], [21.6, .8, -1.95], [23.3, .8, -1.95], [8.1, 1.1, -.5], [11.6, .8, -1.8], [15.4, .22, -2.05], [7.3, .58, .3], [22.6, .02, 12.2], [-4.3, .56, 8.7]];
export const SPOTS = { lobby: LOB, guest: GUE, cellar: CEL, ball: BAL };
const ROOM = { 301: [2.3, .75, 11.45], 302: [8.3, .75, 11.45], 303: [14.3, .75, 11.45], 305: [4.5, .75, 3.9], 306: [18.7, .75, 6.8], 313: [20.3, .75, 11.45] };
export const DOORNO = [[5, 10.2, 1, '301'], [11, 10.2, 1, '302'], [17, 10.2, 1, '303'], [23, 10.2, 1, '313'], [7, 8, -1, '305'], [16, 2.2, 1, '306'], [11.8, 8, -1, 'LINEN'], [21.5, 8, -1, 'BATH']];
export const CANDLES = { lobby: [[15, .77, 8], [19.2, .77, 8.2], [15.2, .77, 11], [19, .77, 11]], ball: [[2, .77, 3.2], [16, .77, 11]] };
const LAMPS = [[1.4, 2.3, .22], [7, 2.3, .22], [11.4, 2.3, .22], [16.4, 2.3, .22], [2, 1.05, 3.2], [16, 1.05, 11]];
// g: ghosts awake in this stage and how keen they are (1 = normal). say: [who, line] · call: a phone call from Mr Pinto (recorded)
export const NIGHTS = [
  { id: 1, place: 'lobby', name: 'First shift', intro: 'c1', letter: 'The advertisement was three lines long. Night guard wanted. Hotel Savera, Kohraghati. No questions.',
    stages: [
      { k: 'get', item: 'keys', at: [[5.6, 1.12, 1.25]], n: 1, text: 'Find the keys on the reception desk', tip: 'Point your torch at a thing and hold it there. That is how you do everything.' },
      { k: 'do', at: [[2.6, 1.9, 9.85], [9.4, 1.9, 9.85], [15, 1.9, 12.85]], n: 3, hold: 1.6, text: 'Latch the windows that are banging', fx: 'latch', loop: 'bang', tip: 'The torch dies slowly. Wind it before it goes dark, but winding is noisy.' },
      { k: 'do', at: [[6.9, 1.22, 1.2]], n: 1, hold: .8, text: 'Answer the telephone at reception', fx: 'pickup', loop: 'ring', call: 'c1b' },
      { k: 'get', item: 'register', at: [[14.4, .82, .5]], n: 1, text: 'Fetch the guest register from the office', g: { babu: .7 }, meet: 'babu' },
      { k: 'go', at: [6, 2.6], text: 'Take the register back to reception', g: { babu: .85 } }] },
  { id: 2, place: 'lobby', name: 'Power cut', intro: 'c2', dark: 1, letter: 'Babu, bellboy. Carried forty bags a day up those stairs and never dropped one. He was nineteen.',
    stages: [
      { k: 'get', item: 'fuse', at: LOB, n: 3, text: 'Find three fuses', g: { babu: .8 } },
      { k: 'do', at: [[24, 1.5, 9.8]], n: 1, hold: 2.6, text: 'Fit the fuses in the store room', fx: 'fuse', g: { babu: .9 } },
      { k: 'stay', at: [24, 8.4], r: 2.6, t: 24, text: 'Stay by the fuse box until the lights hold', g: { babu: 1.25 }, end: 'lampsOn' },
      { k: 'go', at: [6, 2.6], text: 'Walk back to reception', g: { babu: 1.1 } }] },
  { id: 3, place: 'lobby', name: 'The bellboy\'s bell', intro: 'c3', letter: 'The night of the landslide the road went, then the lights, then the telephone. Thirty one people sat down to dinner.',
    stages: [
      { k: 'do', at: CANDLES.lobby.map(p => [p[0], 1.1, p[2]]), n: 4, hold: 1.1, text: 'Light the four tables in the dining room', fx: 'candle', g: { babu: 1 } },
      { k: 'hunt', item: 'handbell', at: [[18.2, .58, 2.0], [23.2, .02, 7.4], [2.4, .02, 8.6], [13.0, .81, -1.5]], n: 1, loop: 'handbell', text: 'Someone is ringing a bell. Follow the sound', g: { babu: 1.1 } },
      { k: 'free', who: 'babu', text: 'Give Babu his bell. Walk right up to him, and do not let the light slip', g: { babu: 1 } }] },
  { id: 4, place: 'guest', name: 'Room service', intro: 'c4', letter: 'Room 306 asked for tea at midnight. Room 301 asked for tea at midnight. Nobody has slept in those rooms since 1979.',
    stages: [
      { k: 'rooms', rooms: [302, 306], at: ROOM, hold: 1.1, loop: 'roombell', text: 'Room # is ringing. Switch off the bell by the bed' },
      { k: 'rooms', rooms: [305, 303, 301], at: ROOM, hold: 1.1, loop: 'roombell', text: 'Room # is ringing. Switch off the bell by the bed', g: { roshni: .8 }, meet: 'roshni' },
      { k: 'go', at: [.9, 9.1], text: 'Go back to the lift', g: { roshni: 1 } }] },
  { id: 5, place: 'guest', name: 'Three music boxes', intro: 'c5', letter: 'Roshni was to be married in the ballroom on Sunday. She hid a music box in three rooms, one for each year he had made her wait.',
    stages: [
      { k: 'hunt', item: 'musicbox', at: [[3.9, .8, 14.7], [9.9, .8, 14.7], [15.9, .8, 14.7], [6.2, .8, 2.55], [15.2, .8, 7.65], [22.9, .02, 6.6]], n: 3, loop: 'musicbox', text: 'Follow the tune and stop the music boxes', g: { roshni: .9 } },
      { k: 'stay', at: [.9, 9.1], r: 1.9, t: 26, text: 'Wait for the lift. It is coming, slowly', g: { babu: 1.1, roshni: .7 }, end: 'lift' }] },
  { id: 6, place: 'guest', name: 'Room 313', intro: 'c6', letter: 'He did not come on Sunday. He had been under the road since Friday. No one had the heart to tell her, so she waited with the lamp off, as brides do.',
    stages: [
      { k: 'odd', n: 3, hold: 1.4, text: 'One painting has lost its eyes. Find it', g: { roshni: .8 } },
      { k: 'get', item: 'bangles', at: [[21.6, .8, 14.72]], n: 1, text: 'Take the red bangles from room 313', g: { roshni: .9 } },
      { k: 'free', who: 'roshni', text: 'Bring Roshni her bangles. Torch off. Follow the anklets in the dark', g: { roshni: 1 } }] },
  { id: 7, place: 'cellar', name: 'Rising water', intro: 'c7', letter: 'The kitchen flooded first. The Khansama kept the stoves alight, standing in water, because the guests had not had their pudding.',
    stages: [
      { k: 'do', at: [[8.75, 1.16, 11.8], [11.75, 1.16, 12.0]], n: 2, hold: 2.4, text: 'Close the valves before the water rises', fx: 'valve', noisy: 5 },
      { k: 'do', at: [[.35, 1.16, 6.2], [18.65, 1.16, .9]], n: 2, hold: 2.4, text: 'Two more valves. Be quiet between them', fx: 'valve', noisy: 5, g: { cook: .8 }, meet: 'cook' },
      { k: 'go', at: [10.2, 14.6], text: 'Get back to the stairs. Slowly', g: { cook: 1 } }] },
  { id: 8, place: 'cellar', name: 'The cold store', intro: 'c8', letter: 'His spectacles broke in the second slide. After that he cooked by ear. He could tell a boiling pot from across the yard.',
    stages: [
      { k: 'get', item: 'keys', at: CEL, n: 3, text: 'Find the three boiler keys', g: { cook: .95 } },
      { k: 'do', at: [[15.8, .9, 12.6]], n: 1, hold: 2.6, text: 'Light the boiler', fx: 'boiler', noisy: 6, g: { cook: 1 } },
      { k: 'stay', at: [15.8, 11], r: 2.8, t: 26, text: 'Stay by the boiler while it warms', g: { babu: 1.2, cook: .9 }, end: 'lampsOn' }] },
  { id: 9, place: 'cellar', name: 'His spectacles', intro: 'c9', letter: 'Mr Pinto locked the cellar door that night. To save the rest, he said. He never said it twice.',
    stages: [
      { k: 'do', at: [[2.2, 1.0, .75], [5.0, 1.0, .75]], n: 2, hold: 1.8, text: 'Turn off both stoves', fx: 'stove', noisy: 3, g: { cook: 1 } },
      { k: 'hunt', item: 'specs', at: [[3.2, .92, 13.4], [6.4, .24, 11.35], [5.4, 1.08, 13.5], [12.0, 1.08, 13.2], [16.6, .82, 3.4], [2.35, .78, 9]], n: 1, loop: 'chime', text: 'His spectacles are down here. Listen, and look for a glint', g: { cook: 1.1 } },
      { k: 'free', who: 'cook', text: 'Give him his spectacles. Reach him without running or winding the torch', g: { cook: 1 } }] },
  { id: 10, place: 'ball', name: 'Last dance', intro: 'c10', letter: 'Every month for forty seven years a letter goes out: night guard wanted. Every month somebody comes up the hill.',
    stages: [
      { k: 'do', at: [[7.4, .9, .5]], n: 1, hold: 1.4, text: 'Stop the gramophone', fx: 'scratch', loop: 'waltz' },
      { k: 'do', at: LAMPS, n: 6, hold: 1.1, text: 'Light the ballroom lamps', fx: 'candle', g: { pinto: .8 }, meet: 'pinto' },
      { k: 'go', at: [19.3, 3], text: 'Leave the ballroom. Do not run', g: { pinto: 1.1 } }] },
  { id: 11, place: 'ball', name: 'The gallery', intro: 'c11', letter: 'I looked for your name in the staff register, to warn you. It is already there. The ink is old. I am sorry. The guard before you.',
    stages: [
      { k: 'odd', n: 3, hold: 1.3, text: 'One painting has lost its eyes. Find it', g: { pinto: .9 } },
      { k: 'get', item: 'register', at: BAL, n: 3, text: 'Collect the torn pages of the register', g: { pinto: 1, roshni: .7 } },
      { k: 'stay', at: [23.6, 0], r: 2.8, t: 26, text: 'Write their names back in. Hold the door', g: { pinto: 1.25, babu: 1 } }] },
  { id: 12, place: 'ball', name: 'Savera', intro: 'c12', dark: 1, letter: 'If the dawn bell rings, everyone may leave. That is all savera means. Morning.',
    stages: [
      { k: 'get', item: 'keys', at: [[21.6, .8, -1.95], [16.5, .79, 11.1], [2, .79, 2.8]], n: 3, text: 'Find the three tower keys', g: { pinto: 1, babu: .9 } },
      { k: 'do', at: LAMPS.slice(0, 4), n: 4, hold: 1, text: 'Light the ballroom, so that they can find the way', fx: 'candle', g: { pinto: 1.2, roshni: .7 } },
      { k: 'do', at: [[-2.6, 1.35, 6.5]], n: 1, hold: 7, text: 'Ring the dawn bell. Do not stop', fx: 'dawnbell', noisy: 9, g: { pinto: 1.35 }, pull: 1, end: 'dawn' }] },
];
// Mr Pinto on the telephone. Recorded with tools/voice.py; the words also show as subtitles.
export const CALLS = {
  c1: 'Good evening. This is Mister Pinto, the manager. You are our new night guard, yes? Very good. Do your rounds. Lock the windows. And please, keep your torch wound.',
  c1b: 'Ah, one thing I forgot. The bellboy. He only walks when nobody is looking. So, keep your light on him. Keep looking.',
  c2: 'The lights have gone? They do that. There are three spare fuses in the building. I would not take too long.',
  c3: 'You came back. Good. They usually do not. Babu lost his bell the night of the landslide. He has been looking for it ever since.',
  c4: 'Tonight, the third floor. If a room rings, you answer. It is only manners. If you hear anklets, switch off your torch.',
  c5: 'She does not like the light. She is waiting in the dark for somebody. Let her pass, and do not say anything.',
  c6: 'Room three one three is not on my list. There is no room three one three. Why are you going to room three one three?',
  c7: 'The cellar is taking water again. Close the valves. The cook is down there. He cannot see you. He can hear you.',
  c8: 'Do you know what I like about you? You never ask why I only telephone. Nobody has paid that telephone bill since nineteen seventy nine.',
  c9: 'Stay out of my cellar. That door was locked for a reason. I had a hundred guests to think of. A hundred!',
  c10: 'You are letting them go. My staff. My guests. Come up to the ballroom. We should talk, face to face.',
  c11: 'I gave you a post, a uniform, a torch. I wrote your name in my register. Nobody leaves Hotel Savera.',
  c12: 'Do not touch that bell. It is not morning. It is never morning. I will not have it!',
};
// short things heard in the dark
export const WHISPERS = { w1: 'Behind you.', w2: 'Which room, sir?', w3: 'Is it morning yet?', w4: 'You forgot to sign the register.' };
export const FREED = { babu: ['Babu', 'My bell. Thank you, sir. Shall I take your bags up?', 'Babu has signed the register.'], roshni: ['Roshni', 'You came in the dark. He never could find the way.', 'Roshni has signed the register.'], cook: ['Khansama', 'So that is your face. You are thin. Did nobody feed you?', 'Khansama has signed the register.'] };
// the night shift without end: stages are drawn from these, harder every hour
export const SHIFT = {
  lobby: [{ k: 'get', item: 'fuse', at: LOB, n: 2, text: 'Find two fuses' }, { k: 'do', at: [[2.6, 1.9, 9.85], [9.4, 1.9, 9.85], [15, 1.9, 12.85], [19, 1.9, 12.85], [20, 1.9, -2.85]], n: 2, hold: 1.6, text: 'Latch the windows', fx: 'latch', loop: 'bang' }, { k: 'hunt', item: 'handbell', at: [[18.2, .58, 2.0], [23.2, .02, 7.4], [2.4, .02, 8.6], [13.0, .81, -1.5]], n: 1, loop: 'handbell', text: 'Follow the ringing bell' }, { k: 'do', at: [[6.9, 1.22, 1.2]], n: 1, hold: .8, text: 'Answer the telephone', fx: 'pickup', loop: 'ring' }],
  guest: [{ k: 'rooms', rooms: [301, 302, 303, 305, 306, 313], pick: 2, at: ROOM, hold: 1.1, loop: 'roombell', text: 'Room # is ringing. Switch off the bell' }, { k: 'odd', n: 1, hold: 1.4, text: 'Find the painting that has lost its eyes' }, { k: 'hunt', item: 'musicbox', at: [[3.9, .8, 14.7], [9.9, .8, 14.7], [15.9, .8, 14.7], [6.2, .8, 2.55], [15.2, .8, 7.65]], n: 1, loop: 'musicbox', text: 'Stop the music box' }, { k: 'get', item: 'keys', at: GUE, n: 2, text: 'Find two lost room keys' }],
  cellar: [{ k: 'do', at: [[8.75, 1.16, 11.8], [11.75, 1.16, 12.0], [.35, 1.16, 6.2], [18.65, 1.16, .9]], n: 2, hold: 2.2, text: 'Close two valves', fx: 'valve', noisy: 5 }, { k: 'get', item: 'fuse', at: CEL, n: 2, text: 'Find two fuses' }, { k: 'do', at: [[2.2, 1.0, .75], [5.0, 1.0, .75]], n: 2, hold: 1.6, text: 'Turn off the stoves', fx: 'stove', noisy: 3 }],
  ball: [{ k: 'do', at: LAMPS, n: 3, hold: 1.1, text: 'Light three lamps', fx: 'candle' }, { k: 'odd', n: 1, hold: 1.3, text: 'Find the painting that has lost its eyes' }, { k: 'get', item: 'register', at: BAL, n: 2, text: 'Find two torn pages' }],
};
