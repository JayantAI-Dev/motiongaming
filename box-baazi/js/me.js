// "My player": the person the player makes for themselves. They open the batting for Night Shift; Sameer sits out.
// Saved on this device only (bb-me). The models me1..me8 come with light skin and mid-brown hair, and are tinted here.
import { CAST, SKILL, BOWL, BSKILL, US, TEAMS } from './levels.js?v=11';
export const FACES = ['me1', 'me2', 'me3', 'me4', 'me5', 'me6', 'me7', 'me8'];
export const SKINS = [[[1.30, 1.34, 1.36], '#f0cbb0'], [[1.10, 1.08, 1.06], '#dcae8a'], [[.88, .80, .74], '#c08d66'], [[.62, .52, .46], '#9c6b48'], [[.40, .31, .27], '#74492f'], [[.24, .18, .16], '#4e3122']];     // [tint, colour of the button]
// plain factors per channel, because both go darker and lighter than the model
export const HAIRS = [[[.10, .13, .20], '#17120f'], [[.38, .36, .38], '#42291d'], [[1, 1, 1], '#6e4a34'], [[2.1, 1.0, .45], '#a34a1e'], [[4.2, 5.4, 5.2], '#d2a862'], [[2.8, 6.3, 12], '#b4b4b8'], [[.35, 1.6, 11], '#2f5fd0'], [[4.4, .5, 5.2], '#d02f7c']];
const K = (base, mid, trim, style, bottom = '#1d1745') => ({ base, mid, trim, style, bottom });
export const SHIRTS = [TEAMS.night.kit, K('#14121f', '#2a2550', '#d6ff3d', 'sash', '#14121f'), K('#ffffff', '#ff3d8b', '#7a1f8f', 'hoops'), K('#5b1f8c', '#ffb400', '#ffd34d', 'zig', '#2a1140'), K('#0f7a4a', '#0a4f38', '#ffe14a', 'halves', '#0c2b20'), K('#1aa7e0', '#0f5fb0', '#ffffff', 'stripes', '#0e2340'), K('#d8231f', '#7a0f1a', '#ffffff', 'yoke', '#22101a'), K('#f3f4f8', '#cfd6e6', '#1f2a6b', 'fade', '#1f2a4a')];
const DEF = { on: false, name: '', num: 23, say: '', face: 0, skin: 2, hair: 0, shirt: 0, bat: 'power', bowl: 'fast' }, KEY = 'bb-me';
export let me = { ...DEF };
const int = (v, n, d) => Number.isInteger(v) && v >= 0 && v < n ? v : d, clean = (t, n) => String(t || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
export function setMe(o) {
  const m = { ...me, ...o }; me = { on: !!m.on, name: clean(m.name, 10), num: int(+m.num, 1000, 23), say: clean(m.say, 18), face: int(m.face, FACES.length, 0), skin: int(m.skin, SKINS.length, 2), hair: int(m.hair, HAIRS.length, 0), shirt: int(m.shirt, SHIRTS.length, 0), bat: BAT.includes(m.bat) ? m.bat : 'power', bowl: BOWL[m.bowl] ? m.bowl : 'fast' };
  const w = me.say.toUpperCase().split(' ').filter(Boolean), l = w.length < 4 ? w : [w.slice(0, 2).join(' '), w.slice(2).join(' ')]; CAST.me = { name: me.name || 'You', num: me.num, say: l.length ? l : null }; SKILL.me = me.bat; BSKILL.me = me.bowl; return me;
}
const BAT = ['power', 'timing', 'speed', 'reach', 'josh'];
export function loadMe() { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY)) || {} } catch (e) { } return setMe(o) }
export function saveMe() { try { localStorage.setItem(KEY, JSON.stringify(me)) } catch (e) { } }
export const file = () => FACES[me.face];
export const look = () => ({ model: file(), skin: SKINS[me.skin][0], hair: HAIRS[me.hair][0] });
// the five who play tonight
export const squad = () => me.on ? ['me', ...US.filter(k => k !== 'sameer')] : US;
