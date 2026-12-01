import StatsOverlay from "@/components/overlay/StatsOverlay";
import { getOverlaySettings } from "@/lib/overlay-settings";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OverlayStatsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const settings = await getOverlaySettings();

  return (
    <StatsOverlay
      theme={first(sp.theme) ?? settings.theme ?? "amethyst"}
      scale={Number(first(sp.scale) ?? settings.scale ?? 1) || 1}
      size={Number(first(sp.size) ?? settings.size ?? 30) || 30}
      overlayKey={first(sp.key)}
    />
  );
}
