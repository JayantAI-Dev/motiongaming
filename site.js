// Shared by the home page and every game. Load it first in <head>, before anything reads the address or saved progress.
// 1. Visitor counts (Google Analytics) on the live sites only.
// 2. On the old github.io address: move the player to the new one, with their saved progress.
(() => {
  const NEW = 'https://www.codewish.in', OLD_HOST = 'jayantai-dev.github.io', OLD_PATH = '/motiongaming', MARK = '~mg=', MAX = 60000;
  const host = location.hostname;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments) };
  const count = () => {
    window.__ga = 1;
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=G-XNEN70D47B'; document.head.appendChild(s);
    gtag('js', new Date()); gtag('config', 'G-XNEN70D47B');
  };

  // Saved progress as text for the address's # part, which browsers never send to a server. Small entries first, so one big one can't crowd out the rest.
  const pack = () => {
    const out = {}; let size = 0;
    try {
      const all = Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]);
      for (const e of all) if (e[0] === 'cd-log' && e[1].length > 8000) { const l = JSON.parse(e[1]), s = {}; for (const k in l) s[k] = { n: l[k].n }; e[1] = JSON.stringify(s) } // Coral Dive photos are too big: keep the counts
      all.sort((a, b) => a[1].length - b[1].length);
      for (const [k, v] of all) { const n = encodeURIComponent(k + v).length + 20; if (size + n > MAX) break; size += n; out[k] = v }
    } catch (e) {}
    return Object.keys(out).length ? MARK + encodeURIComponent(JSON.stringify(out)) : '';
  };

  // Take in progress sent by the old address. Never replaces anything already saved here, and ignores links from anywhere else.
  const at = location.hash.indexOf(MARK);
  if (at >= 0) {
    const sent = location.hash.slice(at + MARK.length), rest = location.hash.slice(0, at);
    history.replaceState(null, '', location.pathname + location.search + (rest.length > 1 ? rest : ''));
    try {
      if (new URL(document.referrer).origin === 'https://' + OLD_HOST) {
        const d = JSON.parse(decodeURIComponent(sent));
        for (const k in d) if (typeof d[k] === 'string' && localStorage.getItem(k) === null) localStorage.setItem(k, d[k]);
      }
    } catch (e) {}
  }

  if (host === 'codewish.in' || host === 'www.codewish.in') count();
  else if (host === OLD_HOST) {
    // Move only once the new site answers with a real picture, so players stay here if it is down.
    let done = false;
    const stay = () => { if (!done) { done = true; count() } };
    const probe = new Image();
    probe.onload = () => {
      if (done) return; done = true;
      const path = location.pathname.startsWith(OLD_PATH + '/') ? location.pathname.slice(OLD_PATH.length) : '/';
      const save = pack();
      location.replace(NEW + path + location.search + (location.hash || (save ? '#' : '')) + save);
    };
    probe.onerror = stay; setTimeout(stay, 2500);
    probe.src = NEW + '/dead-signal/icons/favicon-64.png?t=' + Date.now();
  }
})();
