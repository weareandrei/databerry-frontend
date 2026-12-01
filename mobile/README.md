# Databerry iOS app (Expo)

Lives inside the web repo and imports the web app's logic directly —
`lib/api`, `lib/queries`, `hooks`, `store`, `types`. Nothing is copied.

- `metro.config.js` resolves `@/x` to `src/x` first, then the web app's `x`.
  A file under `src/` with the same path as a web file replaces it on
  mobile (`src/lib/supabase/client.ts`, `src/lib/api/config.ts`,
  `src/lib/posthog.ts`).
- Shared files' package imports resolve from this folder's `node_modules`,
  so there is one React. `sonner` maps to `sonner-native`.

## Run

```bash
cp .env.local.example .env.local   # fill in
npm install
npx expo run:ios                   # first time / after adding native packages
npx expo start                     # afterwards
```

The backend must be reachable from the phone: `localhost` works in the
Simulator; a real device needs your Mac's LAN IP or the deployed API.
