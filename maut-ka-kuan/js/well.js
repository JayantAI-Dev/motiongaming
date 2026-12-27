// The shape of the well, shared by the rules, the pictures and tools/bake.py (keep them in step).
// s runs from the middle of the floor, up the sloping track, to the top of the wall. th runs round it, the way everyone rides.
export const RHO = 1.2, SL = 50 * Math.PI / 180, LS = 1.4, R = 8, TOP = 9, CABLE = 8.3, DECK = 8.05;
export const R0 = R - RHO * Math.sin(SL) - LS * Math.cos(SL) - RHO * (1 - Math.sin(SL)), A1 = RHO * SL, A2 = RHO * (Math.PI / 2 - SL), Y1 = RHO * (1 - Math.cos(SL)), Y2 = Y1 + LS * Math.sin(SL), Y3 = Y2 + RHO * Math.cos(SL), SW = R0 + A1 + LS + A2, SM = SW + TOP - Y3;
// -> radius, height, slope (0 = floor, 90 degrees = wall)
export function prof(s, o = {}) {
  if (s <= R0) { o.r = Math.max(s, .02); o.y = 0; o.a = 0; return o } s -= R0;
  if (s < A1) { const a = s / RHO; o.r = R0 + RHO * Math.sin(a); o.y = RHO * (1 - Math.cos(a)); o.a = a; return o } s -= A1; const r = R0 + RHO * Math.sin(SL);
  if (s < LS) { o.r = r + s * Math.cos(SL); o.y = Y1 + s * Math.sin(SL); o.a = SL; return o } s -= LS;
  if (s < A2) { const a = SL + s / RHO; o.r = r + LS * Math.cos(SL) + RHO * (Math.sin(a) - Math.sin(SL)); o.y = Y2 + RHO * (Math.cos(SL) - Math.cos(a)); o.a = a; return o }
  o.r = R; o.y = Y3 + s - A2; o.a = Math.PI / 2; return o;
}
export const sOf = y => y >= Y3 ? SW + y - Y3 : R0 + A1 + LS * Math.max(0, (y - Y1) / (Y2 - Y1));     // height -> s, on the slope or the wall
export const TAU = Math.PI * 2, wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI };
