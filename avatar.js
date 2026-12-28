'use strict';
// L'avatar folletto dei pazienti: un disegno a pezzi, sempre con orecchie grandi e capelli a cilindro.
// Si salva come codice di 11 caratteri, uno per scelta, nell'ordine di SCELTE.
// Nuove voci: aggiungerle solo in fondo agli elenchi, altrimenti gli avatar già fatti cambiano.

const Avatar = (() => {
  // [colore, tono più scuro]
  const PELLE = [['#ffe3cf', '#f2a58c'], ['#ffcb9c', '#f0785c'], ['#efb184', '#d9704a'], ['#d9925f', '#b45a36'],
    ['#b97244', '#8c4526'], ['#8f5433', '#643219'], ['#6d3f2a', '#472214'], ['#4e2d22', '#2f1710']];
  const OCCHI = ['#4a2434', '#1c1c24', '#8a4b22', '#2f66cc', '#1f8f87', '#5c8a1f', '#6a46b0', '#7d8a94'];
  // [colore, ombra, riflesso]
  const CAPELLI = [['#5a2e44', '#38204a', '#3866c8'], ['#26232f', '#101018', '#5146a8'], ['#7b452b', '#52291b', '#ff8f1f'],
    ['#d9552b', '#a83218', '#ffae1b'], ['#f2bd4b', '#cf8a22', '#fff0b8'], ['#a7a3ad', '#7b7786', '#f3f0f5'],
    ['#f4efe6', '#cfc5b8', '#a5d4ee'], ['#f27fbb', '#c94f94', '#ffd3ea'], ['#4a9aea', '#3558b8', '#bfe3ff'], ['#33afa9', '#1d7f80', '#b9f0e4']];
  const COLORI = [['#ffae1b', '#ff8f1f'], ['#ff6550', '#e8401c'], ['#f27fbb', '#d4549a'], ['#3866c8', '#5146a8'],
    ['#4a9aea', '#3866c8'], ['#33afa9', '#1f8486'], ['#7ba534', '#577c1c'], ['#7a5cc4', '#5146a8'], ['#fff6e6', '#e6d3b8'], ['#3a3450', '#231f36']];

  const SCELTE = [
    { id: 'pelle', titolo: 'Pelle', colori: PELLE, nomi: ['molto chiara', 'chiara', 'dorata', 'ambrata', 'bruna', 'scura', 'molto scura', 'ebano'] },
    { id: 'occhi', titolo: 'Occhi', colori: OCCHI.map((c) => [c]), nomi: ['prugna', 'neri', 'castani', 'blu', 'verde acqua', 'verdi', 'viola', 'grigi'] },
    { id: 'capelli', titolo: 'Taglio', nomi: ['lunghi', 'caschetto', 'ricci', 'corti', 'ciuffo', 'codini', 'chignon', 'treccine', 'rasati', 'senza capelli', 'ricci lunghi', 'boccoli', 'ricci raccolti', 'ricci afro', 'ricci corti'],
      ordine: [0, 1, 10, 11, 2, 13, 12, 14, 3, 4, 5, 6, 7, 8, 9] },
    { id: 'tinta', titolo: 'Colore dei capelli', colori: CAPELLI, nomi: ['prugna', 'neri', 'castani', 'ramati', 'biondi', 'grigi', 'bianchi', 'rosa', 'blu', 'verde acqua'] },
    { id: 'testa', titolo: 'In testa', nomi: ['niente', 'berretto', 'cappello a punta', 'fascia', 'fiore', 'germoglio', 'velo', 'velo morbido'] },
    { id: 'tintaTesta', titolo: 'Colore', colori: COLORI, nomi: null },
    { id: 'abito', titolo: 'Vestito', nomi: ['felpa', 'maglione', 'righe', 'camicia', 'salopette', 'margherite', 'mantellina'] },
    { id: 'tintaAbito', titolo: 'Colore', colori: COLORI, nomi: null },
    { id: 'barba', titolo: 'Barba', nomi: ['niente', 'baffi', 'pizzetto', 'barba corta', 'barba lunga'] },
    { id: 'occhiali', titolo: 'Occhiali', nomi: ['niente', 'tondi', 'quadrati'] },
    { id: 'sciarpa', titolo: 'Sciarpa', nomi: ['niente', 'rosa', 'blu', 'verde'] }
  ];
  const NOMI_COLORI = ['giallo', 'corallo', 'rosa', 'blu', 'celeste', 'verde acqua', 'verde', 'viola', 'panna', 'notte'];
  for (const s of SCELTE) { s.nomi ??= NOMI_COLORI; s.n = s.nomi.length; }

  const VELO = 6;   // da qui in poi, in "testa", ci sono i veli

  const leggi = (codice) => {
    if (typeof codice !== 'string' || !/^[0-9a-f]{11}$/.test(codice)) return null;
    const v = [...codice].map((c) => parseInt(c, 16));
    return v.every((x, i) => x < SCELTE[i].n) ? Object.fromEntries(SCELTE.map((s, i) => [s.id, v[i]])) : null;
  };
  const scrivi = (a) => SCELTE.map((s) => a[s.id].toString(16)).join('');
  const caso = (barba) => {
    const a = Object.fromEntries(SCELTE.map((s) => [s.id, Math.floor(Math.random() * s.n)]));
    if (!barba) a.barba = 0;
    else if (a.testa >= VELO) a.testa = 0;
    if (Math.random() < .6) a.occhiali = 0;
    if (Math.random() < .6) a.sciarpa = 0;
    return a;
  };

  // Un folletto a sorpresa, sempre uguale per la stessa persona. Chi non ne ha ancora uno riceve questo:
  // così il folletto compare a tutti e non rivela chi è già paziente.
  const proposta = (chiave) => {
    let n = 2166136261;
    const numero = (max) => { n = Math.imul(n ^ (n >>> 15), 2246822519) + 1831565813 | 0; return (n >>> 8) % max; };
    for (const c of chiave) n = Math.imul(n ^ c.codePointAt(0), 16777619);
    const a = Object.fromEntries(SCELTE.map((s) => [s.id, numero(s.n)]));
    if (a.testa >= VELO && numero(4)) a.testa = 0;
    if (a.testa >= VELO || numero(5)) a.barba = 0;
    if (numero(3)) a.occhiali = 0;
    if (numero(3)) a.sciarpa = 0;
    return scrivi(a);
  };

  /* ---------- disegno ---------- */

  const linea = (d, colore, w, extra = '') => `<path d="${d}" fill="none" stroke="${colore}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const forma = (d, colore, extra = '') => `<path d="${d}" fill="${colore}" ${extra}/>`;
  const tondo = (x, y, r, colore, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${colore}"/>`;
  // Specchia un pezzo sull'altro lato del viso.
  const due = (s) => `${s}<g transform="matrix(-1 0 0 1 240 0)">${s}</g>`;

  // Una ciocca: un cilindro ciotto, con l'ombra un po' fuori registro e un riflesso.
  const ciocca = ([c, ombra, luce]) => (d, w = 22, riflesso = true) => linea(d, ombra, w, 'transform="translate(2.5 2)"') + linea(d, c, w)
    + (riflesso ? linea(d, luce, 3.2, 'pathLength="100" stroke-dasharray="34 200" stroke-dashoffset="-26" transform="translate(-3.5 -1)"') : '');

  // Una ciocca riccia: scende a onde e finisce a goccia. verso = da che parte va la prima onda.
  const onda = (x, y, n, verso = 1, dx = 0, passo = 21) => `M${x} ${y}` + Array.from({ length: n }, (_, i) => `q${(i % 2 ? -13 : 13) * verso + dx / 2} ${passo / 2} ${dx} ${passo}`).join('');
  // Il ricciolino a spirale disegnato sopra le ciocche.
  const spirale = (x, y, colore) => linea(`M${x - 6} ${y + 5}q8 1 9 -5q0 -6 -5 -5q-5 2 -1 6q4 3 9 0`, colore, 2.8);

  // Ogni taglio ha tre strati: dietro la testa, davanti al viso, in cima (nascosto dai cappelli).
  function capelli(n, tinta) {
    const t = ciocca(tinta), [c, , luce] = tinta;
    const calotta = forma('M54 106C48 58 78 42 120 42C162 42 192 58 186 106C184 86 168 74 120 72C72 74 56 86 54 106Z', c);
    const frangia = calotta + t('M108 60Q82 64 66 88', 23) + t('M112 60Q150 62 174 86', 25);
    return [
      () => ({ dietro: due(t('M52 100Q46 150 26 186', 25) + t('M62 110Q60 170 50 206', 25)), davanti: frangia + due(t('M60 88Q54 122 63 160', 19)) }),
      () => ({ dietro: due(t('M58 96Q46 130 44 158', 27) + t('M70 120Q66 150 66 168', 25)), davanti: calotta + due(t('M58 88Q52 116 59 146', 20)) + t('M72 74V84', 23, false) + t('M96 66V80', 24) + t('M121 64V79', 24) + t('M146 66V80', 24) + t('M169 74V84', 23, false) }),
      () => ({ dietro: due(t('M60 70Q38 78 40 96', 28) + t('M56 100Q36 116 44 138', 27) + t('M60 140Q50 158 62 170', 25)), davanti: calotta + due(t('M58 84Q48 96 58 108', 19) + t('M84 66Q68 66 70 82', 20)) + t('M124 62Q104 60 104 76', 21) + t('M150 62Q130 60 132 77', 20), cima: due(t('M74 54Q56 48 54 66', 27) + t('M100 42Q78 32 76 50', 28)) + t('M134 40Q112 24 106 44', 29) }),
      () => ({ dietro: due(t('M60 84V104', 18, false)), davanti: calotta + due(t('M59 84V102', 14, false)) + t('M92 58Q74 62 67 80', 20) + t('M124 54Q102 58 95 76', 21) + t('M152 58Q132 58 124 76', 21) + t('M172 72Q160 66 152 78', 19), cima: t('M150 46Q118 34 88 50', 24) }),
      () => ({ dietro: due(t('M60 84V104', 18, false)), davanti: calotta + due(t('M59 84V104', 14, false)) + t('M168 68Q130 58 80 72', 20), cima: t('M160 56Q168 40 184 38', 23) + t('M136 50Q144 26 166 22', 25) + t('M110 50Q112 20 138 12', 26) + t('M84 58Q78 34 98 22', 25) }),
      () => ({ dietro: due(t('M34 138Q28 160 32 176', 25) + t('M36 192V202', 21)), davanti: frangia + due(t('M60 86V100', 14, false)), cima: due(t('M58 60Q30 26 18 62', 25) + t('M17 72V84', 22) + tondo(56, 60, 8, '#ff6550')) }),
      () => ({ dietro: '', davanti: calotta + due(t('M60 86V106', 14, false)) + t('M100 58Q78 62 66 84', 21) + t('M124 56Q116 62 112 76', 21) + t('M138 58Q162 62 174 84', 21), cima: t('M96 30Q120 46 146 30', 24) + t('M98 20Q120 2 142 18', 24) + t('M112 24H130', 19, false) }),
      () => ({ dietro: due(t('M46 96Q34 130 30 180', 15) + t('M58 100Q48 150 46 200', 15) + t('M70 110Q64 160 64 206', 15)), davanti: calotta + due(t('M58 84Q50 120 54 162', 14)) + due(t('M110 58Q86 60 70 82', 14) + t('M108 48Q76 48 60 78', 14)), cima: due(t('M112 40Q82 38 62 60', 14)) }),
      () => ({ dietro: '', davanti: forma('M57 98C54 62 82 50 120 50C158 50 186 62 183 98C178 80 160 70 120 70C80 70 62 80 57 98Z', c, 'opacity=".78"') }),
      () => ({ dietro: '', davanti: linea('M92 68Q102 62 114 62', '#fff', 5, 'opacity=".5"') }),
      () => ({ dietro: due(t(onda(60, 104, 5, -1, -2), 24) + t(onda(44, 128, 4, 1, -3), 23) + t(onda(28, 134, 3, -1, -2), 20)) + due(spirale(24, 168, luce)),
        davanti: calotta + t('M94 56Q66 64 60 92' + 'q-9 11 0 22q8 11 0 24', 21) + t('M98 58Q84 66 76 86', 21) + t('M100 58Q150 58 168 82', 25) + t('M160 72Q184 84 181 104q-8 11 0 22q8 11 1 24', 20) + spirale(150, 62, luce),
        cima: t('M78 54Q92 42 108 46', 22) + t('M116 44Q142 36 162 54', 24) }),
      () => ({ dietro: due(t(onda(62, 100, 3, -1, -3), 26) + t(onda(42, 126, 2, 1, -2), 26) + t('M72 130Q60 152 76 172', 24)) + due(spirale(38, 156, luce)),
        davanti: calotta + due(t('M110 57Q78 62 66 82q-14 10 -5 24q10 9 0 22', 21)) + t('M116 58Q100 64 96 80', 20) + due(spirale(78, 66, luce)),
        cima: due(t('M106 44Q82 40 66 58', 25)) }),
      () => ({ dietro: due(t(onda(60, 104, 3, -1, -4), 14, false)), davanti: calotta + due(t('M108 58Q74 62 62 86q-9 9 -1 20q7 9 0 18', 17)) + t('M122 58Q104 62 100 78', 18) + t('M140 58Q128 62 127 76', 17),
        cima: due(t('M94 42Q76 36 87 22', 24)) + tondo(120, 34, 24, c, 16) + t('M102 20Q114 8 132 16', 24) + t('M106 38Q122 26 136 38', 23) + spirale(120, 21, luce) + due(spirale(89, 33, luce)) }),
      () => ({ dietro: due(tondo(66, 78, 44, c) + t('M34 58Q20 70 28 86', 26) + t('M52 34Q34 36 34 54', 27) + t('M24 94Q12 108 24 122', 25) + t('M26 132Q24 148 42 152', 26) + t('M54 146Q56 160 68 160', 22)), davanti: calotta + due(t('M60 82Q50 94 59 106', 18) + t('M88 62Q70 62 68 78', 20) + t('M112 60Q94 60 94 74', 20)) + t('M112 62Q122 74 132 62', 18),
        cima: tondo(120, 44, 52, c, 34) + due(t('M82 22Q62 22 60 40', 27) + t('M112 18Q90 13 86 30', 27)) + t('M108 17Q124 8 136 19', 25) + due(spirale(56, 54, luce) + spirale(88, 40, luce)) + spirale(122, 28, luce) }),
      () => ({ dietro: due(t('M60 84V100', 17, false)), davanti: forma('M57 104C54 62 82 50 120 50C158 50 186 62 183 104C180 84 160 72 120 72C80 72 60 84 57 104Z', c) + t('M92 56Q72 58 74 76', 20) + t('M114 54Q94 58 98 76', 21) + t('M138 54Q118 58 122 75', 20) + t('M162 58Q144 60 147 76', 20) + t('M176 70Q166 72 168 84', 15, false),
        cima: t('M78 52Q70 34 88 34', 24) + t('M100 46Q94 24 114 26', 25) + t('M126 44Q122 22 142 28', 25) + t('M150 50Q152 32 166 44', 24) + spirale(112, 36, luce) + spirale(144, 40, luce) })
    ][n]();
  }

  // Le ciocche dietro al collo, in ombra: fin dove scendono dipende dal taglio (chi li ha corti o raccolti non le ha).
  const NUCA = { 0: 200, 1: 168, 2: 172, 7: 200, 10: 200, 11: 176, 13: 166 };
  const nuca = (n, [c, ombra]) => NUCA[n] ? forma(`M58 100H182V${NUCA[n] - 6}H58Z`, ombra)
    + [70, 90, 110, 130, 150, 170].map((x, i) => linea(`M${x} 120V${NUCA[n] - (i % 2 ? 0 : 5)}`, ombra, 22) + (i ? linea(`M${x - 10} 150V${NUCA[n] - 4}`, c, 3) : '')).join('') : '';

  function barba(n, tinta) {
    const t = ciocca(tinta), c = tinta[0];
    const baffi = due(t('M116 136Q104 134 95 141', 10, false));
    const base = forma('M58 122C62 152 84 170 120 170C156 170 178 152 182 122C176 134 164 138 152 134C140 128 132 131 120 131C108 131 100 128 88 134C76 138 64 134 58 122Z', c);
    return [
      '', baffi,
      t('M120 162V172', 20, false),
      base + due(t('M68 142Q74 156 84 160', 15, false) + t('M94 160Q100 166 106 166', 16, false)) + t('M119 162H122', 17, false),
      base + due(t('M70 142Q70 160 78 170', 18) + t('M90 156V186', 20) + t('M108 160V198', 20, false)) + t('M120 162V204', 21)
    ][n];
  }

  function abito(n, [c, d], pelle, scura) {
    const corpo = forma('M46 246C46 200 74 182 120 182C166 182 194 200 194 246Z', c);
    const maniche = due(linea('M74 246Q74 226 82 214', d, 4));
    const lacci = due(linea('M108 200V218', '#fff6e6', 4));
    const petali = (x, y, r) => [0, 60, 120, 180, 240, 300].map((g) => `<ellipse cx="${x}" cy="${y - r}" rx="${r * .56}" ry="${r * .72}" fill="#fff6e6" transform="rotate(${g} ${x} ${y})"/>`).join('') + tondo(x, y, r * .5, '#ff6550');
    const collo = (col) => due(forma('M120 184C106 176 88 178 84 188C78 200 92 208 100 201C104 212 118 210 120 198Z', col));
    return [
      () => corpo + maniche + forma('M78 198C78 176 98 170 120 170C142 170 162 176 162 198C150 208 138 206 120 206C102 206 90 208 78 198Z', d) + tondo(120, 187, 29, c, 11) + `<path d="M102 150H138V186Q138 195 120 195Q102 195 102 186Z" fill="${scura}"/>` + lacci,
      () => corpo + maniche + `<rect x="92" y="164" width="56" height="30" rx="13" fill="${c}"/>` + linea('M98 190Q120 198 142 190', d, 4) + [104, 114, 125, 136].map((x) => linea(`M${x} 170V182`, d, 3)).join(''),
      () => corpo + linea('M62 212Q120 224 178 212', d, 9) + linea('M52 232Q120 246 188 232', d, 9) + forma('M92 184Q120 206 148 184Q136 178 120 178Q104 178 92 184Z', pelle),
      () => corpo + maniche + forma('M102 178H138V186L120 210L102 186Z', pelle) + due(forma('M120 208L96 180Q86 186 88 194L104 214Z', d)) + linea('M120 214V246', d, 3) + tondo(126, 226, 3, '#fff6e6') + tondo(126, 240, 3, '#fff6e6'),
      () => forma('M46 246C46 200 74 182 120 182C166 182 194 200 194 246Z', '#fff6e6') + [206, 222, 238].map((y) => linea(`M${y > 230 ? 50 : 58} ${y}H${y > 230 ? 190 : 182}`, '#f4b9a8', 4)).join('') + forma('M92 184Q120 204 148 184Q136 178 120 178Q104 178 92 184Z', pelle) + forma('M80 214H160V246H80Z', c) + due(linea('M88 220Q84 200 78 190', c, 12) + tondo(88, 220, 4.5, '#ffae1b')) + linea('M100 232H140', d, 4),
      () => corpo + petali(72, 222, 9) + petali(120, 230, 9) + petali(168, 222, 9) + collo('#fff6e6'),
      () => corpo + forma('M46 246C46 200 74 180 120 180C166 180 194 200 194 246Q180 232 168 246Q156 230 144 246Q132 230 120 246Q108 230 96 246Q84 230 72 246Q60 232 46 246Z', d) + collo(c) + tondo(120, 200, 6, '#ffae1b')
    ][n]();
  }

  // Il velo avvolge testa e collo; le orecchie grandi si indovinano sotto la stoffa.
  function velo([c, d]) {
    return due(tondo(42, 114, 25, c, 27))
      // la stoffa scende dalle orecchie alle spalle e copre il petto
      + forma('M46 112C42 58 76 36 120 36C164 36 198 58 194 112C194 138 200 158 208 180C218 208 204 222 178 226C158 240 138 246 120 246C96 246 78 236 62 226C36 222 22 208 32 180C40 158 46 138 46 112Z', c)
      // il lembo che si incrocia davanti
      + forma('M178 142C182 168 160 190 122 204C92 215 62 218 46 210C52 224 82 236 112 232C160 226 200 204 206 178C196 170 186 158 178 142Z', d, 'opacity=".55"')
      + due(linea('M31 108Q39 96 50 104', d, 3.6)) + linea('M62 150Q66 178 100 194', d, 3.6) + linea('M50 170Q56 192 82 204', d, 3.6) + linea('M186 172Q168 200 128 214', d, 3.6);
  }
  // Il bordo della stoffa intorno al viso: stretto, oppure più indietro per lasciar vedere i capelli.
  const orlo = ([c, d], morbido) => {
    const giro = morbido ? 'M120 52C74 52 50 78 52 112C54 146 90 168 120 170C150 168 186 146 188 112C190 78 166 52 120 52Z' : 'M120 60C82 60 58 80 58 110C58 142 90 164 120 168C150 164 182 142 182 110C182 80 158 60 120 60Z';
    return linea(giro, c, 13) + linea(giro, d, 3, 'transform="translate(120 112) scale(.915) translate(-120 -112)"');
  };
  // Con il velo morbido si vede solo l'attaccatura dei capelli: riccia o liscia come il taglio scelto.
  const ciuffo = (n, tinta) => {
    if (n === 8 || n === 9) return '';
    const t = ciocca(tinta), riccio = n === 2 || n > 9;
    return forma('M58 100C56 66 84 52 120 52C156 52 184 66 182 100C178 84 160 74 120 72C80 74 62 84 58 100Z', tinta[0])
      + (riccio ? t('M106 62Q82 64 74 78q-10 8 -5 18', 17) + t('M112 62Q98 66 95 78', 16) + t('M112 62Q146 60 164 76q12 8 7 20', 18) + spirale(146, 67, tinta[2])
        : t('M104 62Q80 66 67 92', 17) + t('M108 62Q152 62 172 92', 18));
  };

  function testa(n, [c, d]) {
    const fiore = [0, 45, 90, 135, 180, 225, 270, 315].map((g) => `<ellipse cx="172" cy="46" rx="8.5" ry="13" fill="${c}" transform="rotate(${g} 172 62)"/>`).join('')
      + [22, 82, 142, 202, 262, 322].map((g) => `<ellipse cx="172" cy="53" rx="6" ry="8" fill="${d}" transform="rotate(${g} 172 62)"/>`).join('') + tondo(172, 62, 7.5, '#ffae1b');
    return [
      '',
      forma('M50 80C48 28 82 10 120 10C158 10 192 28 190 80Q120 44 50 80Z', c) + linea('M58 78Q120 48 182 78', c, 24)
        + linea('M52 65Q120 32 188 65', d, 3.5) + linea('M120 12V38M94 15Q84 26 80 43M146 15Q156 26 160 43', d, 3.5)
        + linea('M120 54V66M96 57L93 70M144 57L147 70M74 65L69 78M166 65L171 78', d, 3.5),
      forma('M52 82C60 40 96 20 150 2C166 -2 172 10 160 18C150 26 178 44 188 82Q120 46 52 82Z', c) + forma('M150 2C166 -2 172 10 160 18C150 26 178 44 188 82Q172 72 158 68C160 40 136 20 150 2Z', d) + linea('M60 78Q120 50 180 78', d, 18) + tondo(162, 9, 8, '#ffae1b'),
      linea('M58 84Q120 48 182 84', c, 14) + [[76, 74], [98, 67], [120, 65], [142, 67], [164, 74]].map(([x, y]) => tondo(x, y, 3.2, d)).join(''),
      fiore,
      linea('M120 50Q116 34 122 20', '#5e8a1e', 6) + forma('M121 26C104 28 92 18 90 4C108 2 122 10 121 26Z', c) + forma('M122 24C122 8 134 -2 152 0C154 16 140 28 122 24Z', d)
    ][n] || '';
  }

  function occhiali(n) {
    const lente = n === 1 ? '<circle cx="81" cy="113" r="16"' : '<rect x="65" y="100" width="33" height="26" rx="7"';
    return n ? due(`${lente} fill="#fff" fill-opacity=".2" stroke="#3a2440" stroke-width="4"/>`) + linea('M98 110Q120 102 142 110', '#3a2440', 4) : '';
  }

  function sciarpa(n) {
    if (!n) return '';
    const [c, d] = [0, ['#f27fbb', '#ff6550'], ['#4a9aea', '#5146a8'], ['#33afa9', '#ffae1b']][n];
    return linea('M140 188V222', c, 24) + linea('M82 180Q120 200 158 180', c, 26)
      + linea('M84 178L90 180M102 188L109 189M124 184L131 183M146 188L152 185M134 206H141M140 220H147', d, 4);
  }

  function svg(a) {
    const [pelle, scura] = PELLE[a.pelle], tinta = CAPELLI[a.tinta];
    const chioma = capelli(a.capelli, tinta), coperto = a.testa === 1 || a.testa === 2;
    const stoffa = COLORI[a.tintaTesta], velato = a.testa >= VELO;
    const sopracciglia = a.capelli === 9 ? '#5a2e44' : tinta[1];
    const guance = a.pelle > 4 ? '#e0607e' : '#f27fbb';
    return [
      velato ? '' : nuca(a.capelli, tinta) + chioma.dietro, coperto || velato ? '' : chioma.cima || '',
      velato ? '' : due(tondo(35, 116, 26, pelle) + linea('M24 110Q36 98 47 108M34 124Q31 114 45 114', scura, 3.6)),
      `<rect x="102" y="150" width="36" height="40" rx="10" fill="${scura}"/>`,
      abito(a.abito, COLORI[a.tintaAbito], pelle, scura),
      velato ? velo(stoffa) : sciarpa(a.sciarpa),
      forma('M56 108C56 70 84 54 120 54C156 54 184 70 184 108C184 146 158 164 120 164C82 164 56 146 56 108Z', pelle),
      due(tondo(74, 130, 11, guance, 8.5)),
      barba(a.barba, tinta),
      due(linea('M73 95Q80 91 87 93', sopracciglia, 6)),
      linea('M109 122Q120 131 131 122', a.pelle > 4 && a.barba < 3 ? '#ffb29c' : '#4a2434', 3.4),
      occhiali(a.occhiali),
      // Sulle pelli scure un bordo chiaro fa vedere bene il puntino.
      due((a.pelle > 4 ? tondo(82, 113, 7, '#fff6e6', 7.8) : '') + tondo(82, 113, 4.8, OCCHI[a.occhi], 5.6)),
      velato ? (a.testa > VELO ? ciuffo(a.capelli, tinta) : '') : chioma.davanti,
      velato ? orlo(stoffa, a.testa > VELO) : '',
      testa(a.testa, COLORI[a.tintaTesta])
    ].join('');
  }

  // Il disegno pronto da mettere in pagina; null se il codice non è valido.
  function disegna(codice, cls = '') {
    const a = leggi(codice);
    if (!a) return null;
    const box = document.createElement('span');
    box.className = `avatar ${cls}`;
    box.setAttribute('aria-hidden', 'true');
    // Il contenuto dipende solo da numeri controllati: niente testo scritto da altri.
    box.innerHTML = `<svg viewBox="0 -4 240 250">${svg(a)}</svg>`;
    return box;
  }

  return { SCELTE, VELO, leggi, scrivi, caso, proposta, disegna, svg, valido: (c) => leggi(c) !== null };
})();
