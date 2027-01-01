# Przegląd lejków

Osobna aplikacja obok Just Marketing: cały lejek klienta na jednym canvasie (film, strony, rola elementu, liczby, leady, konwersje) i test, czy wszystko działa.

- **Liczby z Meta**: token użytkownika systemowego (`ads_read`) wklejany w aplikacji, w oknie Połączenia. Zapisywany zaszyfrowany. Odświeżanie raz dziennie (`/api/cron`) i na żądanie.
- **Liczby z Google Ads**: skrypt z okna Połączenia, uruchamiany codziennie w Google Ads, wysyła podsumowanie na `/api/google-ads`.
- **Testy**: odpowiedź strony, formularz, piksel i tagi, linki do następnego etapu, dostępność filmu, stan kampanii. Resztę oznacza się ręcznie.

Zmienne: `ADMIN_PASSWORD`, `AUTH_SECRET` (zmiana wylogowuje, odłącza token Meta i zmienia klucz skryptu Google), `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN` (prywatny magazyn Vercel Blob). `META_GRAPH_URL` opcjonalnie, np. do zmiany wersji API.

Na Vercelu to osobny projekt z katalogiem głównym `przeglad`.

```
npm install
ADMIN_PASSWORD=test AUTH_SECRET=dev npm run dev
```
