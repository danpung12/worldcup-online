import type { Metadata } from "next";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { getPublicGame } from "@/lib/public-worldcups";
import { mapBackendGame, queryKeys } from "@/lib/worldcup";
import { getMediaImageSrc } from "@/app/worldcup/views/media-source";
import WorldcupApp from "../../worldcup-app";

type RankingPageProps = { params: Promise<{ gameId: string }> };

export async function generateMetadata({ params }: RankingPageProps): Promise<Metadata> {
  const game = await getPublicGame((await params).gameId);
  const title = `${game.title} | 픽온`;
  const description = `${game.title} 후보 ${game.items.length}명의 랭킹을 확인하고, 혼자 또는 친구와 함께 우승자를 골라보세요.`;
  // 홈 카드와 같은 대표 후보 사진을 공유 미리보기로 쓴다.
  const images = getMediaImageSrc(mapBackendGame(game).imageUrl);
  return { title, description, openGraph: { title, description, images } };
}

export default async function RankingPage({ params }: RankingPageProps) {
  const game = await getPublicGame((await params).gameId);
  const client = new QueryClient();
  client.setQueryData(queryKeys.gameDetail(game.id), game);
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <WorldcupApp initialGameId={game.id} initialView="ranking" />
    </HydrationBoundary>
  );
}
