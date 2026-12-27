// Archivio cifrato: AES-GCM con chiave derivata dalla password (PBKDF2).
// La password non viene mai salvata. Ogni account ha il suo archivio.
// Con Firebase una copia del blocco CIFRATO va online, per ritrovarla su altri dispositivi.
const Store = (() => {
  const ITERATIONS = 310000;
  const PEZZO = 900000;            // un documento Firestore non può superare 1 MB
  let KEY = null;
  let account = null;
  let cryptoKey = null;
  let salt = null;
  let queue = Promise.resolve();
  let invii = Promise.resolve();
  let timer = 0;
  let stato = () => {};

  const toB64 = (buf) => {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  };
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function derive(password, saltBytes) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: saltBytes, iterations: ITERATIONS, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }

  // rev = ultima versione online vista; dirty = modifiche non ancora inviate.
  const meta = () => JSON.parse(localStorage.getItem(KEY + ':sync')) || { rev: 0, dirty: false };
  const setMeta = (m) => localStorage.setItem(KEY + ':sync', JSON.stringify(m));

  async function write(json, key, saltBytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json));
    localStorage.setItem(KEY, JSON.stringify({ v: 1, salt: toB64(saltBytes), iv: toB64(iv), data: toB64(data) }));
    sporca();
  }

  function sporca() {
    if (!Nuvola.attiva) return;
    setMeta({ ...meta(), dirty: true });
    clearTimeout(timer);
    timer = setTimeout(spingi, 2000);
  }

  const cartella = () => Nuvola.studio(account).collection('agenda');

  function spingi() {
    clearTimeout(timer);
    const mia = KEY, studio = account;
    invii = invii.then(async () => {
      if (KEY !== mia || account !== studio || !meta().dirty) return;
      const box = localStorage.getItem(mia);
      const da = meta().rev;
      const n = Math.ceil(box.length / PEZZO);
      await Nuvola.db().runTransaction(async (t) => {
        const ora = await t.get(cartella().doc('meta'));
        if ((ora.exists ? ora.data().rev : 0) !== da) throw new Error('conflitto');
        for (let i = 0; i < n; i++) t.set(cartella().doc(`p${i}`), { t: box.slice(i * PEZZO, (i + 1) * PEZZO) });
        t.set(cartella().doc('meta'), { rev: da + 1, n });
      });
      setMeta({ rev: da + 1, dirty: localStorage.getItem(mia) !== box });
      stato('Salvato anche online', false);
    }).catch((e) => stato(e.message === 'conflitto'
      ? 'Agenda cambiata su un altro dispositivo: premi Blocca e rientra'
      : 'Salvato qui, non ancora online', true));
    return invii;
  }

  addEventListener('online', () => { if (Nuvola.attiva && KEY) spingi(); });

  // Prima di aprire: prende la versione online se è più nuova, o invia la propria.
  async function allinea() {
    if (!Nuvola.attiva) return;
    await invii;
    const remoto = await Nuvola.db().runTransaction(async (t) => {
      const m = await t.get(cartella().doc('meta'));
      if (!m.exists) return null;
      const { rev, n } = m.data();
      if (rev === meta().rev && localStorage.getItem(KEY)) return { rev };
      let box = '';
      for (let i = 0; i < n; i++) box += (await t.get(cartella().doc(`p${i}`))).data().t;
      return { rev, box };
    });
    const qui = localStorage.getItem(KEY);
    if (!remoto) {
      if (qui) { setMeta({ rev: 0, dirty: true }); await spingi(); }
      return;
    }
    if (!remoto.box) { if (meta().dirty) await spingi(); return; }
    if (qui && meta().dirty && !confirm('L’agenda è stata modificata sia qui sia su un altro dispositivo.\n\nOK = tieni quella online.\nAnnulla = tieni quella di questo dispositivo.')) {
      setMeta({ rev: remoto.rev, dirty: true });
      await spingi();
      return;
    }
    localStorage.setItem(KEY, remoto.box);
    setMeta({ rev: remoto.rev, dirty: false });
  }

  return {
    usa(id) {
      account = id;
      KEY = `${Nuvola.attiva || !CONFIG.senzaPassword ? 'studio-agenda-v1' : 'studio-prova-v1'}:${id}`;
    },
    key: () => KEY,
    allinea,
    onStato(fn) { stato = fn; },
    flush: () => (Nuvola.attiva && KEY ? spingi() : Promise.resolve()),
    exists: () => localStorage.getItem(KEY) !== null,

    async create(password, db) {
      salt = crypto.getRandomValues(new Uint8Array(16));
      cryptoKey = await derive(password, salt);
      await write(JSON.stringify(db), cryptoKey, salt);
    },

    async open(password) {
      const box = JSON.parse(localStorage.getItem(KEY));
      const saltBytes = fromB64(box.salt);
      const key = await derive(password, saltBytes);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, key, fromB64(box.data));
      salt = saltBytes;
      cryptoKey = key;
      return JSON.parse(new TextDecoder().decode(plain));
    },

    // I salvataggi vanno in coda, così uno vecchio non sovrascrive uno nuovo.
    save(db) {
      if (!cryptoKey) return Promise.resolve();
      const json = JSON.stringify(db), key = cryptoKey, s = salt;
      const job = queue.then(() => write(json, key, s));
      queue = job.catch(() => {});
      return job;
    },

    async close() {
      await queue;
      // Se si è senza rete non si resta appesi: l'invio si ripete al prossimo accesso.
      if (Nuvola.attiva && KEY) await Promise.race([spingi(), new Promise((ok) => setTimeout(ok, 4000))]);
      cryptoKey = salt = null;
    },

    raw: () => localStorage.getItem(KEY),

    restore(text) {
      const box = JSON.parse(text);
      if (box.v !== 1 || !box.salt || !box.iv || !box.data) throw new Error('File non valido');
      localStorage.setItem(KEY, JSON.stringify(box));
      if (Nuvola.attiva) setMeta({ ...meta(), dirty: true });
    }
  };
})();
