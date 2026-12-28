'use strict';
// Viste "Oggi" e "Calendario del mese". Usano le funzioni definite in app.js.

const COLORS = ['pink', 'tangerine', 'peri', 'olive', 'butter'];
// Il colore segue il paziente: resta lo stesso in agenda, archivio e schede.
const colorOf = (pid) => COLORS[Math.max(0, db.patients.findIndex((p) => p.id === pid)) % COLORS.length];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

function countUp(value, suffix = '') {
  const el = h('b', { class: 'count' }, value + suffix);
  if (calm() || !value) return el;
  let start;
  const step = (t) => {
    start ??= t;
    const k = Math.min(1, (t - start) / 700);
    el.textContent = Math.round(value * (1 - (1 - k) ** 3)) + suffix;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return el;
}

/* ---------- oggi ---------- */

// La tabella di oggi: colloqui e ore ancora libere, in ordine.
function todayTable(mine, next) {
  const today = iso(new Date());
  const now = new Date();
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const profile = Ponte.profilo();
  const busy = db.appts.filter((a) => a.status !== 'disdetto');
  const asks = Ponte.richieste().filter((r) => r.date === today);

  const row = (time, cls, title, note, onclick, label) => ({ time, el: h('li', {},
    h('button', { class: cls, onclick, 'aria-label': label },
      h('time', {}, time), h('span', { class: 'who' }, title), h('small', {}, note))) });

  const rows = [
    ...mine.map((a) => row(a.time,
      `${a.status === 'disdetto' ? 'off' : colorOf(a.pid)}` + (next && a.id === next.id ? ' next' : ''),
      patient(a.pid).name,
      a.status === 'fissato' ? a.mode.toLowerCase() : STATUS[a.status].toLowerCase(),
      () => { openAppt = a.id; renderPanel(); })),
    ...Orari.delGiorno(profile, today)
      .filter((t) => t >= clock && !Orari.tocca(busy, today, Orari.toMin(t), profile.durata))
      .map((t) => {
        const ask = asks.find((r) => r.time === t);
        return ask
          ? row(t, 'ask', ask.name, 'da confermare', () => { view = 'requests'; render(); })
          : row(t, 'open', 'Libera', '+', () => openForm(null, { date: today, time: t }), `Ora libera alle ${t}: fissa un colloquio`);
      })
  ].sort((a, b) => a.time.localeCompare(b.time));

  return h('div', { class: 'today-table' },
    h('button', { class: 'today-title', onclick: () => { view = 'agenda'; calMode = 'week'; weekStart = monday(new Date()); render(); } },
      h('h2', {}, 'Oggi'), h('span', {}, 'vai al calendario ›')),
    rows.length
      ? h('ul', {}, rows.map((r) => r.el))
      : h('p', { class: 'free' }, next
        ? `Niente per oggi. Il prossimo colloquio è con ${patient(next.pid).name}, ${fmt(parse(next.date), { weekday: 'long', day: 'numeric', month: 'long' })} alle ${next.time}.`
        : 'Non ci sono colloqui in programma.'),
    h('button', { class: 'btn', onclick: () => openForm(null) }, 'Fissa un colloquio'));
}

function todayView() {
  const now = new Date(), today = iso(now);
  const mine = db.appts.filter((a) => a.date === today).sort(byWhen);
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const next = db.appts.filter((a) => a.status === 'fissato' && a.date + a.time >= today + clock).sort(byWhen)[0];
  const asks = Ponte.richieste().length;
  const weekEnd = iso(addDays(monday(now), 6)), weekStartIso = iso(monday(now));
  const inWeek = db.appts.filter((a) => a.date >= weekStartIso && a.date <= weekEnd && a.status !== 'disdetto').length;

  const hero = h('section', { class: 'hero-today' },
    Flora.folletta('affacciata'),
    todayTable(mine, next),
    h('div', { class: 'badge-day', 'aria-label': fmt(now, { weekday: 'long', day: 'numeric', month: 'long' }) },
      // angolo, altezza, distanza del piede dal centro, dove sta il piede, proporzioni, ritardo.
      // Misure calcolate sulle sagome vere: cambiandole, i fiori possono coprirsi.
      [['ricciolo', -132.9, 49.1, 2.4, .439, .473, .6], ['papavero', -94.2, 38.1, 13.8, .475, .66, .4],
        ['fronda', -40.2, 49.8, 18.9, .739, .6, .2], ['margherita', -7.3, 43.6, 13.2, .51, .667, 0],
        ['campanula', 32.9, 49.3, 18.9, .438, .773, .15], ['tulipano', 79.4, 37.9, 14.2, .481, .627, .3],
        ['quercia', 122, 49.7, 3.4, .366, .56, .5]].map(([name, a, height, foot, bx, ar, t]) => {
        const shoot = h('div', { class: 'shoot' }, Flora.draw(name));
        shoot.style.cssText = `--a:${a}deg;--h:${height};--f:${foot};--bx:${bx};--ar:${ar};--t:${t}s`;
        return shoot;
      }),
      Flora.draw('stelle', 'spark s1'), Flora.draw('stelle', 'spark s2'),
      h('div', { class: 'date' },
        h('span', {}, fmt(now, { weekday: 'long' })),
        h('b', {}, String(now.getDate())),
        h('span', {}, fmt(now, { month: 'long' })))));

  const tile = (cls, value, label, go) => h('button', { class: `tile ${cls}`, onclick: () => { view = go; render(); } },
    countUp(value), h('span', {}, label));
  const tiles = h('div', { class: 'tiles' },
    tile('pink', mine.filter((a) => a.status !== 'disdetto').length, 'colloqui oggi', 'agenda'),
    tile('peri', inWeek, 'questa settimana', 'agenda'),
    tile('tangerine', asks, asks === 1 ? 'richiesta da confermare' : 'richieste da confermare', 'requests'),
    tile('olive', db.patients.length, 'cartelle in archivio', 'archive'));

  return [hero, tiles];
}

/* ---------- calendario del mese ---------- */

function monthView() {
  const first = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1, 12);
  const start = monday(first);
  const today = iso(new Date());
  const weeks = Math.ceil((((first.getDay() + 6) % 7) + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7);
  const move = (n) => () => {
    monthStart = n ? new Date(first.getFullYear(), first.getMonth() + n, 1, 12) : new Date();
    render();
  };

  const names = [...Array(7)].map((_, i) => h('span', { class: 'weekday' }, fmt(addDays(start, i), { weekday: 'short' })));
  const cells = [...Array(weeks * 7)].map((_, i) => {
    const d = addDays(start, i), key = iso(d);
    const list = db.appts.filter((a) => a.date === key && a.status !== 'disdetto').sort(byWhen);
    return h('button', {
      class: 'cell' + (d.getMonth() === first.getMonth() ? '' : ' out') + (key === today ? ' today' : ''),
      'aria-label': `${longDate(key)}: ${list.length} colloqui. Apri la settimana`,
      onclick: () => { weekStart = monday(d); calMode = 'week'; render(); }
    },
      h('b', {}, String(d.getDate())),
      list.slice(0, 3).map((a) => h('span', { class: `dot ${colorOf(a.pid)}` }, h('i', {}, `${a.time} ${patient(a.pid).name.split(' ')[0]}`))),
      list.length > 3 ? h('small', {}, `+${list.length - 3}`) : null,
      key === today ? Flora.folletta('seduta') : null);
  });

  return [
    calendarBar(fmt(first, { month: 'long', year: 'numeric' }), move, 'Mese'),
    h('div', { class: 'month' }, names, cells)
  ];
}

function calendarBar(title, move, unit) {
  const mode = (value, label) => h('button', {
    'aria-pressed': String(calMode === value),
    onclick: () => { calMode = value; if (value === 'month') monthStart = addDays(weekStart, 3); render(); }
  }, label);
  return h('div', { class: 'bar' },
    h('h1', {}, title),
    h('div', { class: 'switch', role: 'group', 'aria-label': 'Vista calendario' }, mode('week', 'Settimana'), mode('month', 'Mese')),
    h('button', { class: 'btn round', onclick: move(-1), 'aria-label': `${unit} precedente` }, '‹'),
    h('button', { class: 'btn', onclick: move(0) }, 'Oggi'),
    h('button', { class: 'btn round', onclick: move(1), 'aria-label': `${unit} successivo` }, '›'));
}
