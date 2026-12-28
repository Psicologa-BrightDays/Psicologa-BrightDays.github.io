# Mettere il sito online (una volta sola)

Serve un account Google. Il piano gratuito di Firebase (Spark) basta.

1. Vai su https://console.firebase.google.com e crea un progetto.
2. **Build → Authentication → Inizia → Google**: attiva e salva.
3. **Build → Firestore Database → Crea database**: scegli una sede europea (per esempio `eur3`) e la modalità di produzione.
4. **Impostazioni progetto → Le tue app → Web (`</>`)**: registra l'app. Copia i valori di `firebaseConfig`.
5. In `config.js` sostituisci `firebase: null` con quei valori:

   ```js
   firebase: {
     apiKey: '...',
     authDomain: 'NOME-PROGETTO.firebaseapp.com',
     projectId: 'NOME-PROGETTO',
     appId: '...'
   },
   ```

6. Nel terminale, dentro la cartella del sito:

   ```
   firebase login
   firebase deploy --project NOME-PROGETTO
   ```

Il sito sarà su `https://NOME-PROGETTO.web.app`. Ogni psicologo entra lì con Gmail e trova in **Orari** il link da mandare ai propri clienti.

## Prima di usarlo con clienti veri

- I nomi, i telefoni e le email di chi chiede un appuntamento vengono salvati su Firebase. Serve un'informativa privacy, e chi gestisce il progetto Firebase è responsabile di quei dati.
- Appunti e agenda viaggiano solo cifrati con la password di ogni psicologo. Se la password si perde, non si recuperano.
- Chiunque abbia un account Google può entrare nel sito e crearsi la propria agenda (non vede quelle degli altri).
- Per ritrovare il folletto da un altro dispositivo, online resta un'impronta di nome e telefono (illeggibile, senza elenco pubblico). Chi conosce sia il nome sia il telefono di una persona ed è esperto di informatica potrebbe usarla per capire se è in archivio: va considerato nell'informativa privacy.
- Il sito non manda messaggi: la conferma o il rifiuto al cliente li comunica lo psicologo.
