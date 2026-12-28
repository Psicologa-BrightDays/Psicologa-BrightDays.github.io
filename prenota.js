'use strict';

const form = document.querySelector('#book');
const studio = new URLSearchParams(location.search).get('p') || '';
const fmt = (iso, o) => new Date(iso + 'T12:00').toLocaleDateString('it-IT', o);
const longDay = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' });

let day = null;
let time = null;
let avatar = '';        // facoltativo: resta vuoto se la persona lo toglie
let deciso = false;     // la persona l'ha scelto o tolto adesso: non si cambia più da solo
let ricerca = Promise.resolve();

/* Su questo dispositivo, dopo una richiesta, restano solo nome e folletto. */
const RICORDO = `studio-io-${studio}`;
function ricordo() {
  try {
    const r = JSON.parse(localStorage.getItem(RICORDO));
    return r && typeof r.name === 'string' ? { name: r.name.slice(0, 80), avatar: Avatar.valido(r.avatar) ? r.avatar : '' } : null;
  } catch { return null; }
}
function ricorda(name) {
  try { localStorage.setItem(RICORDO, JSON.stringify({ name, avatar })); } catch { /* memoria piena o bloccata: pazienza */ }
}
function riconosci() {
  const r = ricordo();
  document.querySelector('#ricordo').hidden = !r;
  form.elements.name.value = r ? r.name : '';
  avatar = r ? r.avatar : '';
  deciso = false;
  mostraAvatar();
}

// Con nome, cognome e telefono completi il folletto arriva da solo. A chi non ne ha uno se ne propone
// un altro, con le stesse parole: vederlo comparire non dice se quella persona è già paziente.
let cercato = '';
function trovaFolletto() {
  const f = form.elements;
  const r = ricordo();
  const mio = r && Ponte.nomeChiave(r.name) === Ponte.nomeChiave(f.name.value) ? r.avatar : '';
  const chi = Ponte.persona(f.name.value, f.phone.value);
  if (deciso || chi === cercato) return ricerca;
  cercato = chi;
  if (!chi) { avatar = mio; mostraAvatar(); return ricerca; }
  ricerca = Ponte.cercaFolletto(chi).then(
    (a) => (Avatar.valido(a) ? a : mio || Avatar.proposta(chi)),
    () => mio   // senza rete non si propone niente, per non sostituire quello vero
  ).then((a) => { if (!deciso && cercato === chi) { avatar = a; mostraAvatar(); } });
  return ricerca;
}

// Orari di un giorno, ognuno con il suo stato: libero, richiesto o occupato.
const slots = (iso) => Orari.prenotabili(Ponte.profilo(), iso, Ponte.occupati(), Ponte.attese());
const libero = (s) => s.stato !== 'occupato';
function option(label, pressed, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pick';
  b.setAttribute('aria-pressed', String(pressed));
  b.append(...label);
  b.addEventListener('click', onClick);
  return b;
}

const span = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };

function render() {
  const days = [];
  for (let i = 0; i < Ponte.profilo().settimaneVisibili * 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toLocaleDateString('sv');
    if (slots(iso).some(libero)) days.push(iso);
  }
  if (!days.includes(day)) { day = days[0] || null; time = null; }
  const times = day ? slots(day) : [];
  if (!times.some((s) => s.time === time && libero(s))) time = null;
  document.querySelector('#legend').hidden = !times.some((s) => s.stato === 'richiesto');

  // Ridisegnare toglie il focus: lo si ricorda per chi usa la tastiera.
  const focused = document.activeElement?.dataset?.key;

  document.querySelector('#days').replaceChildren(...days.map((iso) => {
    const b = option(
      [span('small', fmt(iso, { weekday: 'short' })), span('b', fmt(iso, { day: 'numeric' })), span('small', fmt(iso, { month: 'short' }))],
      iso === day, () => { day = iso; time = null; render(); });
    b.dataset.key = iso;
    b.setAttribute('aria-label', longDay(iso));
    return b;
  }));

  const box = document.querySelector('#times');
  if (!times.length) {
    box.replaceChildren(span('p', 'Al momento non ci sono orari liberi. Riprova più avanti.'));
  } else {
    box.replaceChildren(...times.map(({ time: t, stato }) => {
      const nota = { richiesto: 'in attesa', occupato: 'occupato' }[stato];
      const b = option(nota ? [t, span('small', nota)] : [t], t === time, () => { time = t; render(); });
      b.classList.add(stato);
      b.disabled = stato === 'occupato';
      b.dataset.key = t;
      return b;
    }));
  }

  if (focused) document.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  document.querySelector('#summary').textContent = time
    ? `Hai scelto ${longDay(day)} alle ${time}, ${form.elements.mode.value.toLowerCase()}.`
    : '';
}

function mostraAvatar() {
  const tasto = (testo, cls, fn) => { const b = span('button', testo); b.type = 'button'; b.className = cls; b.addEventListener('click', fn); return b; };
  const crea = async () => {
    const nuovo = await AvatarEditor.apri(avatar);
    if (nuovo) { avatar = nuovo; deciso = true; }
    mostraAvatar();
    document.querySelector('#avatar .btn').focus({ preventScroll: true });
  };
  const testo = span('div', '');
  testo.style.flex = '1 1 220px';
  const tasti = span('div', '');
  tasti.className = 'av-tasti';
  tasti.append(tasto(avatar ? 'Cambialo' : 'Crea il tuo folletto', 'btn', crea));
  if (avatar) tasti.append(tasto('Toglilo', 'link', () => { avatar = ''; deciso = true; mostraAvatar(); }));
  testo.append(span('p', avatar
    ? 'Ecco il tuo folletto! Sta sulla tua scheda, al posto di una foto. Se non ti somiglia, cambialo.'
    : 'Compare da solo quando scrivi nome, cognome e telefono, oppure crealo tu: starà sulla tua scheda, al posto di una foto. È facoltativo.'), tasti);
  // Senza avatar si mostra un esempio.
  document.querySelector('#avatar').replaceChildren(Avatar.disegna(avatar || '10000101000', 'av-tondo'), testo);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = form.elements;
  const error = document.querySelector('#book-error');
  const name = f.name.value.trim();
  const phone = f.phone.value.trim();
  error.textContent = '';

  if (!time) { error.textContent = 'Scegli un giorno e un’ora.'; return; }
  if (!name) { error.textContent = 'Scrivi nome e cognome.'; f.name.focus(); return; }
  if (!/^[+\d][\d\s./-]{5,}$/.test(phone)) { error.textContent = 'Controlla il numero di telefono.'; f.phone.focus(); return; }
  if (!f.email.validity.valid) { error.textContent = 'Controlla l’indirizzo email.'; f.email.focus(); return; }
  if (!f.consent.checked) { error.textContent = 'Per inviare serve il consenso.'; f.consent.focus(); return; }
  const invio = form.querySelector('.big');
  invio.disabled = true;
  await trovaFolletto();
  if (!slots(day).some((s) => s.time === time && libero(s))) {
    invio.disabled = false;
    render();
    error.textContent = 'Questo orario è appena stato preso. Scegline un altro.';
    return;
  }

  const richiesta = { name, phone, email: f.email.value.trim(), mode: f.mode.value, date: day, time };
  if (avatar) richiesta.avatar = avatar;
  try {
    await Ponte.invia(richiesta);
  } catch {
    error.textContent = 'La richiesta non è partita. Contatta direttamente lo studio.';
    return;
  } finally {
    invio.disabled = false;
  }
  ricorda(name);
  document.querySelector('#done-text').textContent = `Hai chiesto ${longDay(richiesta.date)} alle ${richiesta.time}. Sarai ricontattato al numero ${phone} per la conferma.`;
  form.hidden = true;
  const done = document.querySelector('#done');
  done.hidden = false;
  done.querySelector('.bouquet').replaceChildren(Flora.row('', 'campanula', 'margherita', 'giglio'));
  done.focus();
  Flora.sboccia('Richiesta inviata');
});

document.querySelector('#again').addEventListener('click', () => {
  form.reset();
  day = time = null;
  cercato = '';
  riconosci();
  form.hidden = false;
  document.querySelector('#done').hidden = true;
  render();
});

form.addEventListener('change', (e) => {
  if (e.target.name === 'mode') render();
  if (e.target.name === 'name' || e.target.name === 'phone') trovaFolletto();
});
document.querySelector('#ricordo button').addEventListener('click', () => {
  localStorage.removeItem(RICORDO);
  form.elements.phone.value = form.elements.email.value = '';
  cercato = '';
  riconosci();
  form.elements.name.focus();
});
const hero = document.querySelector('.hero');
hero.prepend(Flora.row('left', 'eucalipto', 'margherita', 'fronda'));
hero.append(Flora.row('right', 'ricciolo', 'soffioni', 'tulipano'));
async function avvio() {
  const notice = document.querySelector('#notice');
  const onCambio = () => { if (Ponte.profilo()) render(); };
  try {
    if (!/^[\w-]{1,128}$/.test(studio) || !await Ponte.apri(studio, { onCambio })) {
      notice.textContent = 'Questo link non è valido. Chiedi al tuo psicologo quello giusto.';
      return;
    }
  } catch {
    notice.textContent = 'Non riesco a caricare gli orari. Controlla la rete e ricarica la pagina.';
    return;
  }
  const nome = Ponte.profilo().nome;
  document.title = `Prenota un colloquio con ${nome}`;
  document.querySelector('#title').textContent = document.title;
  document.querySelector('#trial').hidden = Nuvola.attiva;
  notice.hidden = true;
  form.hidden = false;
  riconosci();
  render();
}
avvio();
