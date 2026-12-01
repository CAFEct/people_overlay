import Link from "next/link";

const ROUTES = [
  {
    href: "/overlay/stats",
    title: "Stats Bar",
    size: "1200x90",
    desc: "LIKES / VIEWERS / SUBS in a single horizontal bar.",
  },
  {
    href: "/overlay/chat",
    title: "Chat Frame",
    size: "400x560",
    desc: "Live chat in the ornate frame, newest at the bottom.",
  },
  {
    href: "/overlay/all",
    title: "Combined",
    size: "1920x1080",
    desc: "Stats bar on top, chat frame bottom-left. One OBS source.",
  },
];

const THEMES = ["amethyst", "ruby", "emerald", "sapphire"];

/**
 * Landing page / launch panel. Overlay routes are transparent pages meant for
 * OBS; this one is a normal dark page linking to them with default params.
 */
export default function HomePage() {
  return (
    <main
      className="mx-auto min-h-screen max-w-3xl p-10 font-sans text-[var(--text-primary)]"
      style={{ background: "radial-gradient(1200px 600px at 50% -10%, #221e30, #0d0c12 70%)" }}
    >
      <header className="mb-10 text-center">
        <h1 className="font-display text-3xl font-bold tracking-[0.12em]">
          Gothic Gem Overlay
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Add one of these URLs as an OBS Browser Source with the listed size.
        </p>
      </header>

      <div className="grid gap-4">
        {ROUTES.map((r) => (
          <div key={r.href} className="panel panel-trim flex items-center justify-between gap-4 p-5">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-wide">{r.title}</h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{r.desc}</p>
              <p className="mt-2 font-mono text-xs text-[var(--text-dim)]">
                {r.href} &middot; OBS size: {r.size}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Link
                href="/admin"
                className="rounded border border-[var(--border-gold-dim)] px-3 py-2 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--panel-inset)]"
              >
                Admin
              </Link>
              <Link
                href={r.href}
                className="rounded border border-[var(--border-gold-dim)] px-3 py-2 text-sm font-semibold text-[var(--accent-soft)] transition-colors hover:bg-[var(--panel-inset)]"
              >
                Open
              </Link>
              <Link
                href={`${r.href}?scale=0.75&theme=amethyst&max=12`}
                className="rounded border border-[var(--border-gold-dim)] px-3 py-2 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--panel-inset)]"
              >
                Preview 75%
              </Link>
            </div>
          </div>
        ))}
      </div>

      <footer className="mt-10 text-center text-xs text-[var(--text-dim)]">
        <p>
          Params: <code>?scale=1&amp;theme=amethyst&amp;max=12&amp;size=30</code> &middot; themes:{" "}
          {THEMES.join(", ")}
        </p>
        <p className="mt-1">
          Background is transparent on overlay routes only — this page is just a launcher.
        </p>
      </footer>
    </main>
  );
}
