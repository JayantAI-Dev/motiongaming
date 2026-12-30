// How the four places look. fog: thickness, extra thickness near the bottom, how fast that fades upwards.
export const LOOK = {
  van: { fog: [.0045, .030, .20], shaft: 1.0, fogC: [1, 1.02, .98], ex: 1.05, sat: 1.12, tint: [1.02, 1, .95], bloom: .5, vig: .35, stone: [1.02, .96, .80], stone2: [.62, .66, .56], moss: 1, wet: .25, gold: 0, floor: 'moss' },
  jal: { fog: [.005, .030, .22], shaft: 1.1, fogC: [.92, 1.03, 1.08], ex: 1.2, sat: 1.1, tint: [.98, 1, 1.03], bloom: .5, vig: .4, stone: [.92, .92, .84], stone2: [.48, .60, .60], moss: .55, wet: .8, gold: 0, floor: 'water' },
  agni: { fog: [.006, .022, .16], shaft: 1.0, fogC: [1, .95, .92], ex: 1.25, sat: 1.05, tint: [1, .98, 1.02], bloom: .7, vig: .45, stone: [.52, .47, .46], stone2: [.30, .28, .29], moss: 0, wet: .1, gold: .25, floor: 'lava' },
  hem: { fog: [.0035, .020, .20], shaft: 1.3, fogC: [1, .95, .86], ex: 1.62, sat: 1.08, tint: [1.0, 1, 1.0], bloom: .65, vig: .42, stone: [1.12, 1.04, .92], stone2: [.84, .76, .66], moss: 0, wet: .15, gold: 1, floor: 'gold' },
};
