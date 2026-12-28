// The places, the seven stories, and the rule of everybody who walks in them. Positions are metres: [x, y, z]. What is said is in lines.js.
// Stage kinds: get (pick up), do (hold the light on it), hunt (follow the sound, no marker), rooms (one after another), odd (the painting without eyes), stay (hold out near a spot), go (walk there), free (let a ghost go), hide (get out of sight until he has passed), run (get out before the time is up)
export const PLACES = {
  lobby: { name: 'Hotel Savera, ground floor', moon: '#86a4d8', moonK: 1.3, lampK: 1.25, fog: .03, ghost: 'babu', surf: 'st_hard', cam: [8.6, 7.4, .42, -.02, 1.5], load: 'Unlocking the front door' },
  guest: { name: 'Hotel Savera, third floor', moon: '#8fa8dc', moonK: 1.25, lampK: 1.05, fog: .032, ghost: 'roshni', surf: 'st_wood', cam: [2.4, 9.1, -1.57, -.03, 1.35], load: 'Waiting for the lift' },
  cellar: { name: 'Hotel Savera, below stairs', moon: '#8ab8b8', moonK: 1.8, lampK: 1.9, fog: .033, ghost: 'cook', surf: 'st_water', air: 'wet', cam: [1.6, 6.4, -1.3, -.05, 1.5], load: 'Going down to the cellar' },
  park: { name: 'Hotel Savera, the car park', moon: '#8aa4d0', moonK: 1.6, lampK: 1.25, lamp: '#ffb055', fog: .024, ghost: 'pinto', surf: 'st_hard', air: 'park', cam: [35.2, 7.3, -1.36, .02, 1.45], load: 'Walking down to the car park' },
  ball: { name: 'Hotel Savera, the ballroom', moon: '#8aa0e0', moonK: 1.5, lampK: 1.6, fog: .02, ghost: 'pinto', surf: 'st_wood', cam: [10.6, 3, 3.3, .02, 1.4], load: 'Climbing to the ballroom' },
  hold: { name: 'Samudra Rani, below the waterline', moon: '#6fa8a4', moonK: 3.6, lampK: 2.6, fog: .03, darkK: .42, surf: 'st_water', air: 'ship', view: 4, sway: .5, cam: [1.4, 10.2, -1.05, .02, 1.5], load: 'Climbing down into the wreck' },
  ship: { name: 'Samudra Rani, upper deck', moon: '#8fb0c8', moonK: 1.15, lampK: 1.4, fog: .028, surf: 'st_metal', air: 'ship', view: 1, sway: 1, cam: [2.2, 2.4, -1.57, 0, 1.45], load: 'Climbing the ladder' },
  ward: { name: 'Shanti Hospital', moon: '#90b4c0', moonK: 1.4, lampK: 1.25, lamp: '#d8e4b0', fog: .026, surf: 'st_hard', air: 'ward', cam: [1.2, 9.2, -1.57, -.03, 1.3], load: 'Waking up' },
  train: { name: 'The last train', moon: '#8ea6d8', moonK: 1.5, lampK: 1.2, lamp: '#e8dca0', fog: .022, surf: 'st_metal', air: 'train', view: 2, sway: .6, cam: [20.6, 1.6, -1.57, -.03, 1.35], load: 'Falling asleep on the train' },
  mine: { name: 'Kaalbagh colliery', moon: '#86a4d8', moonK: 1, lampK: 1.7, fog: .044, surf: 'st_rock', air: 'mine', cam: [1.6, 9, -1.57, 0, 1.4], load: 'Going down the shaft' },
  haveli: { name: 'Chandni Haveli', moon: '#9fb0e8', moonK: .75, lampK: 1.5, fog: .013, surf: 'st_hard', air: 'haveli', view: 3, cam: [14, 25.6, 0, .05, 1.5], load: 'Driving through the desert' },
};
// kind: how somebody behaves (night.js). rule: the full sentence. short: the warning
export const GHOSTS = {
  babu: { name: 'Babu', job: 'the bellboy', kind: 'dark', rule: 'Moves only in the dark. Keep your light on him.', short: 'Keep the light on him' },
  roshni: { name: 'Roshni', job: 'the bride', kind: 'light', rule: 'Comes to light. When you hear anklets, switch the torch off.', short: 'Torch off!' },
  cook: { name: 'Khansama', job: 'the cook', kind: 'hear', rule: 'Blind, but he hears everything. Stand still when he is near.', short: 'Stand still' },
  pinto: { name: 'Mr Pinto', job: 'the manager', kind: 'burn', rule: 'He runs at you. Hold the beam on his face until he breaks.', short: 'Burn him with the beam' },
  captain: { name: 'The Captain', job: 'still on his rounds', kind: 'seek', rule: 'You cannot fight him. Get into a locker before he sees you.', short: 'Hide in a locker', nook: 'locker' },
  sister: { name: 'Sister Agnes', job: 'the night nurse', kind: 'look', rule: 'She comes when you look at her. Turn away and she leaves.', short: 'Look away!' },
  tc: { name: 'The ticket examiner', job: 'dead since 1981', kind: 'seek', rule: 'He walks the whole train. Lie down in an empty berth until he has passed.', short: 'Get into a berth', nook: 'berth' },
  passenger: { name: 'The passengers', job: 'asleep', kind: 'wake', rule: 'Light in the face or running feet wake them. If one gets up: torch off, stand still.', short: 'Torch off, stand still' },
  miner: { name: 'Number Nine', job: 'forty years in the dark', kind: 'hear', rule: 'He has no eyes, but he hears a boot on gravel. Stand still when he is near.', short: 'Stand still' },
  churail: { name: 'The bride of Chandni', job: 'always behind you', kind: 'behind', rule: 'She calls from behind. Whatever she says, do not turn around.', short: 'Do not turn around' },
};
// places where small things may lie
const LOB = [[4.95, 1.13, 1.2], [15, .79, 8.35], [19.2, .79, 7.85], [15.5, .79, 11.2], [18.6, .79, 10.8], [17.24, .58, 2.5], [12.5, .81, -1.4], [22.6, 1.1, 6.1], [12.22, .58, 12.28], [8.6, .02, 9.4], [2.2, .02, 5.0], [10.9, .02, 2.2]];
const GUE = [[2.35, .59, 11.25], [8.35, .59, 11.25], [14.35, .59, 11.25], [3.9, .8, 14.72], [9.9, .8, 14.72], [15.9, .8, 14.72], [8.1, .59, .35], [6.2, .8, 2.55], [15.2, .8, 7.65], [10.4, .8, 5.3], [18.6, .59, 6.95], [25.14, .84, 4.8], [23.4, .78, 4.2]];
const CEL = [[2.6, .92, 3.5], [6.5, .92, 3.4], [7.4, .92, 6.4], [2.4, .22, 9.2], [5.2, .22, 15.7], [6.6, .22, 11.4], [16.56, .84, 3.38], [14.2, .92, 9.6], [12.1, 1.08, 13.1], [5.4, 1.08, 13.5], [18.7, .22, 4.2]];
const BAL = [[2, .79, 2.8], [2.2, .79, 3.8], [15.6, .79, 11], [16.5, .79, 11.1], [21.6, .8, -1.95], [23.3, .8, -1.95], [8.1, 1.1, -.5], [11.36, .84, -2.04], [15.4, .22, -2.05], [7.3, .8, .36], [22.6, .02, 12.2], [-4.3, .53, 8.82]];
export const SPOTS = { lobby: LOB, guest: GUE, cellar: CEL, ball: BAL, park: [[26.5, .92, -4.3], [29.72, .59, -4.2], [14.0, .92, 22.8], [31.71, .53, .63], [35.4, .92, 5.0], [3.2, .92, 21.2]] };
const ROOM = { 301: [2.3, .75, 11.45], 302: [8.3, .75, 11.45], 303: [14.3, .75, 11.45], 305: [4.5, .75, 3.9], 306: [18.7, .75, 6.8], 313: [20.3, .75, 11.45] };
export const DOORNO = [[5, 10.2, 1, '301'], [11, 10.2, 1, '302'], [17, 10.2, 1, '303'], [23, 10.2, 1, '313'], [7, 8, -1, '305'], [16, 2.2, 1, '306'], [11.8, 8, -1, 'LINEN'], [21.5, 8, -1, 'BATH']];
export const CANDLES = { lobby: [[15, .77, 8], [19.2, .77, 8.2], [15.2, .77, 11], [19, .77, 11]], ball: [[2, .77, 3.2], [16, .77, 11]] };
const LAMPS = [[1.4, 2.3, .22], [7, 2.3, .22], [11.4, 2.3, .22], [16.4, 2.3, .22], [2, 1.05, 3.2], [16, 1.05, 11]];
const SHI = [[24.4, .02, 6.2], [18, .79, 11.4], [23.6, .79, 13.8], [12.7, .8, 13.2], [8.7, .82, 5.0], [28.9, .8, 11.0], [4.2, .55, 9.6]];
const TRA = [[21.78, .53, 2.3], [23.58, .53, .34], [27.18, .53, .92], [32.58, .53, .34], [34.38, .53, 2.3], [36.18, .53, .92]];
const MIN = [[20.9, .8, 5.0], [21.8, .95, 15.3], [29.8, .53, 14.2], [4.6, 1.01, 7.04], [32.4, .53, 11.6], [22.4, .02, 7.2]];
const HAV = [[24.6, .82, 5.35], [1.2, .95, 18.4], [23.4, .66, 10.6], [29.6, .66, 21.4], [14, .67, .5], [5.4, .66, 14.6], [1.68, .37, 7.82]];
Object.assign(SPOTS, {
  hold: [[14.6, .8, 9.6], [22.6, .8, 1.6], [4.2, .56, .9], [28.0, 1.1, -1.4], [28.2, .92, 14.3], [12.8, .92, .6], [18.4, .92, 3.2]], ship: SHI.concat([[1.0, .56, 8.3], [16.54, .45, 6.04]]), ward: [[5.6, .8, 15.0], [25.9, .8, 4.6], [22.2, .8, 16.0], [6.1, .6, .35], [9.2, .6, .35], [33.0, 1.0, 10.8], [16, .55, 14.46]],
  train: [[49.4, .55, .6], [47.6, .96, .5], [57.0, .56, 2.6], [70, .6, .35], [78, .6, .35], [23.58, .53, 2.3]], mine: MIN.concat([[35.0, .56, 1.3], [38.6, .55, .46]]), haveli: HAV.concat([[25.4, .8, 24.1], [27.16, .84, 22.16]]) });
// g: ghosts awake in this stage and how keen they are (1 = normal). say: a line when the stage begins. meet: who is seen first here. end: what happens when it is done
export const STORIES = [
  { id: 1, key: 'h', name: 'Hotel Savera', where: 'A hill road, 11:40 pm', aim: 'Get down from the third floor to the car park, find your car, and drive out.', time: 23.6, who: ['roshni', 'babu', 'cook', 'pinto'],
    parts: [
      { place: 'guest', locks: [[23, 10.2]], start: [10.8, 12.6, 1.2], note: 'Room 313 is not on the plan by the lift. It has a fire stair. Mr Pinto keeps the key where he keeps everything he took from her: in her music box.',
        stages: [
          { k: 'do', at: [[8.34, .70, 11.33]], n: 1, hold: .8, text: 'Answer the telephone by your bed', fx: 'pickup', loop: 'ring', call: 'h_1', tip: 'The glowing arrows on the floor always lead to your next step.' },
          { k: 'get', item: 'keys', at: [[9.6, .8, 14.72]], n: 1, text: 'Take your car key from the dresser', tip: 'Point the torch at a thing and hold it there. That is how you do everything.' },
          { k: 'hunt', item: 'musicbox', at: [[3.9, .8, 14.7], [6.2, .8, 2.55], [15.2, .8, 7.65]], n: 1, loop: 'musicbox', say: 'h_3', text: 'The lift is dead. The fire stair key is in a music box. Find it', g: { roshni: .85 }, meet: 'roshni', unlock: [23, 10.2] },
          { k: 'run', path: [[24.9, 5.6], [23, 9.1], [23, 12.2], [27.0, 13.3]], block: [[13, 9.1]], fx: 'fire', t: 44, chase: 'pinto', say: 'h_4', text: 'The corridor is burning. Run to the fire stair in room 313!' }] },
      { place: 'lobby', start: [23.9, 8.2, 0], note: 'Every guest here is asked to sign the register. I signed it. In the morning my name was printed on the wall by the stairs, with the other names.',
        stages: [
          { k: 'do', at: [[6, 1.1, 9.86]], n: 1, hold: 1, text: 'You are on the ground floor. Try the front doors', fx: 'chain' },
          { k: 'get', item: 'keys', at: [[5.6, 1.12, 1.25]], n: 1, say: 'h_2', text: 'Chained. Take the car park key from reception', tip: 'The torch dies slowly. Wind it before it goes dark, but winding is noisy.', end: 'lampsOff' },
          { k: 'get', item: 'fuse', at: LOB, n: 2, text: 'The lights are out. Find two fuses for the lift', g: { babu: .8 }, meet: 'babu' },
          { k: 'do', at: [[24, 1.5, 9.8]], n: 1, hold: 2.4, text: 'Fit the fuses in the store room', fx: 'fuse', g: { babu: 1 }, end: 'lampsOn' },
          { k: 'go', at: [-1.0, 7.4], text: 'Take the lift down to the car park', g: { babu: 1.1 } }] },
      { place: 'cellar', start: [7.6, 1.9, 4.3], note: 'He cannot see, so he counts our steps. Forty from the stove to the car park door. Take off your shoes, I told the driver. The driver laughed.',
        stages: [
          { k: 'do', at: [[10.2, 1.2, 15.86]], n: 1, hold: 1, say: 'h_6', text: 'You are in the kitchens. Go to the car park door', fx: 'chain' },
          { k: 'get', item: 'crank', at: CEL, n: 1, text: 'Rusted shut. Find the crank handle for the door', g: { cook: .85 }, meet: 'cook' },
          { k: 'do', at: [[10.2, 1.2, 15.86]], n: 1, hold: 4, text: 'Crank the car park door open. The cook will hear it', fx: 'latch', pull: 1, snd: 'valve', noisy: 5, g: { cook: 1 } }] },
      { place: 'park', note: 'Eleven cars came down the ramp in the summer of 1979. I wrote down the numbers. I still wash them every Sunday. Nobody has asked for the bill.',
        stages: [
          { k: 'hunt', at: [[26, .75, 17.3]], n: 1, loop: 'beep', fx: 'beep', say: 'h_7', text: 'Press the car key and listen. Find your red car', g: { babu: .85 } },
          { k: 'do', at: [[29.72, 1.16, -2.5]], n: 1, hold: 3, text: 'The gate is shut. Open it from the guard room', fx: 'chain', noisy: 5, g: { babu: 1.05 }, end: 'gate' },
          { k: 'run', path: [[29.9, 5.6], [30.6, 15.3], [26.4, 16.6]], block: [[25.9, 8.6]], fx: 'fire', t: 27, chase: 'pinto', say: 'h_5', text: 'Run back to your car!' },
          { k: 'do', at: [[26.86, .95, 19.25]], n: 1, hold: 4.5, lim: 20, text: 'Hold the key until the engine starts!', fx: 'carstart', pull: 1, snd: 'starter', chase: 'pinto' }] }] },
  { id: 2, key: 's', name: 'Samudra Rani', where: 'Arabian Sea, fog', aim: 'Get off the ghost ship before she goes down again.', time: 0.3, who: ['captain'],
    parts: [
      { place: 'hold', dark: 1, rise: [.09, .34], note: 'Captain\'s order, last night: all watertight doors to be shut and locked. Ninety below. He walked the decks afterwards and listened at each one.',
        stages: [
          { k: 'do', at: [[14.0, 1.16, -1.65], [17.4, 1.16, -1.65]], n: 2, hold: 2.2, say: 's_1', text: 'Close the two valves in the pump room', fx: 'valve', tip: 'Point your torch at a thing and hold it there.' },
          { k: 'hide', who: 'captain', say: 's_2', text: 'Someone is coming. Get into a locker', meet: 'captain', tip: 'Point at a locker from close by to get in. Walk to get out.' },
          { k: 'do', at: [[20.35, 1.16, 13.2], [.35, 1.16, 4.8]], n: 2, hold: 2.2, text: 'Close the valves in the engine room and the cargo hold', fx: 'valve', g: { captain: .85 }, end: 'dry' },
          { k: 'do', at: [[22.0, 1.15, 14.0]], n: 1, hold: 3, say: 's_3', text: 'Start the generator', fx: 'motor', noisy: 6, g: { captain: 1 }, end: 'lampsOn' },
          { k: 'go', at: [32.3, 5], text: 'Climb the ladder to the upper deck', g: { captain: 1.1 } }] },
      { place: 'ship', note: 'Lifeboat 1 is for the passengers. The Captain said so and took the winch handle with him. I have hidden it again. Whoever finds this: do not go below for me. V.',
        stages: [
          { k: 'get', item: 'crank', at: SHI, n: 1, say: 's_4', text: 'Find the winch handle for the lifeboat', g: { captain: .9 } },
          { k: 'get', item: 'keys', at: [[6.1, .8, 12.7]], n: 1, text: 'Take the key from the captain\'s cabin', g: { captain: 1 } },
          { k: 'do', at: [[28.6, .86, 10.6]], n: 1, hold: 2, text: 'Find Vikram on the bridge. Read the open log', fx: 'page', g: { captain: .8 }, end: 'truth' },
          { k: 'do', at: [[34.0, 1.12, 7.5]], n: 1, hold: 3, say: 's_5', text: 'Release the lifeboat from the bridge', fx: 'horn', noisy: 5, g: { captain: .7 } },
          { k: 'run', path: [[31, 4.4], [31, 1.6], [18, 1.6], [18, 4.4], [21, 8], [12, 8], [1.6, 8], [1.5, 4.4], [1.5, 1.6], [4.6, 1.5]], block: [[12.4, 1.5], [28.8, 7.9]], fx: 'flood', t: 38, chase: 'captain', say: 's_6', text: 'She is sinking. Run to the lifeboat!' }] }] },
  { id: 3, key: 'w', name: 'Patient Thirteen', where: 'Shanti Hospital, closed 1987', aim: 'Get yourself discharged.', time: 1.2, who: ['sister'],
    parts: [
      { place: 'ward', note: 'She was a good nurse. She sat with every one of them, all night, looking into their faces. After the fire they covered her eyes. That is when she started to look back.',
        stages: [
          { k: 'do', at: [[1.0, .78, 2.12]], n: 1, hold: 1, say: 'w_1', text: 'Read the card on your bed', fx: 'page', tip: 'Point your torch at a thing and hold it there.' },
          { k: 'get', item: 'keys', at: [[17.0, 1.02, 5.3]], n: 1, say: 'w_2', text: 'Take the keys from the nurses\' room', g: { sister: .75 }, meet: 'sister' },
          { k: 'do', at: [[25.9, .85, 4.6]], n: 1, hold: 1.4, text: 'Read the list in the operating theatre', fx: 'page', g: { sister: .9 } },
          { k: 'get', item: 'file', at: [[11.6, .8, 15.3], [14.2, .8, 15.2]], n: 2, say: 'w_3', text: 'Fetch the files from X-ray and the children\'s ward', g: { sister: 1 } }] },
      { place: 'ward', start: [17, 11.6, 3.14], note: 'Drawer 13: patient still warm. Doctor Rao says that is not possible. Doctor Rao says to close the drawer.',
        stages: [
          { k: 'do', at: [[25, .95, 15.2]], n: 1, hold: 2.2, say: 'w_4', text: 'Look into drawer thirteen in the mortuary', fx: 'drag', g: { sister: 1 } },
          { k: 'get', item: 'fuse', at: [[25.9, .8, 4.6], [22.2, .8, 16.0], [6.1, .6, .35], [14.2, .8, 15.2]], n: 2, text: 'It is empty. Find two fuses for the front doors', g: { sister: 1.05 } },
          { k: 'get', item: 'file', at: [[5.6, .8, 15.2]], n: 1, text: 'Your own file is in Records. Take it', g: { sister: 1.15 } },
          { k: 'run', path: [[3.5, 9.2], [4, 6.8], [11, 6.8], [11, 9.2], [16.5, 9.2], [16.5, 6.8], [20.4, 5.5], [23, 6.8], [23, 9.2], [31, 9.2], [35.8, 9.5]], block: [[7.6, 9.2], [19.6, 9.2]], fx: 'fire', t: 38, chase: 'sister', say: 'w_5', text: 'The doors are open. Run for the exit!' }] }] },
  { id: 4, key: 't', name: 'The Last Train', where: 'Somewhere on the line, 3:00 am', aim: 'Stop the train before the broken bridge.', time: 3, who: ['tc', 'passenger'],
    parts: [
      { place: 'train', note: 'I have a ticket to Kohra. So has everybody. The date on all of them is the same and nobody will tell me what year it is.',
        stages: [
          { k: 'go', at: [13.4, 2.6], say: 't_1', text: 'Walk forward through the sleeping car. Wake nobody', g: { passenger: .8 }, tip: 'Do not shine into their faces, and do not run past them.' },
          { k: 'hide', who: 'tc', say: 't_2', text: 'The ticket examiner is coming. Lie down in an empty berth', meet: 'tc', tip: 'Point at the torn curtain of an empty berth from close by. Walk to get out.' },
          { k: 'get', item: 'ticket', at: TRA, n: 1, text: 'Look for a ticket on the empty seats', g: { tc: .8, passenger: 1 } },
          { k: 'get', item: 'keys', at: [[44.2, .96, .5]], n: 1, text: 'Take the guard\'s key from the pantry car', g: { tc: 1, passenger: 1 } },
          { k: 'go', at: [53, 2.4], text: 'Go on to the luggage van', g: { tc: 1 } }] },
      { place: 'train', start: [54.8, 2.4, 4.71], note: 'Guard\'s book. Kohra bridge reported down 23:10. Driver informed? No. Driver not answering. Driver not in the cab.',
        stages: [
          { k: 'get', item: 'crank', at: [[60.2, .92, .45]], n: 1, say: 't_4', text: 'Find the brake handle in the luggage van', g: { tc: .7 } },
          { k: 'go', at: [85, 2.4], say: 't_3', text: 'Go through first class to the engine', g: { tc: 1.1, passenger: 1 } },
          { k: 'do', at: [[88, 1.05, 2.65]], n: 1, hold: 5.5, lim: 20, pull: 1, say: 't_5', text: 'The bridge! Pull the brake and do not let go', fx: 'brakes', noisy: 5, snd: 'chain', chase: 'tc', end: 'stop' }] }] },
  { id: 5, key: 'm', name: 'Nine Lamps', where: 'Kaalbagh colliery, level six', aim: 'Reach the cage before the roof comes down.', time: 2.1, who: ['miner'],
    parts: [
      { place: 'mine', dark: 1, note: 'If you hear a pick at night, put out your lamp and count. Eight picks is the night shift. Nine is him.',
        stages: [
          { k: 'get', item: 'fuse', at: MIN, n: 2, say: 'm_1', text: 'Find two fuses for the pump', tip: 'Walk, do not run. Something down here is listening.' },
          { k: 'do', at: [[18.2, 1.15, 15.0]], n: 1, hold: 3, say: 'm_2', text: 'Start the pump', fx: 'motor', noisy: 6, g: { miner: .85 }, meet: 'miner' },
          { k: 'do', at: [[36, .95, 12.3]], n: 1, hold: 3, say: 'm_3', text: 'Start the winch by the cage', fx: 'motor', noisy: 6, g: { miner: 1 }, end: 'lampsOn' }] },
      { place: 'mine', start: [36.6, 9.2, 1.57], note: 'Nine of us went down on Diwali night. The lamps were left burning at the top so that we could find them. We could see them the whole time.',
        stages: [
          { k: 'do', at: [[40.4, .95, -.5], [20.6, .92, 5.2], [16.34, 1.14, -2.22]], n: 3, hold: 1.4, say: 'm_4', text: 'Light the three miners\' lamps', fx: 'candle', item: 'minelamp', keep: 1, g: { miner: 1.1 } },
          { k: 'do', at: [[5.7, 1.5, 7.2]], n: 1, hold: 2.5, text: 'Ring for the cage at the old landing', fx: 'dawnbell', snd: 'handbell', pull: 1, noisy: 6, g: { miner: 1.1 } },
          { k: 'run', path: [[8, 9.3], [13.2, 6.6], [13.2, 0], [20, -1.4], [27.2, -1.2], [27.2, 5], [28, 9.3], [33.4, 9.3], [37.6, 9]], block: [[17, 9.3], [22, 9.3]], fx: 'quake', t: 34, chase: 'miner', say: 'm_5', text: 'The roof is falling. Run to the cage!' }] }] },
  { id: 6, key: 'v', name: 'The Bride of Chandni', where: 'Thar desert, midnight', aim: 'Leave the wedding without looking back.', time: 0, who: ['churail'],
    parts: [
      { place: 'haveli', dark: 1, note: 'The groom\'s party turned back at the river. Nobody told her. She stood at the gate in her red sari and called after every lantern on the road.',
        stages: [
          { k: 'do', at: [[14, 1.0, 13.7], [19.1, .82, 19.1], [8.9, .82, 9.0], [5.4, .66, 14.6]], n: 4, hold: 1.2, say: 'v_1', text: 'Light four lamps around the courtyard', fx: 'candle', g: { churail: .6 }, meet: 'churail', tip: 'Point your torch at a thing and hold it there.', end: 'lampsOn' },
          { k: 'get', item: 'bangles', at: HAV, n: 3, say: 'v_2', text: 'Find her three bangles in the rooms', g: { churail: 1 } }] },
      { place: 'haveli', start: [21.6, 14.4, 4.71], note: 'I have photographed four hundred brides. They all look at the camera. This one looks past it, at whoever is holding it.',
        stages: [
          { k: 'do', at: [[29.7, 1.2, 15.8]], n: 1, hold: 2.4, say: 'v_3', text: 'Put the bangles in front of the tall mirror', fx: 'chime', g: { churail: .8 } },
          { k: 'odd', n: 2, hold: 1.4, say: 'v_4', text: 'One portrait has lost its eyes. Find it', g: { churail: 1.1 } },
          { k: 'do', at: [[11, 1.42, 17.6]], n: 1, hold: 1.6, text: 'Take the last photograph. Your camera is in the courtyard', fx: 'flash', g: { churail: 1.1 } },
          { k: 'run', path: [[12.5, 9.2], [12.5, 6.8], [21.5, 7.1], [21.5, 14], [21.5, 21.4], [14, 21.5], [14, 24.6], [14, 27.1]], block: [[9.5, 20], [12.5, 20], [15.5, 20], [18.5, 20], [20, 9.5], [20, 12.5], [20, 15.5], [20, 18.5], [6.5, 20]], fx: 'fire', t: 32, chase: 'churail', say: 'v_5', text: 'Run for the gate, and do not turn around!' }] }] },
  { id: 7, key: 'r', name: 'Savera', where: 'Hotel Savera, again', aim: 'Ring the dawn bell and let everybody go.', time: 4, who: ['pinto', 'cook', 'babu', 'roshni'],
    parts: [
      { place: 'ball', note: 'I looked for your name in the register, to warn you. It is already there. The ink is old. I am sorry. The caller before you.',
        stages: [
          { k: 'get', item: 'register', at: BAL, n: 3, say: 'r_1', text: 'Tear the pages with your name out of the register', g: { pinto: .8 }, meet: 'pinto' },
          { k: 'odd', n: 1, hold: 1.3, say: 'r_2', text: 'One painting has lost its eyes. Find it', g: { pinto: 1 } },
          { k: 'go', at: [19.3, 11.6], text: 'Leave by the back stairs. Do not run', g: { pinto: 1.1, babu: .8 } }] },
      { place: 'cellar', note: 'Mr Pinto locked the cellar door that night. To save the rest, he said. He never said it twice.',
        stages: [
          { k: 'hunt', item: 'specs', at: [[2.6, .92, 3.5], [6.4, .78, 11.35], [5.4, 1.08, 13.5], [12.0, 1.08, 13.2], [16.6, .82, 3.4], [2.35, .78, 9]], n: 1, loop: 'chime', say: 'r_3', text: 'The cook lost his spectacles. Listen for the chime', g: { cook: 1 }, meet: 'cook' },
          { k: 'free', who: 'cook', text: 'Give him his spectacles. Reach him without running or winding the torch', g: { cook: 1 } },
          { k: 'do', at: [[15.8, .9, 12.6]], n: 1, hold: 2.6, text: 'Light the boiler', fx: 'boiler', g: { babu: 1 }, end: 'lampsOn' },
          { k: 'go', at: [10.2, 14.6], text: 'Go back up the stairs', g: { babu: 1.1 } }] },
      { place: 'ball', dark: 1, note: 'If the dawn bell rings, everyone may leave. That is all savera means. Morning.',
        stages: [
          { k: 'get', item: 'keys', at: [[21.6, .8, -1.95], [16.5, .79, 11.1], [2, .79, 2.8]], n: 3, text: 'Find the three tower keys', g: { pinto: 1, babu: .9 } },
          { k: 'do', at: LAMPS.slice(0, 4), n: 4, hold: 1, text: 'Light the ballroom, so that they can find the way', fx: 'candle', g: { pinto: 1.2, roshni: .7 } },
          { k: 'do', at: [[-2.6, 1.35, 6.5]], n: 1, hold: 7, say: 'r_4', text: 'Ring the dawn bell. Do not stop', fx: 'dawnbell', noisy: 9, g: { pinto: 1.35 }, pull: 1, end: 'dawn' }] }] },
];
export const FREED = { cook: ['Khansama', 'So that is your face. You are thin. Did nobody feed you?', 'Khansama lets you pass.'] };
// the night shift without end: stages are drawn from these, harder every hour
export const SHIFT = {
  lobby: [{ k: 'get', item: 'fuse', at: LOB, n: 2, text: 'Find two fuses' }, { k: 'do', at: [[2.6, 1.9, 9.85], [9.4, 1.9, 9.85], [15, 1.9, 12.85], [19, 1.9, 12.85], [20, 1.9, -2.85]], n: 2, hold: 1.6, text: 'Latch the windows', fx: 'latch', loop: 'bang' }, { k: 'hunt', item: 'handbell', at: [[18.2, .58, 2.0], [23.2, .02, 7.4], [2.4, .02, 8.6], [13.0, .81, -1.5]], n: 1, loop: 'handbell', text: 'Follow the ringing bell' }, { k: 'do', at: [[6.9, 1.22, 1.2]], n: 1, hold: .8, text: 'Answer the telephone', fx: 'pickup', loop: 'ring' }],
  guest: [{ k: 'rooms', rooms: [301, 302, 303, 305, 306, 313], pick: 2, at: ROOM, hold: 1.1, loop: 'roombell', text: 'Room # is ringing. Switch off the bell' }, { k: 'odd', n: 1, hold: 1.4, text: 'Find the painting that has lost its eyes' }, { k: 'hunt', item: 'musicbox', at: [[3.9, .8, 14.7], [9.9, .8, 14.7], [15.9, .8, 14.7], [6.2, .8, 2.55], [15.2, .8, 7.65]], n: 1, loop: 'musicbox', text: 'Stop the music box' }, { k: 'get', item: 'keys', at: GUE, n: 2, text: 'Find two lost room keys' }],
  cellar: [{ k: 'do', at: [[8.75, 1.16, 11.8], [11.75, 1.16, 12.0], [.35, 1.16, 6.2], [18.65, 1.16, .9]], n: 2, hold: 2.2, text: 'Close two valves', fx: 'valve', noisy: 5 }, { k: 'get', item: 'fuse', at: CEL, n: 2, text: 'Find two fuses' }, { k: 'do', at: [[2.2, 1.0, .75], [5.0, 1.0, .75]], n: 2, hold: 1.6, text: 'Turn off the stoves', fx: 'stove', noisy: 3 }],
  ball: [{ k: 'do', at: LAMPS, n: 3, hold: 1.1, text: 'Light three lamps', fx: 'candle' }, { k: 'odd', n: 1, hold: 1.3, text: 'Find the painting that has lost its eyes' }, { k: 'get', item: 'register', at: BAL, n: 2, text: 'Find two torn pages' }],
};
