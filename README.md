# Gothic Gem — YouTube Livestream Overlay

Dark-fantasy overlay kit for OBS Browser Source: live stats bar and ornate
chat frame, plus an owner-only admin console. Runs on **Firebase App Hosting**
(Next.js), with Firestore for server-side state and Firebase Auth for admin.

Stack: Next.js (App Router) + TypeScript + Tailwind CSS + framer-motion +
firebase-admin (server) + Firebase client SDK (only on `/admin`).

The YouTube API key and OAuth tokens never reach the browser. Overlay routes
only talk to this project's own route handlers.

## Architecture

| Concern | Where |
| --- | --- |
| Overlay pages (transparent, for OBS) | `/overlay/stats`, `/overlay/chat`, `/overlay/all` |
| Stats API | `/api/stats` — videos.list + channels.list (API key), cached in Firestore `cache/stats` (~20 s) |
| Chat API | `/api/chat` — liveChat/messages with the owner's OAuth token; pagination token in `cache/chatState`; returns only new messages |
| Live detection | `cache/liveState` in Firestore (search.list is 100 units, refreshed at most every 30 s offline / 2.5 min live) |
| Admin console | `/admin` — Firebase Auth Google sign-in → httpOnly session cookie (firebase-admin) |
| YouTube OAuth | `/api/auth/google/start` → Google consent → `/api/auth/google/callback`; tokens stored **encrypted (AES-256-GCM)** in Firestore `private/googleToken` |
| Owner allow-list | `ADMIN_EMAIL` and/or `ADMIN_UID`; everyone else is denied and signed out |
| Overlay API key | `OVERLAY_SECRET`: `/api/stats`, `/api/chat`, `/api/mock` require `?key=...` (or `x-overlay-key` header) when set |
| Firestore rules | `firestore.rules` — deny ALL client access; only firebase-admin (server) touches data |
| Optional overlay config | Firestore `settings/overlay` `{ theme, scale, max, size }`, read server-side with a 60 s cache; URL params override |

Mock mode (`MOCK=true`) serves fake stats/chat and uses the Firebase emulators
(Auth + Firestore) — everything works offline. `npm run dev:mock` starts the
emulators plus `next dev`.

## Quick start (mock / offline)

```bash
npm install
cp .env.example .env.local      # fill in what you have; MOCK=true works alone
npm run dev:mock
```

Open `http://localhost:3000/admin` — with `NEXT_PUBLIC_USE_EMULATORS=true` and
the Auth emulator running, any emulator Google account is accepted until you
configure `ADMIN_EMAIL`/`ADMIN_UID`.

## Firebase setup (manual steps)

1. **Create the project**: <https://console.firebase.google.com> → Add project.
   `firebase use --add` locally (fills `.firebaserc`).
2. **Enable Google sign-in**: Build → Authentication → Get started → Sign-in
   method → Google → Enable. Add your App Hosting domain under
   *Authorized domains*.
3. **Create Firestore**: Build → Firestore Database → Create (production
   mode). Deploy the lock-everything rules: `firebase deploy --only firestore:rules`.
4. **Register a Web app** in Project settings → copy the `NEXT_PUBLIC_FIREBASE_*`
   values into `.env.local`.
5. **App Hosting backend**: console → App Hosting → Create backend (link your
   Git repo). Note the domain, e.g. `https://<backend>--<project>.firebaseapp.app`... (shown in the console).
6. **Secrets** (required by `apphosting.yaml`):
   ```bash
   firebase apphosting:secrets:set YOUTUBE_API_KEY
   firebase apphosting:secrets:set GOOGLE_CLIENT_SECRET
   firebase apphosting:secrets:set TOKEN_ENCRYPTION_KEY   # openssl rand -base64 32
   firebase apphosting:secrets:set OVERLAY_SECRET
   ```
   Non-secret vars (`GOOGLE_CLIENT_ID`, `GOOGLE_REDIRECT_URI`, `ADMIN_EMAIL`,
   `NEXT_PUBLIC_FIREBASE_*`, `YOUTUBE_CHANNEL_ID`) go in `apphosting.yaml`
   values or App Hosting console → Edit variables.
7. **YouTube API key**: Google Cloud Console → enable **YouTube Data API v3**
   → create API key (restrict it to that API).
8. **YouTube OAuth client** (for live chat): Google Cloud Console →
   Credentials → OAuth client ID → **Web application**. Authorized redirect
   URIs — add BOTH:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://<your-app-hosting-domain>/api/auth/google/callback`

   Set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI`
   accordingly (localhost for dev, the deployed domain in `apphosting.yaml`).
9. **Deploy**: push to the linked branch, or `firebase deploy` / App Hosting
   rollouts from the console.

### First-run: connect YouTube

1. Open `https://<your-domain>/admin` and sign in with the Google account
   listed in `ADMIN_EMAIL` (or matching `ADMIN_UID`).
2. Click **Connect YouTube**, complete the consent screen. Tokens land
   encrypted in Firestore; live chat now works.

## Overlay URLs

| Route | Content | Recommended OBS size |
| --- | --- | --- |
| `/overlay/stats` | Horizontal bar: LIKES, VIEWERS, SUBS | 1200x90 |
| `/overlay/chat` | Live chat in an ornate frame | 400x560 |
| `/overlay/all` | Both combined (stats top, chat bottom-left) | 1920x1080 |

Query params (all optional, override `settings/overlay`):

- `?scale=1` — uniform zoom of the whole overlay
- `?theme=amethyst` — palette: `amethyst`, `ruby`, `emerald`, `sapphire`
- `?max=12` — chat: max visible messages
- `?size=30` — stats: number font size in px
- `?key=...` — the `OVERLAY_SECRET` value, required when that secret is set

Example OBS URL:
`http://localhost:3000/overlay/all?theme=amethyst&max=12&key=...`

### Adding to OBS

1. Sources → `+` → **Browser**.
2. URL: one of the routes above, with the size from the table.
3. Leave **Shutdown source when not visible** unchecked.
4. Keep OBS's default custom CSS (`body { background-color: rgba(0,0,0,0); ... }`)
   — the pages are already transparent.

## Quota notes

- YouTube API default quota: 10,000 units/day.
- `videos.list` / `channels.list` / `liveChat/messages.list`: 1 unit each.
- Live auto-detect (`search.list`): 100 units, cached in Firestore 30 s
  (offline) / 2.5 min (live). Set `YOUTUBE_VIDEO_ID` to skip search entirely.
- Steady state with a known video ID: ~3 stats units/min + chat at the API's
  own polling interval — well within the free tier.
- Firestore activity is small: cache refreshes are locked to one instance and
  chat-state writes are throttled to 1 per 30 s.
- On quota/error, overlays keep showing last known values with an `offline` chip.

## Local development

```bash
npm run dev        # next dev only (needs real Firebase creds for admin/firestore)
npm run dev:mock   # Auth + Firestore emulators + next dev (offline testing)
npm test           # node --test tests/
```

For non-mock local dev, point `GOOGLE_APPLICATION_CREDENTIALS` at a service
account JSON with Firestore + Firebase Auth access.

Tokens are AES-256-GCM encrypted with `TOKEN_ENCRYPTION_KEY` before they touch
Firestore, are never logged, and never appear in any API response — `/api/auth/google/status`
only returns a boolean `connected`.

## Structure

```
src/
  app/
    overlay/{stats,chat,all}/page.tsx    # OBS routes (server components)
    admin/page.tsx                       # Firebase Auth Google sign-in console
    api/stats|chat|mock/route.ts         # overlay APIs (overlay-key gated)
    api/auth/google/{session,start,callback,status}/route.ts
  components/overlay/                    # StatsBar, StatItem, ChatFrame,
                                         # ChatMessage, AnimatedNumber, *Overlay
  hooks/                                 # useStats, useChat
  lib/                                   # env, types, youtube, youtube-auth,
                                         # token-store (AES-256-GCM), cache,
                                         # firebase-admin, firebase-client,
                                         # auth, overlay-key, overlay-settings,
                                         # chat-parser, mock, format-count
  styles/theme.css                       # all theme variables
public/assets/overlay/                   # drop your PNGs here
firestore.rules                          # deny all client access
apphosting.yaml                          # App Hosting config + secret refs
```

## Re-skinning

All colors/sizes live in `src/styles/theme.css` as CSS variables. Add a
`[data-theme="..."]` block and use `?theme=<name>`.
