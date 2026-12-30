// The story and the twelve missions. Points are names from places.js. A man: [model, where, { walk, face, role, ... }].
export const CAST = { revati: 'Revati', dorje: 'Dorje', nafisa: 'Dr. Nafisa', broker: 'Seth Mahipal', par: 'Parchhai', madhav: 'Madhav' };
export const STORY = [
  'Three years ago, at Zorang Pass, Revati Negi held her breath one second too long. Her brother Madhav was leading the last people down. A marksman nobody ever saw took one shot. They call that marksman Parchhai, the Shadow.',
  'Revati put the rifle away. She taught at the village school.',
  'This winter a letter came. Dr. Nafisa Rahman has seen the books of Seth Mahipal, the man who sells weapons to anyone who pays. She will speak in court in nine days. Every road to the court is his.',
  'Dorje was her spotter then. He is her spotter now. "One breath," he says. "One bullet. The way Madhav taught you."',
];
export const PARTS = [
  { place: 'pass', name: 'Zorang Pass', sub: 'Dawn. The train is the only noise for twenty kilometres.' },
  { place: 'port', name: 'Kala Bandar', sub: 'Midnight. A storm, and a boat that must not arrive.' },
  { place: 'city', name: 'Purana Shahar', sub: 'Diwali. Ten thousand lamps, and one man with a phone.' },
  { place: 'dam', name: 'Neelkhad Dam', sub: 'The last road. The fog is so thick that glass shines in it.' },
];
const g = (k, at, o = {}) => ({ k, at, ...o }), folk = (k, at, o = {}) => ({ k, at, folk: 1, ...o });
// star 2: nobody ever raises the alarm (quiet) or you are never hit (nohit). star 3: the mission's own task
export const MISSIONS = [
  { id: 1, place: 'pass', name: 'First Breath', brief: 'Two sentries wait for Dr. Nafisa\'s train. Take them while the train is loud, and nobody will ever know you were here.', s2: 'quiet', s3: ['acc', 'Do not miss once'], wind: 0, mags: 3, learn: 1, say: 'm1',
    steps: [
      { text: 'Breathe in to look. Take the man by the road', any: 1, men: [g('g1', 'y2')], cue: ['d1a', 'd1b'], done: 'd1c' },
      { text: 'Wait for the train. Then take both men in the yard', men: [g('g2', 'y4', { face: -60 }), g('g4', 'y1', { face: 60 })], cue: ['d1d'], done: 'd1e' },
      { text: 'The balcony, and the man who walks. Only under the train', men: [g('g1', 'b1', { face: 0 }), g('g3', 'y3', { walk: ['y3', 'y2'] })], cue: ['d1f'], done: 'd1g' }] },
  { id: 2, place: 'pass', name: 'The Lorry', brief: 'A lorry of rifles is coming up to cut off the station. Clear the men who can see the road, then stop the engine.', s2: 'nohit', s3: ['head', 'Three clean shots to the head', 3], wind: 0, mags: 4, say: 'm2',
    steps: [
      { text: 'Tower and signal cabin, under the train', men: [g('g1', 'w1'), g('g3', 's1')], cue: ['d2a'], done: 'd2b' },
      { text: 'Two shots into the engine before it is through', loud: 1, veh: { k: 'lorry', path: ['r0', 'r1', 'r1b', 'r2', 'r3', 'r4', 'r5'], v: 6.2, hp: 2 }, cue: ['d2c'], done: 'd2d' },
      { text: 'They know. Duck when a ring closes', loud: 1, hot: 1, men: [g('g2', 'y3', { from: 'r2' }), g('g4', 'y2', { from: 'r3' }), g('g1', 'y4', { from: 'r2' }), g('g3', 'y1', { from: 'r4' })], cue: ['d2e'], done: 'd2f' }] },
  { id: 3, place: 'pass', name: 'Glint', brief: 'Another marksman is in the station. The low sun is on his glass. Find him before he finds you, then walk Dr. Nafisa to her train.', s2: 'nohit', s3: ['time', 'Take the marksman within 60 seconds', 60], wind: 2, mags: 4, say: 'm3',
    steps: [
      { text: 'Find the glint. Duck before he shoots', loud: 1, duel: { k: 'sannata', spots: ['n2', 's2', 'n1', 'w1', 'p3'], hp: 1, t: 4.2 }, cue: ['d3a', 'd3b'], done: 'd3c' },
      { text: 'Dr. Nafisa is walking. Nobody may aim at her', loud: 1, vip: { k: 'asha', path: ['p1', 'p2', 'p3'], v: .95 }, foes: [[.10, g('g2', 'y2', { from: 'y3' })], [.34, g('g4', 'y4', { from: 'c1' })], [.58, g('g1', 'y1', { from: 'y5' })], [.76, g('g3', 's1', { from: 's2' })]], cue: ['d3d'], done: 'd3e' }] },
  { id: 4, place: 'port', name: 'Under the Thunder', brief: 'The harbour is Mahipal\'s. Five of his men stand between the gate and the pier. Count after the lightning. Shoot with the thunder.', s2: 'quiet', s3: ['acc', 'Do not miss once'], wind: 0, mags: 4, say: 'm4',
    steps: [
      { text: 'The two on the quay, with the thunder', men: [g('g1', 'a2', { face: -40 }), g('g3', 'a5', { face: 40 })], cue: ['d4a', 'd4b'], done: 'd4c' },
      { text: 'The one on the boxes, and the walker below', men: [g('g2', 't1'), g('g4', 'b3', { walk: ['b3', 'b2'] }), g('g1', 'c3')], cue: ['d4d'], done: 'd4e' }] },
  { id: 5, place: 'port', name: 'Lights Out', brief: 'Joseph, our man in the customs house, must cross the yard. Put out the lamps for him. In the dark he is only rain.', s2: 'quiet', s3: ['time', 'Finish in under 3 minutes', 180], wind: 2, mags: 5, say: 'm5',
    steps: [
      { text: 'Shoot out the four lamps, with the thunder', lamps: ['q2', 'q3', 'q5', 'q6'], men: [g('g2', 'd5')], cue: ['d5a'], done: 'd5b' },
      { text: 'The man on the crane sees everything', men: [g('sannata', 'k2', { face: 0, mark: 1 })], cue: ['d5c'], done: 'd5d' },
      { text: 'Joseph is crossing. Keep every rifle off him', loud: 1, vip: { k: 'joseph', path: ['wk1', 'wk2', 'wk3', 'wk4', 'wk5'], v: 1.35 }, foes: [[.12, g('g1', 'b2', { from: 'c1' })], [.36, g('g3', 'b4', { from: 'c3' })], [.55, g('g4', 'b1', { from: 'b2' })], [.72, g('g2', 'b5', { from: 'b4' })]], cue: ['d5e'], done: 'd5f' }] },
  { id: 6, place: 'port', name: 'The Black Boat', brief: 'There is a bomb on the boat, and a man on shore with his thumb on it. He is the one without a rifle. Him first. Then the engine.', s2: 'nohit', s3: ['left', 'Finish with 8 bullets left', 8], wind: 3, mags: 4, say: 'm6',
    steps: [
      { text: 'Find the man with no rifle', pick: 1, limit: 75, men: [folk('imran', 'c4', { target: 1 }), g('g1', 'a3', { face: 20 }), g('g3', 'a4', { face: -20 }), g('g4', 'b5'), g('g2', 't2')], cue: ['d6a', 'd6b'], done: 'd6c' },
      { text: 'Three shots into the engine. Lead it', loud: 1, veh: { k: 'boat', path: ['sea1', 'sea2', 'sea3'], v: 5.2, hp: 3 }, cue: ['d6d'], done: 'd6e' }] },
  { id: 7, place: 'city', name: 'One Face', brief: 'Mahipal\'s paymaster is in the festival crowd with the list of every witness. Dorje has his description, a piece at a time. Be certain.', s2: 'quiet', s3: ['time', 'Find the paymaster within 70 seconds', 70], wind: 0, mags: 2, say: 'm7',
    steps: [
      { text: 'Listen. Find the one who fits', pick: 1, limit: 110, wrong: 'That was not him. Someone innocent is down.', clues: [[2, 'c7a'], [16, 'c7b'], [30, 'c7c']], men: [folk('uncle', 's3', { target: 1, walk: ['s3', 's7', 's10'] }), folk('kabir', 's2'), folk('imran', 's6', { walk: ['s6', 's9'] }), folk('dev', 's4'), folk('joseph', 's8', { walk: ['s8', 's4'] }), folk('nisha', 's5'), folk('tara', 's11'), folk('meera', 's1', { walk: ['s1', 's5'] }), folk('kabir', 's9'), folk('dev', 's7'), folk('imran', 's11', { dx: 2 }), folk('nisha', 's2', { dx: 1.2 })], cue: ['d7a'], done: 'd7b' },
      { text: 'His guards are on the roofs. Under the fireworks', men: [g('g1', 'ra'), g('g3', 'rb')], cue: ['d7c'], done: 'd7d' }] },
  { id: 8, place: 'city', name: 'Fireworks', brief: 'Six rifles on the rooftops above ten thousand people. The sky is your cover. If the crowd runs, it will be a stampede.', s2: 'quiet', s3: ['head', 'Four clean shots to the head', 4], wind: 2, mags: 4, say: 'm8',
    steps: [
      { text: 'Two roofs near you, with the fireworks', men: [g('g2', 'ra2', { walk: ['ra2', 'ra'] }), g('g4', 'rb2')], folk: 1, cue: ['d8a'], done: 'd8b' },
      { text: 'Four at the back. They can see each other', men: [g('g1', 're'), g('g3', 'rf'), g('g2', 'rg'), g('sannata', 'rh', { mark: 1 })], cue: ['d8c'], done: 'd8d' }] },
  { id: 9, place: 'city', name: 'Two in One Breath', brief: 'They have Tara and old Dev behind two windows. If one man falls, the other will fire. Both, before the second can turn his head.', s2: 'nohit', s3: ['acc', 'Do not miss once'], wind: 2, mags: 3, say: 'm9',
    steps: [
      { text: 'Two windows. Both men inside three seconds', loud: 1, pair: 3, men: [g('g3', 'wf1', { calm: 1 }), g('g1', 'wd1', { calm: 1 })], cue: ['d9a', 'd9b'], done: 'd9c' },
      { text: 'They are out. Cover them across the square', loud: 1, vip: { k: 'tara', path: ['e1', 's6', 's7', 's4', 'e4'], v: 1.8 }, foes: [[.08, g('g2', 'wg1')], [.30, g('g4', 's1', { from: 'e3' })], [.52, g('g1', 'wh2')], [.72, g('g3', 's8', { from: 'e2' })]], cue: ['d9d'], done: 'd9e' }] },
  { id: 10, place: 'dam', name: 'Fog', brief: 'Four men hold the dam road. The sluice siren covers a shot. The fog comes and goes. So does your chance.', s2: 'quiet', s3: ['breath', 'Never run out of breath'], wind: 3, mags: 4, say: 'm10', thick: 1,
    steps: [
      { text: 'The two on the gate walk, under the siren', men: [g('g1', 'g1'), g('g2', 'g3', { walk: ['g3', 'g2'] })], cue: ['da1'], done: 'da2' },
      { text: 'The road below, and the tower window', men: [g('g3', 'd5', { walk: ['d5', 'd4'] }), g('g4', 'd8'), g('sannata', 'wl', { mark: 1 })], cue: ['da3'], done: 'da4' }] },
  { id: 11, place: 'dam', name: 'The Long Walk', brief: 'A hundred and forty metres of open road. Dr. Nafisa has to walk every one of them, and Mahipal knows it.', s2: 'vip', s3: ['acc2', 'Hit with four shots out of five'], wind: 3, mags: 6, say: 'm11',
    steps: [
      { text: 'Walk her across', loud: 1, vip: { k: 'asha', path: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9'], v: 1.55 }, foes: [[.05, g('g1', 'd4', { from: 'd5' })], [.20, g('g2', 'g1', { from: 'g2' })], [.32, g('g3', 'wr')], [.44, g('g4', 'd8', { from: 'd9' })], [.56, g('sannata', 'wi')], [.66, g('g2', 'g3', { from: 'g2' })], [.78, g('g1', 'wq')]], cue: ['db1'], done: 'db2' },
      { text: 'A jeep behind her. Stop it', loud: 1, veh: { k: 'jeep', path: ['d1', 'd9'], v: 8, hp: 2 }, cue: ['db3'], done: 'db4' }] },
  { id: 12, place: 'dam', name: 'Parchhai', brief: 'Five pieces of glass shine in the fog. Four are mirrors. Mirrors do not breathe.', s2: 'nohit', s3: ['decoy', 'Never shoot a mirror'], wind: 3, mags: 5, say: 'm12',
    steps: [
      { text: 'Find the glint that breathes', loud: 1, duel: { k: 'sannata', spots: ['wl', 'wq', 'wi', 'wc', 'g3', 'wr'], hp: 3, t: 4.4, mirrors: 4 }, cue: ['dc1', 'dc2'], done: 'dc3' },
      { text: 'One breath. One bullet. Wait until he leans out', loud: 1, last: 1, limit: 80, shield: { k: 'ustad', who: 'asha', at: 'd6' }, wrong: 'Dr. Nafisa is down.', cue: ['dc4', 'dc5'], done: 'dc6' }] },
];
export const END = ['On the ninth day Dr. Nafisa Rahman spoke for six hours. Nobody interrupted her.', 'Revati went back up to Zorang Pass in the spring. She found the place where Madhav had waited, and she sat there until the evening train.', 'Then she breathed out.'];
// everything that is said. [who, words]
export const LINES = {
  m1: ['dorje', 'Zorang Pass. Of all places. You do not have to hold it as long as last time, Revati. Just once.'],
  d1a: ['dorje', 'Look through the glass. That is your breath. While you hold it, the world stands still.'], d1b: ['dorje', 'When it burns, let go. Look away. Breathe. Then again.'], d1c: ['dorje', 'Down. Good. That one was alone. The others are not.'],
  d1d: ['dorje', 'Watch the strip at the top. When the train is on it, nobody hears you. Before that, they all do.'], d1e: ['dorje', 'Both. They think it was the train.'], d1f: ['dorje', 'The one who walks will find the other one. Think about who falls first.'], d1g: ['dorje', 'The platform is empty. She is on that train, Revati. You did that.'],
  m2: ['dorje', 'Lorry on the lower road. Twenty rifles in the back. If it reaches the tunnel, nobody leaves this valley.'], d2a: ['dorje', 'Two men can see the bend. Tower on the right, and the red cabin.'], d2b: ['dorje', 'The bend is blind now.'], d2c: ['dorje', 'Here it comes. The bonnet, not the cab. Aim ahead of it.'], d2d: ['dorje', 'Engine is gone. They are getting out!'], d2e: ['dorje', 'They are looking for you. When I say down, you go down.'], d2f: ['revati', 'That was the last one. My hands are steady, Dorje. I had forgotten.'],
  m3: ['dorje', 'Do not move. Somebody is lying very still down there. Just like you.'], d3a: ['dorje', 'The sun is low. His glass will catch it. A small white star, that is all you get.'], d3b: ['dorje', 'When it grows, get down. Then find him again. He never stays.'], d3c: ['revati', 'That was not Parchhai. Parchhai would not have missed.'], d3d: ['nafisa', 'I am walking now. I will not look up. I know you are there.'], d3e: ['nafisa', 'I am on board. Whoever you are. Thank you.'],
  m4: ['dorje', 'The train took her as far as the sea. The harbour belongs to Mahipal, down to the ropes.'], d4a: ['dorje', 'First the lightning. Then you count. Then the thunder, and then you.'], d4b: ['revati', 'I know how thunder works, Dorje.'], d4c: ['dorje', 'Two down, and only the rain noticed.'], d4d: ['dorje', 'One on the blue boxes. One walks under him. One is far back. Mind the walker.'], d4e: ['dorje', 'Pier is open. She is through the gate.'],
  m5: ['dorje', 'Joseph has the shipping papers. He also has four lamps on him.'], d5a: ['dorje', 'The lamps in the middle of the yard. Glass is loud too. Wait for the thunder.'], d5b: ['dorje', 'Dark. Beautiful.'], d5c: ['dorje', 'Up on the crane. He has glass like yours. Do not stay in it.'], d5d: ['dorje', 'Crane is empty. Joseph, go.'], d5e: ['dorje', 'He is walking. When somebody aims at him, you will see it. Be quicker.'], d5f: ['dorje', 'He made it. He is laughing. He is actually laughing.'],
  m6: ['broker', 'Marksman. You have cost me a train and a harbour. So I am sending you a boat.'], d6a: ['dorje', 'It blows when he presses, or when it touches the quay. Him first.'], d6b: ['dorje', 'All of them carry rifles. He does not. Look at the hands.'], d6c: ['dorje', 'He is down. The boat is still coming!'], d6d: ['dorje', 'Engine is at the back. Three hits. Aim ahead of it, it is fast.'], d6e: ['revati', 'It is drifting. Tell her to breathe, Dorje. Tell her I am.'],
  m7: ['dorje', 'Diwali. We walked her into the brightest night of the year. And somewhere down there is the man who pays for all of it.'], d7a: ['dorje', 'I am getting it piece by piece. Do not shoot until you are sure. I mean it.'], c7a: ['dorje', 'It is a man. He is not wearing blue.'], c7b: ['dorje', 'Light trousers. Nearly white.'], c7c: ['dorje', 'A red shirt! Red, with a pattern!'], d7b: ['dorje', 'That was him. The list is on the stones. Our people have it.'], d7c: ['dorje', 'Two of his on the near roofs, left and right. Wait for the sky.'], d7d: ['dorje', 'The music never stopped. Listen.'],
  m8: ['par', 'Revati Negi. I wondered who breathes like that. I knew somebody who did.'], d8a: ['dorje', 'Do not listen to it. Near roofs first, left and right.'], d8b: ['dorje', 'Good. The children are still dancing.'], d8c: ['dorje', 'Four at the back, and each one can see the next. One of them has glass.'], d8d: ['revati', 'It said it knew somebody who breathed like me.'],
  m9: ['broker', 'I have an old man and a girl. You have one rifle. Do the sum.'], d9a: ['dorje', 'Third floor in the middle, and the house on the right. One breath for both.'], d9b: ['dorje', 'Look at the first. Look at the second. Go back and forth until your hand knows the way.'], d9c: ['dorje', 'Both! Both of them! Run, Tara!'], d9d: ['dorje', 'She is crossing. Windows, doors, everything.'], d9e: ['revati', 'Tell Dev the sum was wrong.'],
  m10: ['dorje', 'Neelkhad Dam. Behind it is the court. The fog is on their side today.'], da1: ['dorje', 'Up on the gate walk. When the sluices open, the siren goes. That is your train now.'], da2: ['dorje', 'I can hear you breathe on the radio. That is good. Keep doing it.'], da3: ['dorje', 'The road, and the left tower. The one in the tower has glass.'], da4: ['par', 'You wait well. He waited well too. Your brother.'],
  m11: ['nafisa', 'They told me there would be a car.'], db1: ['dorje', 'There is no car. There is us. Go, doctor. Slowly.'], db2: ['nafisa', 'I can see the other side.'], db3: ['dorje', 'Jeep! Behind her! Stop it!'], db4: ['dorje', 'She is behind the wall. One more, Revati. Only one more.'],
  m12: ['par', 'One shot at Zorang. You held your breath, and I let mine go. That was all the difference.'], dc1: ['dorje', 'I see five lights in the fog. Four of them are mirrors.'], dc2: ['revati', 'Mirrors do not breathe.'], dc3: ['par', 'Ah. There it is. You breathed out.'], dc4: ['broker', 'She walks with me, or she does not walk! Do you hear me, marksman?'], dc5: ['dorje', 'He looks out from behind her. Left, then right. You have all the time in the world.'], dc6: ['revati', 'It is over, Madhav. We are going down now.'],
  wind: ['dorje', 'Wind. Look at the arrow.'], loud: ['dorje', 'They heard that!'], body: ['dorje', 'He has found the body.'], alarm: ['dorje', 'They know. Keep moving, keep low.'], down: ['dorje', 'Down! Get down!'], hit: ['dorje', 'Revati! Are you hit?'], aimv: ['dorje', 'Somebody is aiming!'], low: ['dorje', 'Last magazine.'], gasp: ['dorje', 'Breathe, Revati. Breathe.'], fail: ['dorje', 'Come back up. We go again.'], thick: ['dorje', 'Fog is closing. Wait for it.'],
};
export const mission = id => MISSIONS.find(m => m.id === id);
export const STARS = { quiet: 'Nobody raises the alarm', nohit: 'You are never hit', vip: 'Dr. Nafisa is never hit' };
