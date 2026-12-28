'use strict';
// L'archivio a cartelle: si sfoglia con rotella, trascinamento, frecce o cursore.

let filePos = 0;          // cartella davanti (ricordata quando si torna indietro)

function patientSummary(p) {
  const all = db.appts.filter((a) => a.pid === p.id).sort(byWhen);
  const done = all.filter((a) => a.status === 'fatto');
  const next = all.find((a) => a.status === 'fissato' && a.date >= iso(new Date()));
  const count = {};
  for (const a of all) for (const t of a.note.tags) count[t] = (count[t] || 0) + 1;
  const themes = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  return { done: done.length, last: done.at(-1), next, themes };
}

function archiveView() {
  const people = db.patients
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'it'));

  const input = h('input', { type: 'search', placeholder: 'Cerca un nome', 'aria-label': 'Cerca un nome', 'data-search': true });
  input.value = search;
  input.addEventListener('input', () => {
    search = input.value;
    filePos = 0;
    $('#view').replaceChildren(...archiveView());
    const el = $('[data-search]');
    el.focus();
    el.setSelectionRange(search.length, search.length);
  });
  const head = h('div', { class: 'bar' }, h('h1', {}, 'Archivio'), input);

  if (!people.length) {
    return [head, h('p', { class: 'free' }, db.patients.length
      ? 'Nessun nome corrisponde.'
      : 'L’archivio è vuoto. Una cartella si crea quando fissi il primo colloquio di una persona.')];
  }

  const last = people.length - 1;
  filePos = Math.min(filePos, last);
  let shown = filePos, target = filePos, frame = 0, wheel = 0;

  const cards = people.map((p, i) => {
    const s = patientSummary(p);
    const when = (a) => `${fmt(parse(a.date), { day: 'numeric', month: 'long' })}, ${a.time}`;
    const open = h('button', { class: 'btn primary', onclick: () => { openPatient = p.id; render(); } }, 'Apri la scheda');
    const card = h('article', { class: `folder ${colorOf(p.id)} tab${i % 4}`, 'aria-label': p.name },
      h('span', { class: 'tab' }, p.name.split(' ')[0]),
      h('div', { class: 'paper' },
        Avatar.disegna(p.avatar, 'av-tondo') || Flora.draw('stelle', 'corner'),
        h('h2', {}, p.name),
        h('dl', {},
          h('div', {}, h('dt', {}, 'Sedute svolte'), h('dd', {}, String(s.done))),
          h('div', {}, h('dt', {}, 'Ultima'), h('dd', {}, s.last ? when(s.last) : 'nessuna')),
          h('div', {}, h('dt', {}, 'Prossima'), h('dd', {}, s.next ? when(s.next) : 'da fissare'))),
        h('ul', { class: 'stickers' },
          farmaciDi(p).length ? h('li', { class: 'con-farmaci', title: farmaciDi(p).map(farmacoTesto).join('; '), 'aria-label': `Farmaci: ${farmaciDi(p).map(farmacoTesto).join('; ')}` }, capsula(), String(farmaciDi(p).length)) : null,
          s.themes.map((t) => h('li', {}, t))),
        open));
    card.addEventListener('click', (e) => { if (i !== Math.round(target) && !dragged) { e.preventDefault(); go(i); } });
    return card;
  });

  const stack = h('div', { class: 'stack' }, cards);
  const stage = h('div', {
    class: 'stage', tabindex: '0', role: 'group',
    'aria-label': 'Cartelle dei pazienti. Usa le frecce per sfogliare.'
  }, Flora.row('float left', 'fronda', 'giglio'), Flora.row('float right', 'soffioni', 'quercia'), Flora.draw('stelle', 'float star'), stack,
    h('p', { class: 'hand hint' }, matchMedia('(pointer: coarse)').matches ? 'scorri di lato per sfogliare' : 'usa la rotella per sfogliare'));

  const counter = h('output', { 'aria-live': 'polite' });
  const slider = h('input', { type: 'range', min: 0, max: last, step: 1, 'aria-label': 'Scorri l’archivio' });
  const letters = [...new Set(people.map((p) => p.name[0].toUpperCase()))].map((l) =>
    h('button', { onclick: () => go(people.findIndex((p) => p.name[0].toUpperCase() === l)) }, l));

  function draw() {
    cards.forEach((card, i) => {
      const d = i - shown;
      // d < 0: cartella già sfogliata, si ribalta in avanti. d > 0: in fila dietro.
      const flip = Math.min(1, Math.max(0, -d));
      const back = Math.max(0, d);
      card.style.visibility = d <= -1 || d > 5.5 ? 'hidden' : 'visible';
      card.style.transform = `translate3d(0, ${-back * 34 + flip * 60}px, ${-back * 80}px) rotateX(${-flip * 78}deg)`;
      card.style.opacity = String(d > 4.5 ? 5.5 - d : 1 - flip);
      card.style.zIndex = String(100 - i);
    });
  }

  function animate() {
    cancelAnimationFrame(frame);
    const step = () => {
      shown += (target - shown) * 0.16;
      if (calm() || Math.abs(target - shown) < 0.002) shown = target;
      draw();
      if (shown !== target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function go(i) {
    target = filePos = Math.max(0, Math.min(last, i));
    slider.value = target;
    counter.textContent = `${target + 1} di ${people.length}`;
    cards.forEach((card, n) => { card.inert = false; card.querySelector('button').tabIndex = n === target ? 0 : -1; card.classList.toggle('front', n === target); });
    animate();
  }

  stage.addEventListener('wheel', (e) => {
    const dir = Math.sign(e.deltaY);
    // Alle estremità la pagina torna a scorrere normalmente.
    if ((dir < 0 && target === 0) || (dir > 0 && target === last)) return;
    e.preventDefault();
    wheel += e.deltaY;
    if (Math.abs(wheel) >= 60) { go(target + Math.sign(wheel)); wheel = 0; }
  }, { passive: false });

  stage.addEventListener('keydown', (e) => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (move) { e.preventDefault(); go(target + move); }
  });

  let from = null, dragged = false;
  // Col dito si sfoglia di lato, così lo scorrimento verticale resta alla pagina.
  const along = (e) => (e.pointerType === 'touch' ? -e.clientX : e.clientY);
  stage.addEventListener('pointerdown', (e) => { from = along(e); dragged = false; });
  stage.addEventListener('pointermove', (e) => {
    // Inclinazione e riflesso che seguono il mouse.
    const r = stage.getBoundingClientRect();
    stage.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    stage.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    if (from === null || !e.buttons) return;
    const dy = along(e) - from;
    if (Math.abs(dy) > 45) { go(target + (dy > 0 ? 1 : -1)); from = along(e); dragged = true; }
  });
  stage.addEventListener('pointerup', () => { from = null; });
  stage.addEventListener('pointerleave', () => {
    from = null;
    stage.style.setProperty('--mx', 0);
    stage.style.setProperty('--my', 0);
  });

  slider.addEventListener('input', () => go(Number(slider.value)));
  go(filePos);
  draw();

  return [head, stage,
    h('div', { class: 'browse' },
      h('button', { class: 'btn round', 'aria-label': 'Cartella precedente', onclick: () => go(target - 1) }, '‹'),
      slider, counter,
      h('button', { class: 'btn round', 'aria-label': 'Cartella successiva', onclick: () => go(target + 1) }, '›')),
    h('nav', { class: 'letters', 'aria-label': 'Vai alla lettera' }, letters)];
}
