"use client";

/**
 * Shared shell for overlay pages.
 * - data-theme selects the palette in theme.css (?theme=amethyst|ruby|...)
 * - ?scale=N scales the whole overlay without changing internal px sizes
 *   (content is laid out at 100/scale % so it still fills the OBS source).
 */

const VALID_THEMES = new Set(["amethyst", "ruby", "emerald", "sapphire"]);

interface OverlayShellProps {
  theme?: string | null;
  scale?: string | null;
  children: React.ReactNode;
}

export default function OverlayShell({ theme, scale, children }: OverlayShellProps) {
  const safeTheme = theme && VALID_THEMES.has(theme) ? theme : "amethyst";
  const parsedScale = Number(scale ?? "1");
  const s = Number.isFinite(parsedScale) && parsedScale > 0 ? parsedScale : 1;

  return (
    <div
      data-theme={safeTheme}
      style={{
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        position: "relative",
        transform: `scale(${s})`,
        transformOrigin: "top left",
      }}
    >
      <div style={{ width: `${100 / s}%`, height: `${100 / s}%` }}>{children}</div>
    </div>
  );
}
