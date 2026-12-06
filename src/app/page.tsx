import { Community } from "@/components/community";
import { Console } from "@/components/console";
import { Conversation } from "@/components/conversation";
import { Discover } from "@/components/discover";
import { InfoSection } from "@/components/info-section";
import { Library } from "@/components/library";
import { SearchSection } from "@/components/search-section";
import { getTrending } from "@/lib/catalog.server";
import type { Track } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadOpeningTracks(): Promise<Track[]> {
  try {
    const primary = await getTrending("audius", "Todo", 30);
    if (primary.tracks.length) return primary.tracks;
  } catch {
    /* fall through to the backup catalogue */
  }
  try {
    const backup = await getTrending("deezer", "Todo", 30);
    return backup.tracks;
  } catch {
    return [];
  }
}

export default async function Home() {
  const tracks = await loadOpeningTracks();

  return (
    <>
      <Console tracks={tracks} />
      <Discover initialTracks={tracks} />
      <SearchSection />
      <Conversation fallback={tracks} />
      <Community />
      <Library />
      <InfoSection />
    </>
  );
}
