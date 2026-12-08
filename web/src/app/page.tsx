import type { Metadata } from "next";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { getPublicGames } from "@/lib/public-worldcups";
import { queryKeys } from "@/lib/worldcup";
import WorldcupApp from "./worldcup-app";

export const metadata: Metadata = {
  title: "이상형 월드컵 온라인 | 픽온",
  description: "아이돌·음식·애니 이상형 월드컵을 혼자 즐기거나, 친구를 초대해 실시간으로 채팅하고 투표하세요.",
};

export default async function Home() {
  const client = new QueryClient();
  client.setQueryData(queryKeys.games, await getPublicGames());
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <WorldcupApp />
    </HydrationBoundary>
  );
}
