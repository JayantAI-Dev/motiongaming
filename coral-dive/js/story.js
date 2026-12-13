// Story mode: ten dives for the reef survey boat. Each dive starts in a zone, ends at a glowing
// survey marker, and has two missions. Reaching the marker = 1 star, each mission = 1 more.
// Captain Anu runs the survey boat; you are the new diver.
export const LEVELS = [
  {
    t: 'First Breath', zone: 'Coral Garden', d0: 5, len: 260,
    brief: 'Welcome aboard. Before we survey anything, I need to see you swim. Follow the pearls to the glowing marker, and keep an eye on your air.',
    win: 'Good strokes. You are a natural. Tomorrow we start counting fish.',
    m: [{ k: 'pearls', n: 15, t: 'Collect 15 pearls' }, { k: 'photo', s: 'bluetang', t: 'Photograph a blue tang' }],
  },
  {
    t: 'Reef Census', zone: 'Coral Garden', d0: 250, len: 400,
    brief: 'Scientists on shore need a census of this reef. Photograph anything that swims. Hold a creature in the circle until the ring fills.',
    win: 'Lovely pictures. The tangs and snappers are doing well here.',
    m: [{ k: 'species', n: 3, t: 'Photograph 3 different creatures' }, { k: 'pearls', n: 30, t: 'Collect 30 pearls' }],
  },
  {
    t: 'Ghost Nets', zone: 'Coral Garden', d0: 2120, len: 480, nets: 0.45,
    brief: 'Fishing nets lost in a storm are drifting over the reef and trapping turtles. If you swim into one, keep stroking to cut it free. We want them gone.',
    win: 'Every net you cut is a turtle saved. Thank you.',
    m: [{ k: 'nets', n: 2, t: 'Cut 2 ghost nets free' }, { k: 'nostings', t: 'No jellyfish stings' }],
  },
  {
    t: 'Into the Kelp', zone: 'Kelp Forest', d0: 720, len: 420, cur: 0.4,
    brief: 'Past the garden the kelp grows taller than a house. Warm currents run through it: find one and let it carry you.',
    win: 'The kelp forest is healthy. Now, there is someone in there I want you to meet.',
    m: [{ k: 'current', t: 'Ride a current' }, { k: 'pearls', n: 25, t: 'Collect 25 pearls' }],
  },
  {
    t: "The Turtle's Path", zone: 'Kelp Forest', d0: 960, len: 400,
    brief: 'An old green turtle has used this path for fifty years. Find her, photograph her for our records, and do not rush: save your air.',
    win: 'That is Dadi Kachua. She remembers this reef when it was twice the size.',
    m: [{ k: 'photo', s: 'turtle', t: 'Photograph the sea turtle' }, { k: 'airEnd', n: 40, t: 'Finish with 40% air or more' }],
  },
  {
    t: 'Last Breath', zone: 'Kelp Forest', d0: 760, len: 600, air: 70,
    brief: 'Your tank was only partly filled this morning. You start with 70% air. Find the bubbles rising from the vents and breathe.',
    win: 'Calm under pressure. That is what makes a real diver.',
    m: [{ k: 'air', n: 4, t: 'Breathe from 4 air bubbles' }, { k: 'pearls', n: 40, t: 'Collect 40 pearls' }],
  },
  {
    t: 'The Drop-off', zone: 'The Drop-off', d0: 1420, len: 500,
    brief: 'Here the reef ends and the sea falls away into deep blue. Mantas glide along the edge, and the sardines gather in shoals.',
    win: 'The blue is where the big ones live. I heard something on the hydrophone last night...',
    m: [{ k: 'photo', s: 'manta', t: 'Photograph the manta ray' }, { k: 'photo', s: 'sardine', t: 'Photograph the sardine shoal' }],
  },
  {
    t: 'Song in the Blue', zone: 'The Drop-off', d0: 3520, len: 650,
    brief: 'A humpback whale is singing off the edge. Swim out, stay calm, and photograph her as she passes. Listen for the song.',
    win: 'She came so close! Her song will be on the radio in Kochi tonight.',
    m: [{ k: 'photo', s: 'whale', t: 'Photograph the humpback whale' }, { k: 'score', n: 2500, t: 'Score 2,500 points' }],
  },
  {
    t: 'Midnight Reef', zone: 'Midnight Reef', d0: 2820, len: 520,
    brief: 'At night the reef lights up: plankton, corals and jellyfish all glow. Beautiful, but the jellyfish sting. Watch them.',
    win: 'Not one sting. The night reef is all yours now.',
    m: [{ k: 'photo', s: 'jelly', t: 'Photograph a jellyfish' }, { k: 'nostings', t: 'No jellyfish stings' }],
  },
  {
    t: 'Home Current', zone: 'Midnight Reef', d0: 3000, len: 760, nets: 0.3,
    brief: 'Last dive of the survey. Swim the whole night reef out to the blue, cut any nets you find, and bring us home a full bag of pearls.',
    win: 'Survey complete. This reef is in good hands: yours. Welcome to the crew, diver.',
    m: [{ k: 'pearls', n: 50, t: 'Collect 50 pearls' }, { k: 'nets', n: 2, t: 'Cut 2 ghost nets free' }],
  },
];

export function loadStory() { try { return JSON.parse(localStorage.getItem('cd-story') || '{}') } catch (e) { return {} } }
export function saveStory(s) { try { localStorage.setItem('cd-story', JSON.stringify(s)) } catch (e) {} }
export function totalStars(s = loadStory()) { return Object.values(s).reduce((a, b) => a + b, 0) }
export function unlocked(i, s = loadStory()) { return i === 0 || (s[i - 1] || 0) > 0 }

// progress of one mission: {ok, v, n} given the run stats
export function missionState(m, R) {
  switch (m.k) {
    case 'pearls': return { ok: R.pearls >= m.n, v: Math.min(R.pearls, m.n), n: m.n };
    case 'photo': return { ok: R.species.has(m.s), v: R.species.has(m.s) ? 1 : 0, n: 1 };
    case 'species': return { ok: R.species.size >= m.n, v: Math.min(R.species.size, m.n), n: m.n };
    case 'nets': return { ok: R.nets >= m.n, v: Math.min(R.nets, m.n), n: m.n };
    case 'air': return { ok: R.airs >= m.n, v: Math.min(R.airs, m.n), n: m.n };
    case 'current': return { ok: R.rode, v: R.rode ? 1 : 0, n: 1 };
    case 'score': return { ok: R.score >= m.n, v: Math.min(R.score, m.n), n: m.n };
    case 'nostings': return { ok: R.done ? R.stings === 0 : R.stings === 0, v: R.stings, n: 0, fail: R.stings > 0 };
    case 'airEnd': return { ok: R.done && R.airEnd >= m.n, v: Math.round(R.air), n: m.n, live: !R.done };
  }
  return { ok: false, v: 0, n: 1 };
}
