// Who holds which phone. Every phone that joins the big screen gets a seat: a player of its own with its own team.
// Two friends: seats 1, 3 are Player 1's team, seats 2, 4 Player 2's. Only the phone whose turn it is may bat or bowl;
// phones that share a team take turns, one over each. A phone that drops out keeps its seat for when it comes back.
export function makeSeats({ friend, batTeam, over, now = () => performance.now() }) {
  const S = [];
  const on = () => S.filter(s => s.on), side = t => on().filter(s => !friend() || s.team === t);
  // peers: [{ id: connection, p: { pid } }]. Returns the seats that are new or back
  function peers(l) {
    const seen = new Map(), fresh = []; for (const v of l) if (v.p && v.p.name) seen.set(v.p.pid || v.id, v.id);   // the newest link of a phone wins
    for (const s of S) if (!seen.has(s.pid)) s.on = false;
    for (const [pid, id] of seen) {
      let s = S.find(q => q.pid === pid);
      if (!s) { const c = t => S.filter(q => q.on && q.team === t).length; s = { pid, n: S.length + 1, team: c(1) < c(0) ? 1 : 0, owd: .05, on: false }; S.push(s) }
      if (!s.on || s.id !== id) { s.id = id; s.on = true; s.sent = ''; s.at = now(); fresh.push(s) }
    }
    return fresh;
  }
  // a phone that has said nothing for a while is asleep or gone
  function sweep() { let c = false; for (const s of S) if (s.on && now() - s.at > 8000) { s.on = false; c = true } return c }
  function heard(id) { const s = S.find(q => q.id === id); if (!s) return null; s.at = now(); if (!s.on) { s.on = true; s.sent = '' } return s }
  const teamOf = r => r === 'bat' ? batTeam() : 1 - batTeam();
  function driver(r) { const l = side(teamOf(r)); return l.length ? l[over() % l.length] : null }
  function next(r) { const l = side(teamOf(r)); return l.length > 1 ? l[(over() + 1) % l.length] : null }
  const name = s => !friend() ? `Player ${s.n}` : side(s.team).length > 1 ? `Player ${s.team + 1}${'ABCD'[side(s.team).indexOf(s)] || ''}` : `Player ${s.team + 1}`;
  return { peers, sweep, heard, driver, next, name, side, on, get all() { return S } };
}
