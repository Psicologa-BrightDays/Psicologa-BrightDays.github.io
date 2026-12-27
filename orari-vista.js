'use strict';
// Sezione "Orari": link per i clienti, settimana tipo e giorni particolari.

let giornoScelto = null;

const salvaOrari = () => {
  const p = Ponte.profilo();
  const oggi = iso(new Date());
  for (const d of Object.keys(p.eccezioni)) if (d < oggi) delete p.eccezioni[d];
  const out = $('#saved');
  Ponte.salvaProfilo(p).then(
    () => { out.textContent = 'Orari salvati'; out.classList.remove('error'); },
    () => { out.textContent = 'Orari non salvati: controlla la connessione'; out.classList.add('error'); });
};

const linkClienti = () => {
  const url = new URL('prenota.html', location.href);
  url.searchParams.set('p', utente.id);
  return url.href;
};

function hoursView() {
  const p = Ponte.profilo();
  // Si parte dal primo giorno di lavoro, a cominciare da oggi.
  giornoScelto ??= [...Array(14)].map((_, i) => iso(addDays(new Date(), i)))
    .find((d) => Orari.delGiorno(p, d).length) || iso(new Date());

  /* link */
  const link = h('input', { readonly: true, 'aria-label': 'Il tuo link per i clienti', onfocus: (e) => e.target.select() });
  link.value = linkClienti();
  const copia = h('button', {
    class: 'btn primary', onclick: async () => {
      try { await navigator.clipboard.writeText(link.value); copia.textContent = 'Copiato'; }
      catch { link.select(); copia.textContent = 'Premi Ctrl+C'; }
    }
  }, 'Copia link');
  const nome = h('input', { maxlength: 60 });
  nome.value = p.nome;
  nome.addEventListener('change', () => { if (nome.value.trim()) { p.nome = nome.value.trim(); salvaOrari(); } });

  const share = h('section', { class: 'sheet' },
    h('h2', {}, 'Il tuo link per i clienti'),
    h('p', {}, 'Mandalo ai tuoi clienti: da lì possono prenotarsi solo con te.'),
    link,
    h('div', { class: 'actions start' }, copia,
      h('a', { class: 'btn', href: linkClienti(), target: '_blank', rel: 'noopener' }, 'Guarda come lo vedono')),
    Nuvola.attiva ? null : h('p', { class: 'error' }, 'Prova: questo link funziona solo in questo browser. Per mandarlo ai clienti vedi PUBBLICARE.md.'),
    h('label', {}, 'Il tuo nome, come lo leggono i clienti', nome));

  /* settimana tipo */
  const settimana = h('section', { class: 'sheet' }, h('h2', {}, 'La tua settimana tipo'),
    h('p', {}, 'Vale tutte le settimane, salvo i giorni che cambi qui sotto.'));
  const errore = h('p', { class: 'error', role: 'alert' });
  const righe = h('div', { class: 'weekly' });

  function riga(n) {
    const fasce = p.orari[n] ?? [];
    const nomeGiorno = fmt(parse(`2024-01-0${n || 7}`), { weekday: 'long' });   // 1/1/2024 era lunedì
    const tempo = (f, k, etichetta) => {
      const el = h('input', { type: 'time', 'aria-label': `${nomeGiorno}, ${etichetta}` });
      el.value = f[k];
      el.addEventListener('change', () => {
        const nuovo = { ...f, [k]: el.value };
        if (!nuovo.da || !nuovo.a || nuovo.da >= nuovo.a) {
          errore.textContent = `${nomeGiorno}: l’ora di inizio deve venire prima di quella di fine.`;
          return;
        }
        errore.textContent = '';
        f[k] = el.value;
        salvaOrari();
        disegnaGiorno();
      });
      return el;
    };
    const el = h('fieldset', { class: 'weekday-row' }, h('legend', {}, nomeGiorno),
      fasce.length
        ? fasce.map((f, i) => h('span', { class: 'band' }, 'dalle', tempo(f, 'da', 'inizio'), 'alle', tempo(f, 'a', 'fine'),
          h('button', {
            type: 'button', class: 'chip', 'aria-label': `Togli questa fascia di ${nomeGiorno}`,
            onclick: () => { fasce.splice(i, 1); salvaOrari(); el.replaceWith(riga(n)); disegnaGiorno(); }
          }, '×')))
        : h('span', { class: 'free' }, 'Chiuso'),
      h('button', {
        type: 'button', class: 'chip', onclick: () => {
          const fine = fasce.at(-1)?.a;
          const da = fine && fine < '22:00' ? fine : '14:00';
          p.orari[n] = [...fasce, { da, a: Orari.toTime(Math.min(Orari.toMin(da) + 120, 1439)) }];
          salvaOrari();
          el.replaceWith(riga(n));
          disegnaGiorno();
        }
      }, '+ fascia'));
    return el;
  }
  righe.append(...[1, 2, 3, 4, 5, 6, 0].map(riga));
  settimana.append(righe, errore);

  /* un giorno particolare */
  const particolare = h('section', { class: 'sheet' });

  function disegnaGiorno() {
    const d = giornoScelto;
    const aperti = Orari.delGiorno(p, d);
    const tutti = [...new Set([...Orari.standard(p, d), ...aperti])].sort();
    const data = h('input', { type: 'date', min: iso(new Date()) });
    data.value = d;
    data.addEventListener('change', () => { if (data.value) { giornoScelto = data.value; disegnaGiorno(); } });

    const imposta = (lista) => {
      const nuova = [...new Set(lista)].sort();
      if (nuova.join() === Orari.standard(p, d).join()) delete p.eccezioni[d];
      else p.eccezioni[d] = nuova;
      salvaOrari();
      disegnaGiorno();
    };

    const chips = tutti.map((t) => {
      const aperto = aperti.includes(t);
      const preso = Orari.tocca(db.appts.filter((a) => a.status !== 'disdetto'), d, Orari.toMin(t), p.durata);
      return h('button', {
        type: 'button', class: 'chip hour', 'aria-pressed': String(aperto),
        onclick: () => imposta(aperto ? aperti.filter((x) => x !== t) : [...aperti, t])
      }, t, preso ? h('small', {}, ' occupata') : null);
    });

    const extra = h('input', { type: 'time', 'aria-label': 'Ora in più' });
    const altri = Object.keys(p.eccezioni).filter((x) => x >= iso(new Date())).sort();

    particolare.replaceChildren(
      h('h2', {}, 'Un giorno particolare'),
      h('p', {}, 'Scegli il giorno e tocca un’ora per chiuderla o riaprirla. Le ore colorate sono prenotabili.'),
      h('label', {}, 'Giorno', data),
      h('div', { class: 'hours' }, chips.length ? chips : h('p', { class: 'free' }, 'Nessun orario in questo giorno.')),
      h('div', { class: 'band' }, 'Aggiungi un’ora', extra,
        h('button', { type: 'button', class: 'btn', onclick: () => { if (extra.value) imposta([...aperti, extra.value]); } }, 'Aggiungi')),
      h('div', { class: 'actions start' },
        h('button', { type: 'button', class: 'btn', onclick: () => imposta([]) }, 'Chiudi tutto il giorno'),
        p.eccezioni[d]
          ? h('button', { type: 'button', class: 'btn', onclick: () => imposta(Orari.standard(p, d)) }, 'Torna all’orario standard')
          : null),
      altri.length
        ? h('div', {}, h('h3', {}, 'Giorni che hai cambiato'), h('div', { class: 'hours' }, altri.map((x) =>
          h('button', { type: 'button', class: 'chip', onclick: () => { giornoScelto = x; disegnaGiorno(); } },
            fmt(parse(x), { weekday: 'short', day: 'numeric', month: 'short' })))))
        : '');
  }
  disegnaGiorno();

  /* regole */
  const numero = (etichetta, k, min, max) => {
    const el = h('input', { type: 'number', min, max });
    el.value = p[k];
    el.addEventListener('change', () => {
      const v = Math.round(Number(el.value));
      if (v < min || v > max) { el.value = p[k]; return; }
      p[k] = v;
      salvaOrari();
      disegnaGiorno();
    });
    return h('label', {}, etichetta, el);
  };
  const regole = h('section', { class: 'sheet' }, h('h2', {}, 'Colloqui'),
    h('div', { class: 'row' }, numero('Durata (minuti)', 'durata', 10, 240), numero('Un orario ogni (minuti)', 'passo', 10, 240)),
    h('div', { class: 'row' }, numero('Preavviso minimo (ore)', 'preavvisoOre', 0, 336), numero('Settimane prenotabili', 'settimaneVisibili', 1, 26)));

  return [h('div', { class: 'bar' }, h('h1', {}, 'Orari')), share, particolare, settimana, regole];
}
