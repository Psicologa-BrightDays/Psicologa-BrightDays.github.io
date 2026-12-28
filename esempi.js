'use strict';
// Pazienti inventati per provare il sito. Usato solo con senzaPassword: true.

function exampleData() {
  const names = ['Anna Esempio', 'Bruno Prova', 'Carla Demo', 'Davide Fittizio', 'Elisa Modello',
    'Fabio Campione', 'Giulia Test', 'Irene Bozza', 'Luca Facsimile', 'Marta Inventata'];
  const lines = ['Rientro al lavoro', 'Fatica a dormire', 'Discussione in famiglia', 'Una settimana più leggera', 'Paura di deludere'];
  const nexts = ['Provare il diario del sonno', 'Tornare sul colloquio con il capo', 'Annotare i momenti di calma', 'Riprendere il tema dei confini'];
  const today = new Date();
  let seed = 7;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const patients = [], appts = [];

  names.forEach((name, i) => {
    const p = { id: uid(), name, phone: `333 000 ${String(1000 + i)}`, info: '' };
    if (i % 3) p.avatar = Avatar.scrivi(Avatar.caso(i % 2));   // non tutti hanno creato il folletto
    if (i % 4 === 1) p.farmaci = [{ nome: 'Farmaco di prova', dose: '1 al mattino' }];
    patients.push(p);
    const time = `${pad(9 + (i % 9))}:00`;
    const tags = [TAGS[i % TAGS.length], TAGS[(i + 3) % TAGS.length]];
    const offset = (i % 5) - 2;
    for (let w = -22; w <= 3; w += i % 3 === 0 ? 1 : 2) {
      let date = iso(addDays(monday(today), w * 7 + offset + 2));
      if (w > -2 && i < 2) date = iso(addDays(today, w * 7));   // due colloqui cadono oggi
      const past = date < iso(today);
      const roll = rnd(12);
      const status = !past ? 'fissato' : roll === 0 ? 'disdetto' : roll === 1 ? 'assente' : 'fatto';
      const note = emptyNote();
      if (status === 'fatto') {
        note.theme = lines[rnd(lines.length)];
        note.next = nexts[rnd(nexts.length)];
        note.tags = rnd(3) ? tags : [tags[0]];
        note.mood = Math.max(1, Math.min(5, Math.round(2 + (w + 22) / 10) + rnd(3) - 1));
      }
      appts.push({ id: uid(), pid: p.id, date, time, dur: 50, mode: rnd(4) ? 'In studio' : 'Online', status, note });
    }
  });
  return { patients, appts };
}

function addExamples() {
  const extra = exampleData();
  db.patients.push(...extra.patients);
  db.appts.push(...extra.appts);
  save();
}
