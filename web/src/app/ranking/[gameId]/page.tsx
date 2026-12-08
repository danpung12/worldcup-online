import type { Metadata } from "next";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { getPublicGame } from "@/lib/public-worldcups";
import { queryKeys } from "@/lib/worldcup";
import WorldcupApp from "../../worldcup-app";

type RankingPageProps = { params: Promise<{ gameId: string }> };

export async function generateMetadata({ params }: RankingPageProps): Promise<Metadata> {
  const game = await getPublicGame((await params).gameId);
  return {
    title: `${game.title} | 픽온`,
    description: `${game.title} 후보 ${game.items.length}명의 랭킹을 확인하고, 혼자 또는 친구와 함께 우승자를 골라보세요.`,
  };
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
