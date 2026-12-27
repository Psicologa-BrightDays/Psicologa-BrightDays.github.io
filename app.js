'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const TAGS = ['Ansia', 'Umore', 'Sonno', 'Lavoro', 'Famiglia', 'Coppia', 'Autostima', 'Lutto', 'Corpo', 'Relazioni'];
const STATUS = { fissato: 'Fissato', fatto: 'Svolto', disdetto: 'Disdetto', assente: 'Non presentato' };
const LOCK_AFTER = 10 * 60 * 1000;

let db = null;
let utente = null;         // chi è entrato: { id, nome, email }
let view = 'oggi';
let calMode = 'week';     // calendario: settimana o mese
let monthStart;
let lastView = null;
let weekStart;            // lunedì della settimana mostrata
let openAppt = null;      // id dell'appuntamento aperto nel pannello
let openPatient = null;   // id della scheda paziente aperta
let editing = null;       // id dell'appuntamento in modifica nel modulo
let search = '';
let idleTimer;

/* ---------- utilità ---------- */

// Crea elementi senza innerHTML: i testi scritti dall'utente restano testo.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((c) => c != null && c !== false));
  return el;
}

const uid = () => crypto.randomUUID();
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => new Date(s + 'T12:00');
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function monday(d) { return parse(iso(addDays(d, -((d.getDay() + 6) % 7)))); }
const fmt = (d, o) => d.toLocaleDateString('it-IT', o);
const longDate = (s) => fmt(parse(s), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const byWhen = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
const patient = (id) => db.patients.find((p) => p.id === id);
const appt = (id) => db.appts.find((a) => a.id === id);
const emptyNote = () => ({ theme: '', text: '', next: '', tags: [], mood: 0 });
const hasNote = (n) => Boolean(n.theme || n.text || n.next || n.tags.length || n.mood);

function stato(testo, errore) {
  const out = $('#saved');
  out.textContent = testo;
  out.classList.toggle('error', errore);
}
Store.onStato(stato);

const pubblica = () => Ponte.pubblicaOccupati(db.appts)
  .catch(() => stato('Orari occupati non aggiornati online: controlla la connessione', true));

function save() {
  pubblica();
  Store.save(db).then(
    () => stato('Salvato', false),
    () => stato('Non salvato: spazio esaurito o bloccato dal browser', true)
  );
}

/* ---------- blocco e accesso ---------- */

const senzaPassword = () => !Nuvola.attiva && CONFIG.senzaPassword;

// Primo passo: chi sei (Google, o un nome in prova).
function showLogin(errore = '') {
  $('#app').hidden = true;
  $('#lock').hidden = false;
  $('#lock-form').hidden = true;
  $('#login-form').hidden = false;
  $('#demo-wrap').hidden = Nuvola.attiva;
  $('#login-btn').textContent = Nuvola.attiva ? 'Accedi con Google' : 'Entra in prova';
  $('#login-text').textContent = Nuvola.attiva
    ? 'Entra con il tuo indirizzo Gmail per aprire la tua agenda.'
    : 'Versione di prova, senza Gmail: scrivi un nome. Ogni nome ha la sua agenda e il suo link.';
  $('#login-error').textContent = errore;
}

// Secondo passo: la password che protegge pazienti e appunti.
function showLock() {
  const isNew = !Store.exists();
  $('#app').hidden = true;
  $('#lock').hidden = false;
  $('#login-form').hidden = true;
  $('#lock-form').hidden = false;
  $('#who').textContent = utente.email || utente.nome;
  $('#pwd2-wrap').hidden = !isNew;
  $('#lock-btn').textContent = isNew ? 'Crea l’agenda' : 'Entra';
  $('#lock-text').textContent = isNew
    ? 'Scegli una password di almeno 8 caratteri. Protegge pazienti e appunti: se la dimentichi non si possono recuperare.'
    : 'Inserisci la password per aprire appuntamenti e appunti.';
  $('#pwd').value = $('#pwd2').value = '';
  $('#lock-error').textContent = '';
  $('#pwd').focus();
}

async function lockNow() {
  if (!db) return;
  clearTimeout(idleTimer);
  if ($('#dlg').open) $('#dlg').close();
  $('#app').hidden = true;
  await Store.close();
  db = null;
  openAppt = openPatient = editing = null;
  search = '';
  $('#view').replaceChildren();
  $('#panel').replaceChildren();
  $('#names').replaceChildren();
  $('#appt-form').reset();
  showLock();
}

function resetIdle() {
  clearTimeout(idleTimer);
  if (db && !senzaPassword()) idleTimer = setTimeout(lockNow, LOCK_AFTER);
}

$('#lock-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const pwd = $('#pwd').value;
  const error = $('#lock-error');
  const isNew = !Store.exists();
  if (isNew && pwd.length < 8) { error.textContent = 'La password deve avere almeno 8 caratteri.'; return; }
  if (isNew && pwd !== $('#pwd2').value) { error.textContent = 'Le due password non coincidono.'; return; }
  $('#lock-btn').disabled = true;
  try {
    // Un altro dispositivo può aver salvato nel frattempo. Senza rete si usa la copia di qui.
    if (!isNew) await Store.allinea().catch(() => {});
    if (isNew) {
      db = { patients: [], appts: [] };
      await Store.create(pwd, db);
    } else {
      db = await Store.open(pwd);
    }
    $('#pwd').value = $('#pwd2').value = '';
    $('#lock').hidden = true;
    $('#app').hidden = false;
    $('#saved').textContent = '';
    view = 'oggi';
    calMode = 'week';
    lastView = null;
    weekStart = monday(new Date());
    monthStart = new Date();
    const esempi = `studio-esempi:${utente.id}`;
    if (senzaPassword() && !db.patients.length && !localStorage.getItem(esempi)) {
      addExamples();
      localStorage.setItem(esempi, '1');
    }
    pubblica();
    render();
    resetIdle();
  } catch {
    db = null;
    error.textContent = isNew ? 'Non riesco a salvare in questo browser.' : 'Password errata.';
  } finally {
    $('#lock-btn').disabled = false;
  }
});

/* ---------- agenda ---------- */

function render() {
  for (const b of document.querySelectorAll('nav button')) {
    b.toggleAttribute('aria-current', b.dataset.view === view);
  }
  const tab = $('.top nav [aria-current]');
  if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft - 40;
  const views = {
    oggi: todayView,
    agenda: () => (calMode === 'month' ? monthView() : agendaView()),
    requests: requestsView,
    hours: hoursView,
    archive: () => (openPatient && patient(openPatient) ? patientCard(patient(openPatient)) : archiveView()),
    stats: statsView,
    data: dataView
  };
  $('#view').replaceChildren(...views[view]());
  // L'animazione d'entrata parte solo quando si cambia sezione.
  const key = view + calMode + openPatient;
  $('#view').classList.remove('enter');
  if (key !== lastView) { void $('#view').offsetWidth; $('#view').classList.add('enter'); lastView = key; }
  updateBadge();
  renderPanel();
}

/* ---------- richieste dai pazienti ---------- */

function updateBadge() {
  const n = Ponte.richieste().length;
  $('#req-count').textContent = n;
  $('#req-count').hidden = !n;
}

function requestsView() {
  const list = Ponte.richieste().sort(byWhen);
  return [
    h('div', { class: 'bar' },
      h('h1', {}, 'Richieste'),
      h('a', { class: 'btn', href: linkClienti(), target: '_blank', rel: 'noopener' }, 'Apri la pagina dei clienti')),
    list.length
      ? h('ul', { class: 'people' }, list.map((r) => {
        const busy = clashes([r.date], r.time, Ponte.profilo().durata);
        const altri = list.filter((x) => x.id !== r.id && x.date === r.date && x.time === r.time);
        return h('li', { class: 'request' },
          h('span', { class: 'who' }, r.name),
          h('span', {}, `${longDate(r.date)}, ${r.time} · ${r.mode === 'Online' ? 'Online' : 'In studio'}`),
          h('small', {}, [r.phone, r.email].filter(Boolean).join(' · ')),
          busy.length ? h('small', { class: 'error' }, `Si sovrappone a ${patient(busy[0].pid).name}, ${busy[0].time}`) : null,
          altri.length ? h('small', { class: 'error' }, `Stessa ora chiesta anche da ${altri.map((x) => x.name).join(', ')}`) : null,
          h('div', { class: 'actions start' },
            h('button', { class: 'btn primary', onclick: () => acceptRequest(r) }, 'Conferma'),
            h('button', { class: 'btn danger', onclick: () => rejectRequest(r) }, 'Rifiuta')));
      }))
      : h('p', { class: 'free' }, 'Nessuna richiesta in attesa.')
  ];
}

function acceptRequest(r) {
  editing = null;
  const dur = Ponte.profilo().durata;
  if (clashes([r.date], r.time, dur).length && !confirm('L’orario è già occupato. Confermare lo stesso?')) return;
  const name = r.name.trim();
  let p = db.patients.find((x) => x.name.toLowerCase() === name.toLowerCase());
  // Stesso nome ma telefono diverso: può essere un'altra persona.
  const digits = (s) => s.replace(/\D/g, '');
  if (p && p.phone && digits(p.phone) !== digits(r.phone)
    && !confirm(`Esiste già ${p.name} con un altro telefono (${p.phone}).\nOK = è la stessa persona. Annulla = crea una scheda nuova.`)) p = null;
  if (!p) {
    const taken = db.patients.some((x) => x.name.toLowerCase() === name.toLowerCase());
    p = { id: uid(), name: taken ? `${name} (${r.phone})` : name, phone: r.phone, info: r.email ? `Email: ${r.email}` : '' };
    db.patients.push(p);
  }
  if (!p.phone) p.phone = r.phone;
  db.appts.push({ id: uid(), pid: p.id, date: r.date, time: r.time, dur, mode: r.mode === 'Online' ? 'Online' : 'In studio', status: 'fissato', note: emptyNote() });
  save();
  Ponte.rimuovi(r.id).catch(() => stato('Richiesta non rimossa online: controlla la connessione', true));
  render();
  Flora.sboccia('Appuntamento confermato');
}

function rejectRequest(r) {
  if (!confirm(`Rifiutare la richiesta di ${r.name}? Ricorda di avvisare al ${r.phone}.`)) return;
  Ponte.rimuovi(r.id).catch(() => stato('Richiesta non rimossa online: controlla la connessione', true));
  render();
}

function agendaView() {
  const days = [...Array(7)].map((_, i) => addDays(weekStart, i));
  const today = iso(new Date());
  const move = (n) => () => { weekStart = n ? addDays(weekStart, n * 7) : monday(new Date()); render(); };

  const bar = calendarBar(`${fmt(days[0], { day: 'numeric', month: 'long' })} – ${fmt(days[6], { day: 'numeric', month: 'long' })}`, move, 'Periodo');

  const week = h('div', { class: 'week' }, days.map((d) => {
    const key = iso(d);
    const list = db.appts.filter((a) => a.date === key).sort(byWhen);
    return h('section', { class: 'day' + (key === today ? ' today' : '') },
      h('button', { class: 'day-head', onclick: () => openForm(null, { date: key }), title: 'Aggiungi in questo giorno' },
        h('span', {}, fmt(d, { weekday: 'short' })), h('b', {}, String(d.getDate())), h('i', { 'aria-hidden': 'true' }, '+')),
      list.length ? list.map(slot) : h('p', { class: 'free' }, 'Libero'));
  }));

  return [bar, week];
}

function slot(a) {
  return h('button', {
    class: `slot ${a.status} ${colorOf(a.pid)}` + (a.id === openAppt ? ' open' : ''),
    onclick: () => { openAppt = a.id; render(); }
  },
    h('time', {}, a.time),
    h('span', { class: 'who' }, patient(a.pid).name),
    h('small', {}, [a.mode, a.status === 'fissato' ? null : STATUS[a.status], hasNote(a.note) ? 'appunti' : null].filter(Boolean).join(' · ')));
}

/* ---------- pannello appunti ---------- */

function renderPanel() {
  const panel = $('#panel');
  const a = openAppt && appt(openAppt);
  panel.hidden = !a;
  document.body.classList.toggle('with-panel', Boolean(a));
  if (!a) { panel.replaceChildren(); return; }

  const p = patient(a.pid);
  const n = a.note;
  const prev = db.appts
    .filter((x) => x.pid === a.pid && x.id !== a.id && byWhen(x, a) < 0 && hasNote(x.note))
    .sort(byWhen).pop();

  const field = (label, key, rows, hint) => {
    const el = h(rows ? 'textarea' : 'input', { rows, placeholder: hint });
    el.value = n[key];
    el.addEventListener('input', () => { n[key] = el.value; save(); });
    return h('label', {}, label, el);
  };

  const toggle = (label, pressed, onToggle) => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(pressed),
    onclick: (e) => { onToggle(e.currentTarget); save(); }
  }, label);

  const tags = h('fieldset', {}, h('legend', {}, 'Temi emersi'), TAGS.map((t) =>
    toggle(t, n.tags.includes(t), (btn) => {
      n.tags = n.tags.includes(t) ? n.tags.filter((x) => x !== t) : [...n.tags, t];
      btn.setAttribute('aria-pressed', String(n.tags.includes(t)));
    })));

  const mood = h('fieldset', { class: 'mood' }, h('legend', {}, 'Umore (1 molto basso, 5 molto buono)'), [1, 2, 3, 4, 5].map((v) =>
    toggle(String(v), n.mood === v, (btn) => {
      n.mood = n.mood === v ? 0 : v;
      for (const c of btn.parentElement.querySelectorAll('.chip')) c.setAttribute('aria-pressed', String(Number(c.textContent) === n.mood));
    })));

  const status = h('select', { onchange: (e) => { a.status = e.target.value; save(); render(); } },
    Object.entries(STATUS).map(([v, l]) => h('option', { value: v, selected: a.status === v }, l)));

  panel.replaceChildren(
    h('div', { class: 'panel-head' },
      h('div', {},
        h('h2', {}, p.name),
        h('p', {}, `${longDate(a.date)}, ${a.time} · ${a.dur} min · ${a.mode}`)),
      h('button', { class: 'btn', onclick: () => { openAppt = null; render(); } }, 'Chiudi')),
    prev && prev.note.next
      ? h('div', { class: 'recall' }, h('h3', {}, 'Da riprendere'), h('p', {}, prev.note.next), h('small', {}, `Dalla seduta del ${longDate(prev.date)}`))
      : '',
    h('label', {}, 'Stato', status),
    field('In una riga', 'theme', 0, 'Il punto centrale della seduta'),
    tags,
    mood,
    field('Appunti', 'text', 7, 'Cosa è emerso, parole usate, osservazioni'),
    field('Da riprendere la prossima volta', 'next', 3, 'Compiti, domande aperte'),
    h('div', { class: 'actions' },
      h('button', { class: 'btn danger', onclick: () => removeAppt(a) }, 'Elimina appuntamento'),
      h('button', { class: 'btn', onclick: () => openForm(a) }, 'Sposta o modifica'),
      h('button', { class: 'btn primary', onclick: () => { save(); Flora.sboccia('Appunti salvati'); } }, 'Salva appunti')));
}

function removeAppt(a) {
  if (!confirm(`Eliminare l’appuntamento di ${patient(a.pid).name} e i suoi appunti?`)) return;
  db.appts = db.appts.filter((x) => x.id !== a.id);
  openAppt = null;
  save();
  render();
}

/* ---------- modulo appuntamento ---------- */

function openForm(a, preset = {}) {
  const f = $('#appt-form');
  f.reset();
  editing = a ? a.id : null;
  $('#dlg-title').textContent = a ? 'Modifica appuntamento' : 'Nuovo appuntamento';
  $('#repeat-wrap').hidden = Boolean(a);
  $('#overlap').textContent = '';
  $('#names').replaceChildren(...db.patients.map((p) => h('option', { value: p.name })));
  const values = a
    ? { name: patient(a.pid).name, date: a.date, time: a.time, dur: a.dur, mode: a.mode }
    : { date: iso(new Date()), dur: Ponte.profilo().durata, ...preset };
  for (const [k, v] of Object.entries(values)) f.elements[k].value = v;
  $('#dlg').showModal();
}

function clashes(dates, time, dur) {
  const start = minutes(time), end = start + dur;
  return db.appts.filter((a) => a.id !== editing && a.status !== 'disdetto' && dates.includes(a.date)
    && minutes(a.time) < end && start < minutes(a.time) + a.dur);
}

$('#appt-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const name = f.name.value.trim();
  if (!name) return;
  const date = f.date.value, time = f.time.value, dur = Number(f.dur.value), mode = f.mode.value;
  const times = editing ? 1 : Number(f.repeat.value);
  const dates = [...Array(times)].map((_, i) => iso(addDays(parse(date), i * 7)));

  const busy = clashes(dates, time, dur);
  if (busy.length) {
    const list = busy.map((a) => `${fmt(parse(a.date), { day: 'numeric', month: 'short' })} ${a.time} ${patient(a.pid).name}`).join('\n');
    if (!confirm(`Si sovrappone a:\n${list}\n\nSalvare lo stesso?`)) return;
  }

  let p = db.patients.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!p) { p = { id: uid(), name, phone: '', info: '' }; db.patients.push(p); }

  if (editing) {
    Object.assign(appt(editing), { pid: p.id, date, time, dur, mode });
    openAppt = editing;
  } else {
    const added = dates.map((d) => ({ id: uid(), pid: p.id, date: d, time, dur, mode, status: 'fissato', note: emptyNote() }));
    db.appts.push(...added);
    openAppt = null;
  }
  weekStart = monday(parse(date));
  view = 'agenda';
  calMode = 'week';
  $('#dlg').close();
  save();
  render();
  Flora.sboccia('Appuntamento salvato');
});

/* ---------- scheda paziente ---------- */

function patientCard(p) {
  const field = (label, key, rows) => {
    const el = h(rows ? 'textarea' : 'input', { rows, type: rows ? null : 'tel' });
    el.value = p[key];
    el.addEventListener('input', () => { p[key] = el.value; save(); });
    return h('label', {}, label, el);
  };
  const sessions = db.appts.filter((a) => a.pid === p.id).sort(byWhen).reverse();

  const remove = () => {
    if (!confirm(`Eliminare ${p.name}, tutti i suoi appuntamenti e appunti? Non si può annullare.`)) return;
    db.appts = db.appts.filter((a) => a.pid !== p.id);
    db.patients = db.patients.filter((x) => x.id !== p.id);
    openPatient = openAppt = null;
    save();
    render();
  };

  return [
    h('div', { class: 'bar' },
      h('h1', {}, p.name),
      h('button', { class: 'btn', onclick: () => { openPatient = null; render(); } }, 'Torna all’archivio'),
      h('button', { class: 'btn', onclick: () => { statsPid = p.id; view = 'stats'; openPatient = null; render(); } }, 'Statistiche'),
      h('button', { class: 'btn', onclick: () => openForm(null, { name: p.name }) }, 'Fissa seduta')),
    field('Telefono', 'phone'),
    field('Informazioni da tenere presenti', 'info', 3),
    h('h2', {}, 'Sedute'),
    h('ol', { class: 'history' }, sessions.map((a) => h('li', {},
      h('button', { onclick: () => { openAppt = a.id; renderPanel(); } },
        h('time', {}, `${longDate(a.date)}, ${a.time}`),
        h('span', { class: 'who' }, a.note.theme || STATUS[a.status]),
        a.note.tags.length || a.note.mood
          ? h('small', {}, [a.note.tags.join(', '), a.note.mood ? `umore ${a.note.mood}/5` : ''].filter(Boolean).join(' · '))
          : null)))),
    h('button', { class: 'btn danger', onclick: remove }, 'Elimina paziente')
  ];
}

/* ---------- copie di sicurezza ---------- */

function dataView() {
  const download = async () => {
    await Store.save(db);
    const url = URL.createObjectURL(new Blob([Store.raw()], { type: 'application/json' }));
    h('a', { href: url, download: `agenda-copia-${iso(new Date())}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return [
    h('div', { class: 'bar' }, h('h1', {}, 'Copie e sicurezza')),
    h('p', {}, Nuvola.attiva
      ? 'Appuntamenti e appunti sono cifrati con la tua password, qui e nella copia online che ritrovi sugli altri dispositivi. Senza password nessuno può leggerli, e non si può recuperare.'
      : 'Appuntamenti e appunti sono cifrati e restano solo in questo browser. Se cancelli i dati di navigazione, cambi computer o il disco si rompe, li ritrovi solo con una copia.'),
    h('p', {}, 'Scarica una copia almeno una volta a settimana. Si apre con la password che usi ora.'),
    h('div', { class: 'actions start' },
      h('button', { class: 'btn primary', onclick: download }, 'Scarica copia'),
      h('button', { class: 'btn', onclick: () => $('#file').click() }, 'Carica copia')),
    h('p', {}, 'L’agenda si blocca da sola dopo 10 minuti senza attività.'),
    senzaPassword() ? h('div', { class: 'actions start' },
      h('button', { class: 'btn', onclick: () => { addExamples(); render(); } }, 'Aggiungi pazienti di esempio'),
      h('button', { class: 'btn danger', onclick: () => {
        if (!confirm('Cancellare tutti i dati di prova?')) return;
        db.patients = []; db.appts = []; openAppt = null; save(); render();
      } }, 'Svuota i dati di prova')) : null
  ];
}

$('#file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (Store.exists() && !confirm('La copia sostituisce tutti i dati presenti in questo browser. Continuare?')) return;
  try {
    const text = await file.text();
    await lockNow();
    Store.restore(text);
    showLock();
    $('#lock-text').textContent = 'Copia caricata. Inserisci la password di quella copia.';
  } catch {
    alert('Questo file non è una copia dell’agenda.');
  }
});

/* ---------- avvio ---------- */

// Cambiamenti che arrivano da fuori. Il pannello non si ridisegna, per non interrompere chi scrive.
function daFuori(cosa) {
  if (db && cosa === 'profilo' && view === 'hours') $('#view').replaceChildren(...hoursView());
  if (!db || cosa !== 'richieste') return;
  updateBadge();
  if (view === 'requests') $('#view').replaceChildren(...requestsView());
}

async function accesso(u) {
  if (u && utente && u.id === utente.id) return;
  if (!u) {
    await lockNow();
    utente = null;
    Ponte.chiudi();
    showLogin();
    return;
  }
  utente = u;
  Store.usa(u.id);
  try {
    // Senza la copia online non si può sapere se l'agenda esiste già.
    await Store.allinea().catch((e) => { if (!Store.exists()) throw e; });
    if (!await Ponte.apri(u.id, { privato: true, onCambio: daFuori })) await Ponte.salvaProfilo(Orari.predefinito(u.nome));
  } catch {
    utente = null;
    showLogin('Non riesco a collegarmi. Controlla la rete e riprova.');
    return;
  }
  giornoScelto = null;
  showLock();
  if (senzaPassword()) {
    $('#pwd').value = $('#pwd2').value = 'solo-per-le-prove';
    $('#lock-form').requestSubmit();
  }
}

$('#login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const nome = $('#demo-name').value.trim();
  $('#login-error').textContent = '';
  if (!Nuvola.attiva && !nome) { $('#login-error').textContent = 'Scrivi un nome.'; return; }
  Account.entra(nome).catch((err) => {
    if (err.code !== 'auth/popup-closed-by-user') $('#login-error').textContent = 'Accesso non riuscito. Riprova.';
  });
});
for (const id of ['#logout', '#lock-logout']) {
  $(id).addEventListener('click', async () => { await lockNow(); Account.esci(); });
}

for (const b of document.querySelectorAll('nav button')) {
  b.addEventListener('click', () => { view = b.dataset.view; openPatient = openAppt = null; render(); });
}
$('#new-appt').addEventListener('click', () => openForm(null));
$('#lock-now').addEventListener('click', lockNow);
$('#lock-import').addEventListener('click', () => $('#file').click());
$('#dlg-cancel').addEventListener('click', () => $('#dlg').close());
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, resetIdle);
// Con l'agenda aperta in due schede, una sovrascriverebbe l'altra: questa si blocca.
addEventListener('storage', (e) => {
  if (utente && e.key === Store.key()) { if (senzaPassword()) location.reload(); else lockNow(); }
});
// I timer rallentano nelle schede in secondo piano: ricontrolla al ritorno.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (db) Store.flush(); }
  else if (!senzaPassword() && hiddenAt && Date.now() - hiddenAt > LOCK_AFTER) lockNow();
});

if (senzaPassword()) {
  $('#lock-now').hidden = true;
  $('.brand').append(h('small', {}, 'prova senza password'));
}

Account.avvia(accesso).catch(() => showLogin('Non riesco a collegarmi. Controlla la rete e ricarica la pagina.'));
