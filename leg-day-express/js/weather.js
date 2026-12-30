// Live sky: the game's time of day follows the player's clock, and its weather follows the real weather
// where they are (Open-Meteo, free, no key; only rounded coordinates are sent, nothing is stored remotely).
// The player can also pick a time and weather by hand.

export const TIMES = [['dawn', '🌅', 'Dawn'], ['morning', '🌤', 'Morning'], ['noon', '☀️', 'Noon'], ['evening', '🌇', 'Evening'], ['dusk', '🌆', 'Dusk'], ['night', '🌙', 'Night']];
export const WEATHERS = [['clear', '☀️', 'Clear'], ['cloudy', '☁️', 'Cloudy'], ['drizzle', '🌦', 'Drizzle'], ['rain', '🌧', 'Rain'], ['storm', '⛈', 'Storm'], ['fog', '🌫', 'Fog']];
export const TEMPS = [['cold', '🧣', 'Cold'], ['mild', '🙂', 'Mild'], ['hot', '🥵', 'Hot']];
const TEMP_C = { cold: 9, mild: 24, hot: 37 };
// how people dress: cold below 16 °C, hot from 33 °C
export const feel = c => c == null ? 'mild' : c < 16 ? 'cold' : c >= 33 ? 'hot' : 'mild';
const W_ICON = Object.fromEntries(WEATHERS.map(([k, i]) => [k, i])), T_ICON = Object.fromEntries(TIMES.map(([k, i]) => [k, i]));
export const label = (list, k) => (list.find(x => x[0] === k) || [k, '', k])[2];

// the player's choice: live, or a fixed time and weather
const PREF = 'lde-sky';
export function loadPref() {
  try { const p = JSON.parse(localStorage.getItem(PREF)); if (p && p.mode) return p } catch (e) {}
  return { mode: 'live', time: 'morning', wx: 'clear', temp: 'mild' };
}
export const savePref = p => localStorage.setItem(PREF, JSON.stringify(p));

// time of day from the clock, using today's sunrise and sunset where they are known
export function phaseAt(now = Date.now(), sunrise = null, sunset = null) {
  const d = new Date(now);
  if (!sunrise || !sunset || Math.abs(sunrise - now) > 864e5) {
    const day = new Date(d); day.setHours(0, 0, 0, 0);
    sunrise = +day + 6 * 36e5; sunset = +day + 18 * 36e5;
  }
  const m = 6e4, noonT = (sunrise + sunset) / 2;
  if (now < sunrise - 50 * m || now > sunset + 45 * m) return 'night';
  if (now < sunrise + 45 * m) return 'dawn';
  if (now > sunset - 35 * m) return 'dusk';
  if (now > sunset - 150 * m) return 'evening';
  if (Math.abs(now - noonT) < 150 * m) return 'noon';
  return now < noonT ? 'morning' : 'evening';
}

// WMO weather codes (what Open-Meteo returns) to the game's weathers
export function wxFromCode(c) {
  if (c == null) return 'clear';
  if (c <= 1) return 'clear';
  if (c <= 3) return 'cloudy';
  if (c === 45 || c === 48) return 'fog';
  if (c >= 51 && c <= 57) return 'drizzle';
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return c === 61 || c === 80 ? 'drizzle' : 'rain';
  if (c >= 71 && c <= 77 || c === 85 || c === 86) return 'cloudy'; // snow is rare here: show a grey sky
  if (c >= 95) return 'storm';
  return 'cloudy';
}

// ---- location and weather
const CACHE = 'lde-wx', ASK = 'lde-wx-ok'; // ASK: '1' allowed, '0' declined
export const locationAnswer = () => localStorage.getItem(ASK);
export async function permission() {
  try { return (await navigator.permissions.query({ name: 'geolocation' })).state } catch (e) { return 'prompt' }
}
function where() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('no geolocation'));
    navigator.geolocation.getCurrentPosition(p => res(p.coords), e => rej(e), { enableHighAccuracy: false, timeout: 12000, maximumAge: 30 * 6e4 });
  });
}
async function fetchWeather(lat, lon) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&timezone=auto&forecast_days=1&timeformat=unixtime`;
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 9000);
  try {
    const r = await fetch(u, { signal: ac.signal }); if (!r.ok) throw new Error('weather ' + r.status);
    const j = await r.json(), c = j.current || {};
    return { t: Date.now(), code: c.weather_code, temp: c.temperature_2m, sunrise: j.daily && j.daily.sunrise ? j.daily.sunrise[0] * 1000 : null, sunset: j.daily && j.daily.sunset ? j.daily.sunset[0] * 1000 : null };
  } finally { clearTimeout(to) }
}
// The weather where you are: from a 20-minute cache, or fresh. ask=true may show the browser's
// location prompt (only call it from a tap). Returns null if location is off or the weather can't be read.
export async function liveWeather(ask = false) {
  try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c && Date.now() - c.t < 20 * 6e4) return c } catch (e) {}
  const perm = await permission();
  if (perm === 'denied') { localStorage.setItem(ASK, '0'); return null }
  if (perm !== 'granted' && !ask) return null;
  try {
    const p = await where(); localStorage.setItem(ASK, '1');
    const w = await fetchWeather(p.latitude, p.longitude);
    localStorage.setItem(CACHE, JSON.stringify(w)); return w;
  } catch (e) {
    console.info('[sky] live weather unavailable:', e && e.message);
    if (e && e.code === 1) localStorage.setItem(ASK, '0'); // the player said no
    return null;
  }
}
export const declineLocation = () => localStorage.setItem(ASK, '0');

// What to show now. live: { time, wx, temp, from } where from is 'live' | 'clock'
export function resolve(pref, live, now = Date.now()) {
  if (pref.mode !== 'live') return { time: pref.time, wx: pref.wx, temp: TEMP_C[pref.temp || 'mild'], from: 'pick' };
  return { time: phaseAt(now, live && live.sunrise, live && live.sunset), wx: live ? wxFromCode(live.code) : 'clear', temp: live ? live.temp : null, from: live ? 'live' : 'clock' };
}
export function describe(s) {
  const t = `${T_ICON[s.time]} ${label(TIMES, s.time)}`, w = `${W_ICON[s.wx]} ${label(WEATHERS, s.wx)}`;
  return s.from === 'pick' ? `${t} · ${w} · ${({ cold: '🧣 Cold', hot: '🥵 Hot' })[feel(s.temp)] || '🙂 Mild'}` : s.from === 'live' ? `${t} · ${w}${s.temp != null ? ` · ${Math.round(s.temp)}°C` : ''}` : `${t} (your clock)`;
}
export const icon = s => s.wx !== 'clear' ? W_ICON[s.wx] : T_ICON[s.time];
