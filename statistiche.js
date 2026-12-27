'use strict';
// Statistiche: di tutto lo studio o di un singolo paziente.

let statsPid = '';

// Barre orizzontali di una sola serie, con il valore scritto accanto.
function bars(rows) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.some((r) => r[1])) return h('p', { class: 'free' }, 'Ancora nessun dato.');
  return h('ul', { class: 'bars' }, rows.map(([label, value], i) => {
    const fill = h('i');
    fill.style.width = `${(value / max) * 100}%`;
    fill.style.animationDelay = `${i * 50}ms`;
    return h('li', { title: `${label}: ${value}` }, h('span', {}, label), h('div', {}, fill), h('b', {}, String(value)));
  }));
}

function columns(rows) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return h('ul', { class: 'columns' }, rows.map(([label, value], i) => {
    const fill = h('i');
    fill.style.height = `${(value / max) * 140}px`;
    fill.style.animationDelay = `${i * 60}ms`;
    return h('li', { title: `${label}: ${value} sedute` }, h('b', {}, String(value)), fill, h('span', {}, label));
  }));
}

// Andamento dell'umore nel tempo (scala fissa 1-5).
function moodLine(points) {
  if (points.length < 2) return h('p', { class: 'free' }, 'Servono almeno due sedute con l’umore segnato.');
  const W = 600, H = 200, L = 26, R = 12, T = 12, B = 28;
  const x = (i) => L + 6 + (i * (W - L - R - 12)) / (points.length - 1);
  const y = (v) => T + ((5 - v) * (H - T - B)) / 4;
  const out = h('output', { class: 'readout' }, 'Passa sopra un punto per vedere la seduta.');
  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'mood-chart', role: 'img', 'aria-label': 'Umore seduta per seduta, da 1 a 5' });
  for (let v = 1; v <= 5; v++) {
    chart.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), svg('text', { x: 6, y: y(v) + 4 }, String(v)));
  }
  chart.append(svg('path', { class: 'line', pathLength: 1, d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.value)}`).join('') }));
  points.forEach((p, i) => {
    const show = () => { out.textContent = `${p.label}: umore ${p.value} su 5`; };
    const hit = svg('circle', { cx: x(i), cy: y(p.value), r: 14, class: 'hit', tabindex: 0, 'aria-label': `${p.label}: umore ${p.value}` });
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('focus', show);
    chart.append(svg('circle', { cx: x(i), cy: y(p.value), r: 5, class: 'point' }), hit);
  });
  // Solo prima e ultima data, per non affollare l'asse.
  chart.append(svg('text', { x: L, y: H - 8 }, points[0].short), svg('text', { x: W - R, y: H - 8, 'text-anchor': 'end' }, points.at(-1).short));
  return h('div', {}, chart, out,
    h('details', {}, h('summary', {}, 'Vedi i numeri'),
      h('table', {}, points.map((p) => h('tr', {}, h('td', {}, p.label), h('td', {}, String(p.value)))))));
}

function statsView() {
  if (statsPid && !patient(statsPid)) statsPid = '';
  const all = db.appts.filter((a) => !statsPid || a.pid === statsPid).sort(byWhen);
  const done = all.filter((a) => a.status === 'fatto');
  const missed = all.filter((a) => a.status === 'assente').length;
  const today = iso(new Date());
  const planned = all.filter((a) => a.status === 'fissato' && a.date >= today).length;
  const presence = done.length + missed ? Math.round((done.length / (done.length + missed)) * 100) : 0;

  const now = new Date();
  const months = [...Array(6)].map((_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1, 12));
  const perMonth = months.map((m) => [fmt(m, { month: 'short' }), done.filter((a) => a.date.startsWith(iso(m).slice(0, 7))).length]);

  const themes = TAGS.map((t) => [t, all.filter((a) => a.note.tags.includes(t)).length])
    .filter((r) => r[1]).sort((a, b) => b[1] - a[1]).slice(0, 7);

  const rated = done.filter((a) => a.note.mood);
  let mood;
  if (statsPid) {
    mood = rated.map((a) => ({ value: a.note.mood, label: longDate(a.date), short: fmt(parse(a.date), { day: 'numeric', month: 'short' }) }));
  } else {
    mood = months.map((m) => {
      const list = rated.filter((a) => a.date.startsWith(iso(m).slice(0, 7)));
      return list.length && {
        value: Math.round((list.reduce((s, a) => s + a.note.mood, 0) / list.length) * 10) / 10,
        label: `Media di ${fmt(m, { month: 'long' })}`, short: fmt(m, { month: 'short' })
      };
    }).filter(Boolean);
  }

  const select = h('select', { 'aria-label': 'Di chi vuoi vedere le statistiche', onchange: (e) => { statsPid = e.target.value; render(); } },
    h('option', { value: '' }, 'Tutto lo studio'),
    [...db.patients].sort((a, b) => a.name.localeCompare(b.name, 'it')).map((p) => h('option', { value: p.id, selected: p.id === statsPid }, p.name)));

  const figure = (cls, value, label, suffix) => h('div', { class: `tile ${cls}` }, countUp(value, suffix), h('span', {}, label));
  const sheet = (title, body, wide) => h('section', { class: 'sheet' + (wide ? ' wide' : '') }, h('h2', {}, title), body);

  return [
    h('div', { class: 'bar' }, h('h1', {}, 'Statistiche'), select),
    h('div', { class: 'tiles' },
      figure('pink', done.length, 'sedute svolte'),
      figure('peri', planned, 'in programma'),
      figure('olive', presence, 'di presenze', '%'),
      figure('tangerine', Math.round(done.reduce((s, a) => s + a.dur, 0) / 60), 'ore di colloquio')),
    h('div', { class: 'charts' },
      sheet('Sedute negli ultimi sei mesi', columns(perMonth)),
      sheet('Temi più presenti', bars(themes)),
      sheet(statsPid ? 'Umore seduta per seduta' : 'Umore medio per mese', moodLine(mood), true),
      sheet('Come sono andati gli appuntamenti', bars(Object.entries(STATUS).map(([k, l]) => [l, all.filter((a) => a.status === k).length])), true))
  ];
}
