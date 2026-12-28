// Il "ponte" tra la pagina dei pazienti e l'agenda di ogni psicologo.
// Con Firebase passa di qui su internet; in prova usa localStorage (stesso browser).
// Di qui passano solo orari, richieste, orari occupati e folletti (senza nomi): mai appunti, mai nomi in agenda.
const Ponte = (() => {
  let id = null;
  let privato = false;
  let avvisa = () => {};
  let stop = [];
  let pubblicato = '';
  let dati = { profilo: null, occupati: [], attese: [], richieste: [] };

  const chiave = (nome) => `studio-${nome}-${id}`;
  const leggi = (nome, vuoto) => {
    try { return JSON.parse(localStorage.getItem(chiave(nome))) ?? vuoto; } catch { return vuoto; }
  };
  const scrivi = (nome, v) => localStorage.setItem(chiave(nome), JSON.stringify(v));

  // Le richieste arrivano da fuori: si accettano solo se hanno la forma giusta.
  const data = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  const ora = (v) => /^\d{2}:\d{2}$/.test(v);
  const valida = (r) => r && typeof r.id === 'string' && typeof r.name === 'string' && r.name.trim()
    && typeof r.phone === 'string' && data(r.date) && ora(r.time);

  function leggiProva() {
    dati.profilo = leggi('profilo', null);
    dati.occupati = leggi('occupati', []);
    dati.richieste = leggi('richieste', []).filter(valida);
    dati.attese = dati.richieste.map(({ date, time }) => ({ date, time }));
  }

  addEventListener('storage', (e) => {
    if (!id || Nuvola.attiva) return;
    const nome = ['profilo', 'occupati', 'richieste'].find((n) => e.key === chiave(n));
    if (nome) { leggiProva(); avvisa(nome); }
  });

  // Ascolta un documento o una raccolta; si risolve quando arriva il primo dato.
  const ascolta = (ref, nome, estrai) => new Promise((ok, ko) => {
    let primo = true;
    stop.push(ref.onSnapshot((snap) => {
      // L'eco di un proprio salvataggio non sostituisce il profilo che si sta modificando.
      if (nome === 'profilo' && !primo && snap.metadata.hasPendingWrites) return;
      dati[nome] = estrai(snap);
      if (primo) { primo = false; ok(); } else avvisa(nome);
    }, ko));
  });

  /* Chi è: stesso nome e stesso telefono, comunque siano scritti (ordine, accenti, spazi, +39). */
  const nomeChiave = (s) => s.replace(/\s*\([^)]*\)\s*$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(' ');
  const telChiave = (s) => s.replace(/[^\d+]/g, '').replace(/^(\+|00)39/, '').replace(/\D/g, '');
  const persona = (nome, tel) => {
    const n = nomeChiave(nome), t = telChiave(tel || '');
    return n.includes(' ') && t.length >= 6 ? `${n}|${t}` : null;
  };
  // Online il folletto sta sotto un'impronta: né nome né telefono si leggono.
  const impronta = async (chi) => {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${id}|${chi}`));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  };
  let folletti = null;      // quelli già pubblicati: impronta -> avatar
  let attesaFolletti = 0;

  async function scriviFolletti(pazienti) {
    const studioOra = id;
    const nuovi = {};
    for (const p of pazienti) {
      const chi = p.avatar && persona(p.name, p.phone);
      if (chi) nuovi[await impronta(chi)] = p.avatar;
    }
    if (id !== studioOra) return;
    if (!Nuvola.attiva) { scrivi('folletti', nuovi); return; }
    const raccolta = Nuvola.studio(id).collection('folletti');
    if (!folletti) {
      const letti = Object.fromEntries((await raccolta.get()).docs.map((d) => [d.id, d.data().avatar]));
      if (id !== studioOra) return;
      folletti = letti;
    }
    const cambi = [
      ...Object.keys(nuovi).filter((k) => folletti[k] !== nuovi[k]).map((k) => (b) => b.set(raccolta.doc(k), { avatar: nuovi[k] })),
      ...Object.keys(folletti).filter((k) => !(k in nuovi)).map((k) => (b) => b.delete(raccolta.doc(k)))
    ];
    // Firestore accetta al massimo 500 scritture per volta.
    for (let i = 0; i < cambi.length; i += 400) {
      const batch = Nuvola.db().batch();
      for (const f of cambi.slice(i, i + 400)) f(batch);
      await batch.commit();
    }
    if (id === studioOra) folletti = nuovi;
  }

  function chiudi() {
    clearTimeout(attesaFolletti);
    folletti = null;
    for (const s of stop) s();
    stop = [];
    id = null;
    pubblicato = '';
    dati = { profilo: null, occupati: [], attese: [], richieste: [] };
  }

  return {
    async apri(studio, opzioni = {}) {
      chiudi();
      id = studio;
      privato = Boolean(opzioni.privato);
      avvisa = opzioni.onCambio || (() => {});
      if (!Nuvola.attiva) { leggiProva(); return dati.profilo; }
      await Nuvola.avvia(privato);
      const doc = Nuvola.studio(id);
      const lista = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      await Promise.all([
        ascolta(doc, 'profilo', (s) => (s.exists ? s.data() : null)),
        ascolta(doc.collection('pubblico').doc('occupati'), 'occupati', (s) => (s.exists ? s.data().lista : [])),
        privato
          ? ascolta(doc.collection('richieste'), 'richieste', (s) => lista(s).filter(valida))
          : ascolta(doc.collection('attese'), 'attese', (s) => lista(s).filter((x) => data(x.date) && ora(x.time)))
      ]);
      return dati.profilo;
    },
    chiudi,
    profilo: () => dati.profilo,
    occupati: () => dati.occupati,
    attese: () => dati.attese,
    richieste: () => [...dati.richieste],

    salvaProfilo(p) {
      dati.profilo = p;
      if (!Nuvola.attiva) { scrivi('profilo', p); return Promise.resolve(); }
      return Nuvola.studio(id).set(p);
    },

    pubblicaOccupati(appts) {
      if (!id) return Promise.resolve();
      const oggi = new Date().toLocaleDateString('sv');   // AAAA-MM-GG
      const lista = appts
        .filter((a) => a.date >= oggi && a.status !== 'disdetto')
        .map(({ date, time, dur }) => ({ date, time, dur }));
      // Si scrive solo se è cambiato: salvare un appunto non tocca gli orari.
      const json = JSON.stringify(lista);
      if (json === pubblicato) return Promise.resolve();
      pubblicato = json;
      dati.occupati = lista;
      if (!Nuvola.attiva) { scrivi('occupati', lista); return Promise.resolve(); }
      return Nuvola.studio(id).collection('pubblico').doc('occupati').set({ lista })
        .catch((e) => { pubblicato = ''; throw e; });
    },

    persona,
    nomeChiave,
    telChiave,

    // Si aspetta un attimo: mentre si scrive un telefono non si pubblicano numeri a metà.
    pubblicaFolletti(pazienti, seErrore) {
      clearTimeout(attesaFolletti);
      attesaFolletti = setTimeout(() => { if (id) scriviFolletti(pazienti).catch(seErrore); }, 1200);
    },

    // Il folletto di chi scrive il proprio nome e telefono; null se non c'è.
    async cercaFolletto(chi) {
      const k = await impronta(chi);
      if (!Nuvola.attiva) return leggi('folletti', {})[k] || null;
      const d = await Nuvola.studio(id).collection('folletti').doc(k).get();
      return d.exists ? d.data().avatar : null;
    },

    async invia(r) {
      const nuovo = crypto.randomUUID();
      if (!Nuvola.attiva) {
        scrivi('richieste', [...leggi('richieste', []), { ...r, id: nuovo }]);
        leggiProva();
        return;
      }
      // Due documenti: i contatti (li legge solo lo psicologo) e l'orario "in attesa" (senza nomi).
      const doc = Nuvola.studio(id);
      const batch = Nuvola.db().batch();
      batch.set(doc.collection('richieste').doc(nuovo), r);
      batch.set(doc.collection('attese').doc(nuovo), { date: r.date, time: r.time });
      await batch.commit();
    },

    rimuovi(richiesta) {
      dati.richieste = dati.richieste.filter((r) => r.id !== richiesta);
      if (!Nuvola.attiva) {
        scrivi('richieste', leggi('richieste', []).filter((r) => r.id !== richiesta));
        leggiProva();
        return Promise.resolve();
      }
      const doc = Nuvola.studio(id);
      const batch = Nuvola.db().batch();
      batch.delete(doc.collection('richieste').doc(richiesta));
      batch.delete(doc.collection('attese').doc(richiesta));
      return batch.commit();
    }
  };
})();
