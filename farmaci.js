'use strict';
// I farmaci: l'elenco nella scheda del paziente e come sono andati in ogni colloquio.
// Il colloquio parte dalla scheda; appena si segna qualcosa conserva la sua copia (a.farmaci).

const ESITI = {
  '': { nome: 'Come previsto' },
  dimenticato: { nome: 'Dimenticato', chiedi: 'Quando o quante volte' },
  aumentata: { nome: 'Dose aumentata', chiedi: 'Nuova dose', scheda: 'Usa questa dose anche nella scheda' },
  ridotta: { nome: 'Dose ridotta', chiedi: 'Nuova dose', scheda: 'Usa questa dose anche nella scheda' },
  sospeso: { nome: 'Sospeso', chiedi: 'Da quando o perché', scheda: 'Togli anche dalla scheda' }
};

const farmaciDi = (p) => (Array.isArray(p.farmaci) ? p.farmaci : []);
const farmacoId = (f) => f.id || `${f.nome}|${f.dose}`;
const farmacoTesto = (f) => [f.nome, f.dose].filter(Boolean).join(', ');
const variazione = (f) => (f.esito ? `${ESITI[f.esito].nome.toLowerCase()}${f.nota ? `: ${f.nota}` : ''}` : '');

// La capsula: due metà colorate, disegnata come i folletti.
const capsula = () => svg('svg', { viewBox: '0 0 40 24', class: 'capsula', 'aria-hidden': 'true' },
  svg('path', { d: 'M20 2H12a10 10 0 0 0 0 20h8z', fill: '#ff6550' }),
  svg('path', { d: 'M20 2h8a10 10 0 0 1 0 20h-8z', fill: '#ffd98a' }),
  svg('path', { d: 'M9 7.5h7', fill: 'none', stroke: '#fff6e6', 'stroke-width': 3, 'stroke-linecap': 'round' }),
  svg('path', { d: 'M20 2H12a10 10 0 0 0 0 20h16a10 10 0 0 0 0-20zM20 2v20', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }));

const colloquioChiuso = (a) => a.status !== 'fissato' || a.date < iso(new Date());
const copia = (lista) => lista.map((f) => ({ ...f, id: farmacoId(f) }));

// I farmaci di un colloquio. Finché è da fare segue la scheda, tenendo ciò che è stato segnato qui.
function farmaciColloquio(a) {
  const scheda = farmaciDi(patient(a.pid));
  if (!a.farmaci) return copia(scheda);
  if (colloquioChiuso(a)) return a.farmaci;
  const segnati = a.farmaci.filter((f) => f.esito);
  return [
    ...copia(scheda).map((f) => segnati.find((s) => s.id === f.id) || f),
    ...segnati.filter((s) => !scheda.some((f) => farmacoId(f) === s.id))
  ];
}

// Un colloquio chiuso conserva i farmaci di allora, anche se poi la scheda cambia.
function fissaFarmaci(a) {
  if (!a.farmaci && !farmaciDi(patient(a.pid)).length) return;
  a.farmaci = farmaciColloquio(a);
}

function cambiaFarmaci(p, lista) {
  for (const a of db.appts) if (a.pid === p.id && !a.farmaci && colloquioChiuso(a)) fissaFarmaci(a);
  p.farmaci = lista;
}

function nuovoFarmaco(aggiungi) {
  const nome = h('input', { maxlength: 60, placeholder: 'Nome', 'aria-label': 'Nome del farmaco', autocomplete: 'off' });
  const dose = h('input', { maxlength: 80, placeholder: 'Dose e quando', 'aria-label': 'Dose e quando', autocomplete: 'off' });
  return h('form', { class: 'nuovo-farmaco', onsubmit: (e) => {
    e.preventDefault();
    if (!nome.value.trim()) { nome.focus(); return; }
    aggiungi({ id: uid(), nome: nome.value.trim(), dose: dose.value.trim() });
  } }, nome, dose, h('button', { class: 'btn' }, 'Aggiungi'));
}

// Nella scheda del paziente.
function farmaciScheda(p) {
  const box = h('section', { class: 'foglio farmaci-box' });
  const cambia = (lista) => { cambiaFarmaci(p, lista); save(); mostra(); $('input', box).focus(); };
  const mostra = () => box.replaceChildren(
    h('h2', {}, capsula(), 'Farmaci'),
    farmaciDi(p).length
      ? h('ul', { class: 'farmaci' }, farmaciDi(p).map((f) => h('li', {}, capsula(), farmacoTesto(f),
        h('button', { type: 'button', 'aria-label': `Togli ${f.nome}`, title: 'Togli', onclick: () => cambia(farmaciDi(p).filter((x) => x !== f)) }, '×'))))
      : h('p', {}, 'Nessun farmaco segnato.'),
    nuovoFarmaco((f) => cambia([...farmaciDi(p), f])));
  mostra();
  return box;
}

// Nel pannello del colloquio.
function farmaciPannello(a) {
  const p = patient(a.pid);
  const box = h('section', { class: 'farmaci-box farmaci-colloquio tinta tangerine' });

  // Segna una variazione solo in questo colloquio.
  const segna = (id, dati) => {
    a.farmaci = farmaciColloquio(a).map((f) => (f.id === id ? { ...f, ...dati } : f));
    save();
  };

  const riga = (f) => {
    const esito = f.esito || '';
    const info = ESITI[esito];
    const inScheda = farmaciDi(p).find((x) => farmacoId(x) === f.id);
    const nota = info.chiedi ? h('input', { maxlength: 120, placeholder: info.chiedi, 'aria-label': `${info.chiedi}: ${f.nome}`, autocomplete: 'off' }) : null;
    const porta = info.scheda && inScheda ? h('button', { type: 'button', class: 'link', onclick: () => {
      const dose = nota.value.trim();
      if (esito !== 'sospeso' && !dose) { nota.focus(); return; }
      cambiaFarmaci(p, esito === 'sospeso'
        ? farmaciDi(p).filter((x) => x !== inScheda)
        : farmaciDi(p).map((x) => (x === inScheda ? { ...x, id: f.id, dose } : x)));
      save(); mostra();
      stato('Scheda aggiornata', false);
      $('button[aria-pressed="true"]', box)?.focus();
    } }, info.scheda) : null;
    const aggiornaTasto = () => { if (porta) porta.hidden = esito !== 'sospeso' && nota.value.trim() === inScheda.dose; };
    if (nota) {
      nota.value = f.nota || '';
      nota.addEventListener('input', () => { segna(f.id, { nota: nota.value }); aggiornaTasto(); });
      aggiornaTasto();
    }
    return h('li', { 'data-farmaco': f.id },
      h('p', { class: 'nome' }, capsula(), h('b', {}, f.nome), f.dose ? h('span', {}, f.dose) : null),
      h('div', { class: 'esiti', role: 'group', 'aria-label': `Com’è andata con ${f.nome}` }, Object.entries(ESITI).map(([v, e]) =>
        h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === esito), onclick: () => {
          segna(f.id, { esito: v, nota: '' });
          mostra();
          const li = [...box.querySelectorAll('[data-farmaco]')].find((x) => x.dataset.farmaco === f.id);
          ($('input', li) || $('[aria-pressed="true"]', li)).focus();
        } }, e.nome))),
      nota, porta);
  };

  const mostra = () => {
    const lista = farmaciColloquio(a);
    box.replaceChildren(
      h('h3', {}, capsula(), 'Farmaci'),
      h('p', { class: 'spiega' }, !lista.length ? 'Nessun farmaco segnato. Se ne aggiungi uno va anche nella scheda.'
        : !a.farmaci && a.date < iso(new Date()) ? 'Ripresi dalla scheda di adesso: controlla che allora fossero gli stessi.'
          : 'Ripresi dalla scheda. Quello che cambi qui vale solo per questo colloquio.'),
      lista.length ? h('ul', {}, lista.map(riga)) : '',
      h('details', { open: !lista.length }, h('summary', {}, 'Aggiungi un farmaco'), nuovoFarmaco((f) => {
        const prima = farmaciColloquio(a);
        cambiaFarmaci(p, [...farmaciDi(p), f]);
        a.farmaci = [...prima, f];
        save(); mostra();
        $('summary', box).focus();
      })));
  };
  mostra();
  return box;
}
