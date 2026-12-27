// Chi è entrato. Con Firebase: accesso Google. In prova: basta un nome.
const Account = (() => {
  const CHI = 'studio-prova-chi';
  let cambio = () => {};

  const slug = (nome) => nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'studio';

  return {
    // onCambio(utente) riceve { id, nome, email } oppure null.
    async avvia(onCambio) {
      cambio = onCambio;
      if (!Nuvola.attiva) {
        const nome = sessionStorage.getItem(CHI);
        cambio(nome ? { id: slug(nome), nome, email: '' } : null);
        return;
      }
      await Nuvola.avvia(true);
      firebase.auth().onAuthStateChanged((u) => cambio(u
        ? { id: u.uid, nome: u.displayName || u.email, email: u.email }
        : null));
    },
    async entra(nomeProva) {
      if (!Nuvola.attiva) {
        sessionStorage.setItem(CHI, nomeProva);
        cambio({ id: slug(nomeProva), nome: nomeProva, email: '' });
        return;
      }
      const google = new firebase.auth.GoogleAuthProvider();
      google.setCustomParameters({ prompt: 'select_account' });
      await firebase.auth().signInWithPopup(google);
    },
    async esci() {
      if (!Nuvola.attiva) { sessionStorage.removeItem(CHI); cambio(null); return; }
      await firebase.auth().signOut();
    }
  };
})();
