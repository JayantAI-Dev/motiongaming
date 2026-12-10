// The story: a Class 8 school trip to the Kalapahar caves. The cave lights fail. Everyone gets out except your best
// friend Kabir, who ran ahead to "win". You take the candle from the little shrine at the gate and go in after him,
// following the chalk arrows and notes he leaves on the walls. The notes are the collectibles.
export const STORY = [
  {
    pose: 'run', moods: ['smirk', 'grin', 'grin'],
    intro: [
      'Class 8 trip to the Kalapahar caves. The guide said, "Stay together." Kabir said, "Race you to the end."',
      'Then every light in the cave went out.',
      'Everyone came back out the way we came in. Everyone except Kabir. So I took the candle from the little shrine at the gate, and I went in after him.',
    ],
    outro: 'A chalk arrow on the wall, in Kabir\'s terrible handwriting: "THIS WAY, SLOWPOKE."',
    pages: [
      'If you\'re reading this, I\'m ahead of you. Obviously. — K',
      'The wind keeps blowing my match out. If you stand still, the flame grows back. Science! — K',
      'Found a pile of glowing red coals on the floor. Free fire. Remember that. — K',
    ],
  },
  {
    pose: 'chalk', moods: ['grin', 'shout', 'smirk'],
    intro: [
      'The walls here have cracks that whistle, like Ma\'s pressure cooker.',
      'Kabir\'s arrows go straight on. At least he picked one route and stuck to it.',
    ],
    outro: 'Behind the stone door, a sweet wrapper. Kabir\'s favourite. He\'s close.',
    pages: [
      'The wind comes in a rhythm. Count it: one, two, three, GO. Works every time. — K',
      'A stone door that opens with fire?! This place is literally a video game. — K',
      'Phone at 4%. Saving it for a selfie at the exit. — K',
    ],
  },
  {
    pose: 'selfie', moods: ['scared', 'shout', 'grin'],
    intro: [
      'Narrow ledges over a drop I can\'t see the bottom of. I can hear water far below.',
      'Kabir wrote on the wall: "KEEP TO THE STOAN." He means stone. He can\'t spell, but he\'s right.',
    ],
    outro: 'The tunnel behind me is gone. Good thing I wasn\'t planning to go back.',
    pages: [
      'Do NOT look down. I looked down. Big mistake. — K',
      'The roof made a noise like my dad\'s scooter. Then it fell. If you hear that, keep walking. — K',
      'Phone at 1%. Took the selfie anyway. Hair is a disaster. — K',
    ],
  },
  {
    pose: 'shout', moods: ['grin', 'grin', 'shout'],
    intro: [
      'Water drips from the roof of this hall, and bats sleep in the cracks.',
      'Somewhere ahead, very faint, someone is singing the school song. Badly. It\'s him.',
    ],
    outro: 'I shout his name. Far away, a voice shouts back: "FINALLY!"',
    pages: [
      'Drops from the roof hit my match. Watch for shiny bits on the ceiling. — K',
      'Bats! They fly in a line, like the school bus. Just step out of the way. — K',
      'I can hear you calling. I\'m in the cave with the moths. I\'m okay. Kind of. — K',
    ],
  },
  {
    pose: 'sit', moods: ['smirk', 'grin', 'scared'],
    intro: [
      'Moths everywhere, all chasing the only light in the mountain. Mine.',
      'And there, at the very end, a voice: "Is that a candle? Is that YOU?"',
    ],
    outro: 'Daylight. And Kabir, sitting on a rock by the exit, hugging his knees.',
    pages: [
      'Moths love light. Keep walking and they get bored. — K',
      'I can see your light behind me. Don\'t you dare let it go out. — K',
      'Okay. I\'m a bit scared. Hurry up. Please. — K',
    ],
  },
];

export const EPILOGUE_POSE = 'cheer';
export const EPILOGUE = [
  '"You took your time," Kabir said. "You took the wrong turn," I said.',
  'Outside, Ma\'am was counting heads for the twentieth time. "Twenty-nine… thirty." The whole class cheered.',
  'Kabir looked at the candle, still burning. "Next trip," he said, "I\'m holding that."',
];

// Story pictures (Gemini art), keyed by scene pose. Each scene is shown as a slow camera move over the
// picture: one framing per subtitle line (x%, y% = the point the camera drifts to, z = zoom).
export const PICS = {
  run:    { src: 'img/k2-grin.jpg',   shots: [{ x: 50, y: 40, z: 1.04 }, { x: 46, y: 34, z: 1.14 }, { x: 54, y: 46, z: 1.22 }] },
  chalk:  { src: 'img/k1-chalk.jpg',  shots: [{ x: 50, y: 50, z: 1.04 }, { x: 70, y: 38, z: 1.2 }, { x: 36, y: 40, z: 1.16 }] },
  selfie: { src: 'img/k3-selfie.jpg', shots: [{ x: 50, y: 50, z: 1.04 }, { x: 62, y: 30, z: 1.2 }, { x: 30, y: 48, z: 1.12 }] },
  shout:  { src: 'img/k4-shout.jpg',  shots: [{ x: 50, y: 50, z: 1.04 }, { x: 46, y: 34, z: 1.22 }, { x: 34, y: 62, z: 1.12 }] },
  sit:    { src: 'img/k5-hug.jpg',    shots: [{ x: 50, y: 55, z: 1.04 }, { x: 46, y: 42, z: 1.2 }, { x: 62, y: 66, z: 1.18 }] },
  cheer:  { src: 'img/k6-out.jpg',    shots: [{ x: 50, y: 50, z: 1.04 }, { x: 52, y: 36, z: 1.16 }, { x: 40, y: 30, z: 1.1 }, { x: 50, y: 48, z: 1.22 }] },
};
