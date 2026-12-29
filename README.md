# Kairos

App personale per Mac di Ignazio: timer del pomodoro e piano della giornata da Calendario e Promemoria. Prima si chiamava Focus.

- `Sources/Kairos.html`: interfaccia, timer e pianificazione. `VERSIONS` contiene lo storico delle novità.
- `Sources/*.swift`: finestra, barra dei menu, Calendario e Promemoria (compreso il calendario «Kairos»), aggiornamenti.
- `scripts/make-app.sh`: compila l'app. Lo esegue GitHub a ogni modifica su `main`.
- `Support/Outfit-OFL.txt`: licenza del carattere Outfit, incluso in `Kairos.html`.
- `supabase/feedback.sql`: dove arrivano i feedback inviati dall'app. Con la chiave pubblica si possono solo aggiungere, mai leggere.
- `installa.sh`: prima installazione.
- `tests/*.test.js`: prove di fasce, giorni e passi, ordine, orari, ripresa, impegni e schermate (`node tests/fasce.test.js`, serve Playwright).

**Nuova versione:** aumenta il numero in `Support/Info.plist` (anche `CFBundleVersion`) e aggiungi una riga in `VERSIONS`. GitHub la pubblica e in Kairos compare il pulsante **Aggiorna**.

Il codice dell'app resta `local.ignazio.focus`, così macOS la riconosce come la stessa app di prima.
