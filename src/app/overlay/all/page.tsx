import CombinedOverlay from "@/components/overlay/CombinedOverlay";
import { getOverlaySettings } from "@/lib/overlay-settings";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OverlayAllPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const settings = await getOverlaySettings();

  return (
    <CombinedOverlay
      theme={first(sp.theme) ?? settings.theme ?? "amethyst"}
      scale={Number(first(sp.scale) ?? settings.scale ?? 1) || 1}
      max={Number(first(sp.max) ?? settings.max ?? 12) || 12}
      size={Number(first(sp.size) ?? settings.size ?? 28) || 28}
      overlayKey={first(sp.key)}
    />
  );
}
