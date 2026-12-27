// Collegamento a Firebase. Se CONFIG.firebase è null non carica niente.
const Nuvola = (() => {
  const attiva = Boolean(CONFIG.firebase);
  const BASE = 'https://www.gstatic.com/firebasejs/13.5.1/';

  const carica = (file) => new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = BASE + file;
    s.onload = ok;
    s.onerror = () => { s.remove(); ko(new Error('Non riesco a collegarmi')); };
    document.head.append(s);
  });

  let pronta = null;
  return {
    attiva,
    // conAccesso: solo l'agenda ha bisogno del login, la pagina dei pazienti no.
    avvia(conAccesso) {
      pronta ??= (async () => {
        await carica('firebase-app-compat.js');
        await carica('firebase-firestore-compat.js');
        if (conAccesso) await carica('firebase-auth-compat.js');
        firebase.initializeApp(CONFIG.firebase);
        if (CONFIG.emulatori) {
          firebase.firestore().useEmulator('127.0.0.1', 8080);
          if (conAccesso) firebase.auth().useEmulator('http://127.0.0.1:9099');
        }
      })();
      return pronta;
    },
    db: () => firebase.firestore(),
    studio: (id) => firebase.firestore().collection('psicologi').doc(id)
  };
})();
