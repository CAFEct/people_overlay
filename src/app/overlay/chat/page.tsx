import ChatOverlay from "@/components/overlay/ChatOverlay";
import { getOverlaySettings } from "@/lib/overlay-settings";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OverlayChatPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const settings = await getOverlaySettings();

  return (
    <ChatOverlay
      theme={first(sp.theme) ?? settings.theme ?? "amethyst"}
      scale={Number(first(sp.scale) ?? settings.scale ?? 1) || 1}
      max={Number(first(sp.max) ?? settings.max ?? 12) || 12}
      overlayKey={first(sp.key)}
    />
  );
}
