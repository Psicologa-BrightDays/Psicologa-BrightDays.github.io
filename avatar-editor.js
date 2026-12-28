'use strict';
// La finestra per comporre l'avatar. AvatarEditor.apri(codice) restituisce il nuovo codice, o null se si annulla.

const AvatarEditor = (() => {
  const SCHEDE = [
    ['Viso', ['pelle', 'occhi', 'occhiali']],
    ['Capelli', ['capelli', 'tinta', 'barba']],
    ['Vestiti', ['abito', 'tintaAbito', 'sciarpa']],
    ['In testa', ['testa', 'tintaTesta']]
  ];
  const INIZIO = '10000100000';

  const el = (tag, attr = {}, ...figli) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr)) k === 'onclick' ? e.addEventListener('click', v) : e.setAttribute(k, v);
    e.append(...figli.filter(Boolean));
    return e;
  };

  function apri(codice) {
    return new Promise((fine) => {
      const a = Avatar.leggi(codice) || Avatar.leggi(INIZIO);
      let scheda = 0, folletto = a.barba > 0, esito = null;

      const anteprima = el('div', { class: 'av-anteprima' });
      const tipo = el('div', { class: 'switch', role: 'group', 'aria-label': 'Folletta o folletto' });
      const schede = el('div', { class: 'av-schede', role: 'group', 'aria-label': 'Cosa cambiare' });
      const scelte = el('div', { class: 'av-scelte' });

      const premuto = (testo, si, onclick) => el('button', { type: 'button', 'aria-pressed': String(si), 'data-key': testo, onclick }, testo);

      function gruppo(id) {
        const s = Avatar.SCELTE.find((x) => x.id === id);
        const titolo = id.startsWith('tinta') && id !== 'tinta' ? 'Colore' : s.titolo;
        const voci = (s.ordine || s.nomi.map((_, i) => i)).filter((i) => id !== 'testa' || !folletto || i < Avatar.VELO).map((i) => {
          const nome = s.nomi[i];
          const b = el('button', { type: 'button', class: s.colori ? 'av-colore' : 'av-voce', 'aria-pressed': String(a[id] === i), 'aria-label': `${titolo}: ${nome}`, title: nome, 'data-key': id + i, onclick: () => { a[id] = i; mostra(); } });
          if (s.colori) b.style.setProperty('--tinta', s.colori[i][0]);
          else b.append(Avatar.disegna(Avatar.scrivi({ ...a, [id]: i })), el('small', {}, nome));
          return b;
        });
        return el('fieldset', { class: s.colori ? 'av-colori' : 'av-voci' }, el('legend', {}, titolo), ...voci);
      }

      function mostra() {
        // Ridisegnare toglie il focus: lo si ricorda per chi usa la tastiera.
        const focus = document.activeElement?.dataset?.key;
        anteprima.replaceChildren(Avatar.disegna(Avatar.scrivi(a)));
        tipo.replaceChildren(
          premuto('Folletta', !folletto, () => { folletto = false; a.barba = 0; mostra(); }),
          premuto('Folletto', folletto, () => { folletto = true; if (a.testa >= Avatar.VELO) a.testa = 0; mostra(); }));
        schede.replaceChildren(...SCHEDE.map(([nome], i) => premuto(nome, i === scheda, () => { scheda = i; mostra(); scelte.scrollTop = 0; })));
        const visibili = SCHEDE[scheda][1].filter((id) => (id !== 'barba' || folletto)
          && (id !== 'tintaTesta' || a.testa) && (id !== 'tinta' || a.capelli !== 9 || a.barba)
          && (a.testa !== Avatar.VELO || !['capelli', 'tinta'].includes(id)) && (a.testa < Avatar.VELO || id !== 'sciarpa'));
        scelte.replaceChildren(...visibili.map(gruppo));
        if (scheda === 1 && a.testa === Avatar.VELO) scelte.append(el('p', {}, 'Con il velo i capelli non si vedono. Per far uscire un ciuffo scegli "velo morbido" in "In testa".'));
        if (focus) finestra.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
      }

      const finestra = el('dialog', { class: 'av-editor', 'aria-label': 'Crea il folletto' },
        el('div', { class: 'av-lato' },
          el('h2', {}, 'Crea il folletto'),
          anteprima, tipo,
          el('button', { type: 'button', class: 'link', onclick: () => { Object.assign(a, Avatar.caso(folletto)); mostra(); } }, 'Fammi una sorpresa')),
        el('div', { class: 'av-corpo' }, schede, scelte,
          el('div', { class: 'actions' },
            el('button', { type: 'button', class: 'btn', onclick: () => finestra.close() }, 'Annulla'),
            el('button', { type: 'button', class: 'btn primary', onclick: () => { esito = Avatar.scrivi(a); finestra.close(); } }, 'Salva'))));

      finestra.addEventListener('close', () => { finestra.remove(); fine(esito); });
      mostra();
      document.body.append(finestra);
      finestra.showModal();
    });
  }

  return { apri };
})();
