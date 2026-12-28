const CONFIG = {
  // Incolla qui i dati del progetto Firebase (vedi PUBBLICARE.md).
  // Finché è null il sito è in PROVA: niente Gmail, tutto resta in questo browser.
  firebase: {
    apiKey: 'AIzaSyBGdtPNQKnS9n0yrMoc_-IaIft2GjnJeyc',
    authDomain: 'psicologa-brightdays.firebaseapp.com',
    projectId: 'psicologa-brightdays',
    appId: '1:964245383233:web:f6290946e72818e49a3ec0'
  },

  // Vale solo in prova: true = l'agenda si apre senza password.
  // Con Firebase la password è sempre richiesta.
  senzaPassword: true,

  // Valori di partenza per chi entra la prima volta. Poi ognuno li cambia dalla sezione Orari.
  // 1 = lunedì ... 6 = sabato, 0 = domenica. Ogni giorno può avere più fasce.
  orari: {
    1: [{ da: '09:00', a: '13:00' }, { da: '15:00', a: '19:00' }],
    2: [{ da: '09:00', a: '13:00' }, { da: '15:00', a: '19:00' }],
    3: [{ da: '15:00', a: '19:00' }],
    4: [{ da: '09:00', a: '13:00' }, { da: '15:00', a: '19:00' }],
    5: [{ da: '09:00', a: '13:00' }]
  },
  durata: 50,            // minuti di un colloquio
  passo: 60,             // ogni quanti minuti comincia un orario prenotabile
  preavvisoOre: 24,      // non si prenota con meno anticipo di così
  settimaneVisibili: 4   // quanto avanti si può prenotare
};
