// Calcolo degli orari, usato sia dall'agenda sia dalla pagina dei pazienti.
const Orari = (() => {
  const pad = (n) => String(n).padStart(2, '0');
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const toTime = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const giorno = (iso) => new Date(iso + 'T12:00').getDay();

  const predefinito = (nome) => structuredClone({
    nome, orari: CONFIG.orari, eccezioni: {}, durata: CONFIG.durata, passo: CONFIG.passo,
    preavvisoOre: CONFIG.preavvisoOre, settimaneVisibili: CONFIG.settimaneVisibili
  });

  // Orari della settimana tipo.
  function standard(p, iso) {
    const out = new Set();
    for (const { da, a } of p.orari[giorno(iso)] || []) {
      for (let m = toMin(da); m + p.durata <= toMin(a); m += p.passo) out.add(toTime(m));
    }
    return [...out].sort();
  }

  // Se quel giorno ha orari propri, valgono quelli (anche nessuno).
  const delGiorno = (p, iso) => p.eccezioni[iso] ?? standard(p, iso);

  const tocca = (lista, iso, m, durata) => lista.some((x) =>
    x.date === iso && toMin(x.time) < m + durata && m < toMin(x.time) + (x.dur || durata));

  // stato: 'libero', 'richiesto' (qualcuno aspetta conferma) o 'occupato' (confermato).
  function prenotabili(p, iso, occupati, attese) {
    const primo = Date.now() + p.preavvisoOre * 3600000;
    return delGiorno(p, iso)
      .filter((t) => new Date(`${iso}T${t}`).getTime() >= primo)
      .map((time) => ({
        time,
        stato: tocca(occupati, iso, toMin(time), p.durata) ? 'occupato'
          : tocca(attese, iso, toMin(time), p.durata) ? 'richiesto' : 'libero'
      }));
  }

  return { toMin, toTime, predefinito, standard, delGiorno, prenotabili, tocca };
})();
