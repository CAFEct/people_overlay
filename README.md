# Gothic Gem — YouTube Livestream Overlay

Dark-fantasy overlay kit for OBS Browser Source: live stats bar and ornate
chat frame, rendered as transparent web pages composited over your stream.

Stack: Next.js (App Router) + TypeScript + Tailwind CSS + framer-motion.
The YouTube API key never reaches the browser — the client only talks to
this project's own route handlers.

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

To design without being live, keep `MOCK=true` in `.env.local` (already set in
the provided `.env.local`). The overlay then runs on fake stats and chat.

## Overlay URLs

| Route | Content | Recommended OBS size |
| --- | --- | --- |
| `/overlay/stats` | Horizontal bar: LIKES, VIEWERS, SUBS | 1200x90 |
| `/overlay/chat` | Live chat in an ornate frame | 400x560 |
| `/overlay/all` | Both combined (stats top, chat bottom-left) | 1920x1080 |

Query params (all optional):

- `?scale=1` — uniform zoom of the whole overlay (e.g. `0.75`, `1.25`)
- `?theme=amethyst` — palette: `amethyst`, `ruby`, `emerald`, `sapphire`
- `?max=12` — chat: max visible messages
- `?size=30` — stats: number font size in px

Example OBS URL:
`http://localhost:3000/overlay/all?theme=amethyst&scale=1&max=12`

### Adding to OBS

1. Sources -> `+` -> **Browser**.
2. URL: one of the routes above, with the size from the table.
3. Width/Height: match the recommended size (or 1920x1080 for `/overlay/all`).
4. Leave **Shutdown source when not visible** unchecked so the polling keeps
   running while the source is hidden.
5. Custom CSS: leave OBS's default `body { background-color: rgba(0, 0, 0, 0); ... }`
   — the pages are already transparent.

## Getting a YouTube API key

1. Go to <https://console.cloud.google.com>, create (or pick) a project.
2. **APIs & Services -> Library** -> enable **YouTube Data API v3**.
3. **APIs & Services -> Credentials** -> **Create credentials -> API key**.
4. Put it in `.env.local`:

   ```
   YOUTUBE_API_KEY=AIza...
   YOUTUBE_CHANNEL_ID=UC...
   YOUTUBE_VIDEO_ID=            # optional, see below
   MOCK=false
   ```

   `YOUTUBE_CHANNEL_ID` starts with `UC...` — find it in YouTube Studio
   (Settings -> Channel -> Advanced) or in your channel page URL.
5. Restrict the key to YouTube Data API in Google Cloud for safety.

`YOUTUBE_VIDEO_ID`: if empty, the server auto-detects the channel's current
live broadcast. Auto-detection uses `search.list`, which costs **100 quota
units per call** (cached 5 minutes). If you set the video ID explicitly, live
status checks only cost 1-3 units. Set the ID when you know it for the least
quota burn.

## API

- `GET /api/stats` -> `{ likes, viewers, subs, updatedAt, isLive }`
  (videos.list statistics + liveStreamingDetails.concurrentViewers,
  channels.list statistics.subscriberCount; server-cached ~20 s)
- `GET /api/chat?pageToken=...` -> `{ messages, pageToken, pollingIntervalMillis }`
  (liveChat/messages with pageToken pagination; only new messages come back;
  the polling interval the API mandates is forwarded to the client)

Errors return a JSON body with an `error` field; the client hooks keep the
last known values on screen instead of crashing or blanking.

## Assets

Drop AI-generated PNGs into `public/assets/overlay/` and they are picked up
automatically — no code changes:

| File | Used by | Notes |
| --- | --- | --- |
| `stats-bar.png` | Stats bar background | Wide bar artwork, stretched over fallback |
| `chat-frame.png` | Chat frame | 9-slice border-image, slice = 28px; transparent middle works best |
| `badge-likes.png` / `badge-viewers.png` / `badge-subs.png` | Stat badges | ~64x64 with transparency |
| `message-plate.png` | Super chat plate | 9-slice border-image, slice = 12px |
| `divider.png` | Chat header ornament | Wide, short, transparent |

Until a PNG exists, CSS fallbacks (gunmetal gradient, silver bevel, gold trim,
amethyst glow) render in its place, and `<img>` badges fall back to glyphs.

### Re-skinning

All colors/sizes live in `src/styles/theme.css` as CSS variables. Change them
or add a new `[data-theme="..."]` block and use `?theme=<name>`.

## Quota notes

- YouTube Data API default quota: 10,000 units/day.
- `videos.list` / `channels.list` / `liveChat/messages.list`: 1 unit each.
- `search.list` (live auto-detect): 100 units, cached 5 min here.
- Steady-state cost with a known video ID: roughly 1 unit per 20 s (stats) +
  ~1 unit per 5 s (chat, at the API's own interval) - well under the free tier.
- If you hit quota, the overlay keeps showing the last known values with an
  `offline` chip.

## Structure

```
src/
  app/
    overlay/{stats,chat,all}/page.tsx   # OBS routes
    api/{stats,chat}/route.ts           # proxied YouTube Data API
    layout.tsx, globals.css
  components/overlay/                   # StatsBar, StatItem, ChatFrame,
                                        # ChatMessage, AnimatedNumber, OverlayShell
  hooks/                                # useStats, useChat (polling, error-safe)
  lib/                                  # env, types, youtube client, chat-parser, mock
  styles/theme.css                      # all theme variables
public/assets/overlay/                  # drop your PNGs here
```
