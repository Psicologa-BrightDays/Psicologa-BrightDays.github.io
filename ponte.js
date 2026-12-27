// Il "ponte" tra la pagina dei pazienti e l'agenda di ogni psicologo.
// Con Firebase passa di qui su internet; in prova usa localStorage (stesso browser).
// Di qui passano solo orari, richieste e orari occupati: mai appunti, mai nomi in agenda.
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

  function chiudi() {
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
