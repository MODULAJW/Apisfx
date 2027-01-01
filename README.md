# VGA TECH API SFX + MIDI/MP3 Snapshot Migration

## Preserved endpoints
- `GET /api/sfx` — same `{ success, count, data }` response shape; after migration it reads the private Blob snapshot, before migration it falls back to `data/sfx.json`.
- `GET /api/audio?id=...` — original resolver/redirect preserved.
- `GET /api/resolve?url=...` — original resolver preserved.

## New endpoints
- `POST /api/sync` — one-time protected migration. Send `x-sync-secret: <SYNC_SECRET>`. It reads Firestore collections `midi_list` and `mp3_list`, and copies existing `data/sfx.json` to private Blob.
- `GET /api/midi` — MIDI JSON snapshot.
- `GET /api/mp3` — MP3 JSON snapshot.
- `GET /api/status` — migration status and counts.

## Environment Variables (Vercel)
- `FIREBASE_PROJECT_ID` = `server-vga-broo`
- `FIREBASE_CLIENT_EMAIL` = `client_email` from Firebase Admin service-account JSON
- `FIREBASE_PRIVATE_KEY` = `private_key` from that JSON (paste full value; preserve newlines or use escaped `\n`)
- `BLOB_READ_WRITE_TOKEN` = token for the connected PRIVATE Blob store
- `SYNC_SECRET` = create a long random secret, used only for the one-time POST to `/api/sync`

## Deployment
Deploy the contents of this folder to the EXISTING `apisfx` Vercel project. Do not delete/replace the existing project. Install dependencies from `package.json`. Keep existing CORS allowlist in `api/_cors.js` unchanged.

After deploy, call `POST https://apisfx.vercel.app/api/sync` once with header `x-sync-secret` set to your `SYNC_SECRET`. Do not put this secret in the HTML. If it succeeds, it creates versioned private JSON files and publishes `snapshots/current.json` last. If it has already completed, it will not read Firebase again. If any upload fails, the manifest is not published and migration can be retried.

## CORS note
The existing allowed origins remain `https://vgatech.web.id` and `http://127.0.0.1:8158`. CORS is a browser policy, not authentication. The sync endpoint uses a separate secret. The included `cors-terminal.html` displays the requested cyber-themed message on any failed/unreadable status request; browsers intentionally hide the actual 403 response when CORS headers are absent, so it cannot distinguish a CORS block from offline/network failure.

## Important
Vercel Functions are serverless; they do not provide a reliable persistent "run once at server boot" lifecycle. This package therefore uses an explicit, secret-protected one-time migration request after deployment. Once the snapshot manifest exists, API list requests use Blob snapshots and `/api/sync` refuses to read Firestore again. Existing SFX audio resolution endpoints remain independent.

## GitHub security note
The local `.env` file is intentionally not included in this ZIP. The Firebase Admin private key, Vercel Blob token, and sync secret must remain server-side and must not be hardcoded into source files or committed to GitHub. Add the five values listed above in the existing Vercel project's **Settings → Environment Variables**, then redeploy. The API code continues reading them with `process.env` at runtime; no `.env` file is needed in the GitHub repository.
