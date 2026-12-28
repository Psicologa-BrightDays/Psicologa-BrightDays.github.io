'use strict';
// I fiori del sito: immagini ritagliate nella cartella fiori/, più le stelline disegnate qui.
// Flora.draw(nome) restituisce un fiore; Flora.sboccia(messaggio) mostra la fioritura a tutto schermo.

const Flora = (() => {
  const NAMES = ['papavero', 'campanula', 'tulipano', 'fronda', 'ricciolo', 'quercia', 'eucalipto', 'margherita', 'soffioni', 'giglio'];
  // Stelline storte, ognuna con le punte diverse.
  const STARS = [
    ['#2f66cc', 'M99 28Q104 57 131 63Q105 67 100 95Q94 69 68 62Q95 58 99 28Z'],
    ['#2fb0aa', 'M61 70Q66 93 93 101Q67 106 63 131Q56 107 31 99Q57 94 61 70Z'],
    ['#ff5a40', 'M139 67Q143 94 169 99Q144 106 138 133Q132 106 108 101Q133 95 139 67Z'],
    ['#fbac1b', 'M101 107Q104 132 133 139Q106 143 99 170Q95 144 69 137Q96 132 101 107Z']
  ];

  function stars() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '28 25 144 148');
    for (const [fill, d] of STARS) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('fill', fill);
      path.setAttribute('d', d);
      svg.append(path);
    }
    return svg;
  }

  function draw(name, cls = '') {
    const box = document.createElement('span');
    box.className = `flora ${cls}`;
    box.setAttribute('aria-hidden', 'true');
    if (name === 'stelle') {
      box.append(stars());
      return box;
    }
    const img = new Image();
    img.src = `fiori/${name}.webp`;
    img.alt = '';
    img.draggable = false;
    box.append(img);
    return box;
  }

  // La folletta: appare ferma e si anima appena il disegno animato è pronto.
  // Le pose senza disegno animato si muovono con lo stile (style.css).
  const VIVE = ['affacciata'];
  function folletta(pose) {
    // Quella seduta è in tre pezzi, così dondolano solo le gambe.
    if (pose === 'seduta') {
      const box = draw('folletta-seduta-corpo', 'folletta seduta');
      for (const n of [1, 2]) {
        const gamba = draw(`folletta-seduta-gamba${n}`).firstChild;
        gamba.className = `gamba${n}`;
        box.append(gamba);
      }
      return box;
    }
    const box = draw(`folletta-${pose}`, `folletta ${pose}`);
    if (VIVE.includes(pose) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const viva = new Image();
      viva.onload = () => { box.firstChild.src = viva.src; };
      viva.src = `fiori/folletta-${pose}-viva.webp`;
    }
    return box;
  }

  // Un gruppo di piante in fila: ognuna ha il suo spazio, quindi non si coprono mai.
  function row(cls, ...names) {
    const box = document.createElement('div');
    box.className = `flora-row ${cls}`;
    box.setAttribute('aria-hidden', 'true');
    box.append(...names.map((n) => draw(n, 'grow')));
    return box;
  }

  // Fioritura: le piante crescono dal basso con un messaggio, poi se ne vanno.
  function sboccia(message) {
    document.querySelector('.bloom-show')?.remove();
    const box = document.createElement('div');
    box.className = 'bloom-show';
    box.setAttribute('role', 'status');
    const note = document.createElement('p');
    note.textContent = message;
    box.append(row('', 'campanula', 'papavero', 'ricciolo', 'margherita', 'tulipano'), note);
    // Dentro una finestra aperta, altrimenti la finestra coprirebbe i fiori.
    (document.querySelector('dialog[open]') || document.body).append(box);
    setTimeout(() => box.remove(), 2600);
  }

  // Le immagini si caricano subito, così la fioritura parte senza ritardi.
  addEventListener('load', () => { for (const n of NAMES) new Image().src = `fiori/${n}.webp`; });

  return { draw, folletta, row, sboccia };
})();
