# Just Marketing

Dokumentacja lejków marketingowych klientów na jednym canvasie (Next.js 16, React Flow).

## Zmienne środowiskowe (Vercel → Settings → Environment Variables)

| Zmienna | Po co |
|---|---|
| `ADMIN_PASSWORD` | Hasło agencji do logowania. |
| `AUTH_SECRET` | Losowy ciąg do podpisywania sesji. |
| `BLOB_READ_WRITE_TOKEN` | Ustawia się sam po podłączeniu magazynu Vercel Blob. Bez niego dane lądują lokalnie w `.data/`. |
| `CRON_SECRET` | Zabezpiecza codzienne sprawdzanie adresów (`/api/cron/check`, 6:00 UTC). |
| `ANTHROPIC_API_KEY` | Claude w Creatorze i w czacie podglądu strony. |
| `NOTIFY_WEBHOOK_URL` | Opcjonalnie: webhook Slacka na nowe zlecenia klientów i niedziałające adresy. |

## Uruchomienie lokalnie

```
npm install
ADMIN_PASSWORD=test npm run dev
```
