'use strict';
// La scheda del paziente: folletto, contatti, farmaci e sedute.

const SEGNI = { fissato: '○', fatto: '✓', disdetto: '×', assente: '–' };

function sedutaRiga(a) {
  const variati = (a.farmaci || []).filter((f) => f.esito);
  const d = parse(a.date);
  const passata = a.date < iso(new Date());
  const testo = a.status === 'fissato' && passata ? 'Da segnare' : STATUS[a.status];
  return h('li', {}, h('button', { class: `riga ${a.status}${a.status === 'fissato' && passata ? ' da-segnare' : ''}`, onclick: () => { openAppt = a.id; renderPanel(); } },
    h('span', { class: 'giorno' },
      h('small', {}, fmt(d, { weekday: 'short' })), h('b', {}, String(d.getDate())), h('small', {}, fmt(d, { month: 'short' }))),
    h('span', { class: 'cosa' },
      h('span', { class: 'who' }, a.note.theme || `Colloquio ${a.mode === 'Online' ? 'online' : 'in studio'}`),
      h('small', {}, [`${a.time}`, d.getFullYear() === new Date().getFullYear() ? '' : String(d.getFullYear()),
        a.note.tags.join(', '), a.note.mood ? `umore ${a.note.mood}/5` : ''].filter(Boolean).join(' · ')),
      variati.length ? h('small', { class: 'variati' }, capsula(), variati.map((f) => `${f.nome}, ${variazione(f)}`).join(' · ')) : null),
    h('span', { class: 'esito' }, h('i', { 'aria-hidden': 'true' }, SEGNI[a.status]), testo)));
}

function patientCard(p) {
  const field = (label, key, rows) => {
    const el = h(rows ? 'textarea' : 'input', { rows, type: rows ? null : 'tel' });
    el.value = p[key];
    el.addEventListener('input', () => { p[key] = el.value; save(); });
    return h('label', {}, label, el);
  };
  const oggi = iso(new Date());
  const tutte = db.appts.filter((a) => a.pid === p.id).sort(byWhen);
  const prossime = tutte.filter((a) => a.date >= oggi && a.status === 'fissato');
  const passate = tutte.filter((a) => !prossime.includes(a)).reverse();

  const cambiaAvatar = async () => {
    const nuovo = await AvatarEditor.apri(p.avatar);
    // Nel frattempo l'agenda può essersi bloccata o la scheda chiusa.
    if (!nuovo || !db || !db.patients.includes(p)) return;
    p.avatar = nuovo;
    save();
    render();
  };

  const remove = () => {
    if (!confirm(`Eliminare ${p.name}, tutti i suoi appuntamenti e appunti? Non si può annullare.`)) return;
    db.appts = db.appts.filter((a) => a.pid !== p.id);
    db.patients = db.patients.filter((x) => x.id !== p.id);
    openPatient = openAppt = null;
    save();
    render();
  };

  const elenco = (titolo, cls, lista, vuoto) => h('section', { class: `sedute ${cls}` },
    h('h2', {}, titolo, h('span', { class: 'quante' }, String(lista.length))),
    lista.length ? h('ol', { class: 'history' }, lista.map(sedutaRiga)) : h('p', {}, vuoto));

  return [
    h('header', { class: `testata ${colorOf(p.id)}` },
      h('button', { class: 'ritratto', onclick: cambiaAvatar, title: p.avatar ? 'Cambia il folletto' : 'Crea il folletto', 'aria-label': p.avatar ? 'Cambia il folletto' : 'Crea il folletto' },
        Avatar.disegna(p.avatar, 'av-tondo') || Flora.draw('stelle', 'av-tondo')),
      h('h1', {}, p.name),
      h('div', { class: 'tasti' },
        h('button', { class: 'btn primary', onclick: () => openForm(null, { name: p.name }) }, 'Fissa seduta'),
        h('button', { class: 'btn', onclick: () => { statsPid = p.id; view = 'stats'; openPatient = null; render(); } }, 'Statistiche'),
        h('button', { class: 'btn', onclick: () => { openPatient = null; render(); } }, 'Torna all’archivio'))),
    h('div', { class: 'scheda' },
      h('div', { class: 'colonna' },
        h('section', { class: 'foglio' }, field('Telefono', 'phone'), field('Informazioni da tenere presenti', 'info', 4)),
        farmaciScheda(p)),
      h('div', { class: 'colonna' },
        elenco('In programma', 'future', prossime, 'Nessuna seduta fissata.'),
        elenco('Già passate', 'passate', passate, 'Ancora nessuna seduta.'))),
    h('button', { class: 'btn danger', onclick: remove }, 'Elimina paziente')
  ];
}
