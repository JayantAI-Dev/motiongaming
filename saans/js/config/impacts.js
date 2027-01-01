// What flies up where a bullet lands. c: colour of the dust. dust, chips, sparks: how many. up: how strongly it is thrown. mark: [cell in the sheet of marks, size in m]. snd: its sound, v: how loud
export const IMPACT = {
  dirt: { c: [.24, .19, .14], dust: 13, chips: 12, cc: [.13, .10, .07], sparks: 0, up: 3.4, mark: [0, .17], snd: 'iDirt', v: .8 },
  wood: { c: [.42, .32, .22], dust: 6, chips: 14, cc: [.46, .33, .20], sparks: 0, up: 2.2, mark: [1, .11], snd: 'iWood', v: .9 },
  metal: { c: [.34, .34, .35], dust: 3, chips: 0, sparks: 26, up: 3, mark: [2, .075], snd: 'st_metal', v: .9 },
  rock: { c: [.46, .45, .43], dust: 14, chips: 10, cc: [.36, .35, .33], sparks: 5, up: 3, mark: [3, .15], snd: 'iRock', v: .9 },
  glass: { c: [.7, .75, .78], dust: 2, chips: 0, sparks: 0, up: 2, mark: [4, .22], snd: 'glass', v: .9 },
  water: { c: [.62, .68, .70], dust: 18, chips: 16, cc: [.70, .76, .80], sparks: 0, up: 5.5, mark: null, snd: 'iWater', v: .9 },
  snow: { c: [.80, .84, .92], dust: 18, chips: 8, cc: [.82, .86, .94], sparks: 0, up: 2.6, mark: [5, .22], snd: 'iSnow', v: .8 },
  cloth: { c: [.36, .32, .25], dust: 7, chips: 0, sparks: 0, up: 1.4, mark: [6, .07], snd: 'iDirt', v: .5 },
};
const KIN = { plank: 'wood', bunk: 'wood', hull: 'metal', deck: 'metal', enamel: 'metal', gold: 'metal', stone: 'rock', rubble: 'rock', plaster: 'rock', asph: 'rock', leaf: 'cloth' };
// n: which way the surface looks; snow lies only on what looks up
export const kin = (m, n, snow = 0) => { const k = IMPACT[m] ? m : KIN[m] || 'rock'; return snow > .4 && n && n[1] > .45 && k !== 'water' && k !== 'metal' ? 'snow' : k };
export const MARKS = 140;   // how many marks stay; the oldest goes first
