// The layers of every shot. near: [sound, loudness, pitch, delay], act: what the gun itself does afterwards, echo: how much the valley answers
export const SOUND = {
  baaz: { near: [['sniper', 1, 1]], act: [['bolt', .8, 1, .42], ['casing', .7, 1, .95]], echo: 1 },
  cheel: { near: [['sniper', .8, 1.16], ['punch', .5, .9]], act: [['casing', .5, 1.1, .4]], echo: .9 },
  toofan: { near: [['sniper', .52, 1.42], ['punch', .7, 1.05]], act: [['casing', .3, 1.2, .38]], echo: .5 },
  bijli: { near: [['sniper', .32, 1.85], ['punch', .6, 1.45]], act: [['casing', .25, 1.5, .34]], echo: .25 },
  garaj: { near: [['sniper', .9, .74], ['boom', .28, 1.7]], act: [['bolt', .9, .82, .26], ['casing', .6, .7, .62]], echo: 1 },
  jugnu: { near: [['sniper', .5, 1.9]], act: [['bolt', .3, 1.9, .02], ['casing', .3, 1.6, .36]], echo: 0 },
};
export const ECHO = [[.55, .16], [1.25, .10], [2.1, .055]];   // seconds until the slopes answer, and how loud
