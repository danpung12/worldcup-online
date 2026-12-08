import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { backendOrigin } from "./backend-origin";
import { mapBackendGame, type BackendWorldcupGame } from "./worldcup";

// 서버 렌더링에서는 사용자 쿠키 없이 공개 카탈로그만 조회한다.
function fetchPublic(path: string) {
  return fetch(`${backendOrigin}${path}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
}

export async function getPublicGames() {
  const response = await fetchPublic("/worldcup");
  if (!response.ok) throw new Error("월드컵 목록을 불러오지 못했습니다.");
  const games: BackendWorldcupGame[] = await response.json();
  return games.map(mapBackendGame);
}

// 페이지 제목과 첫 화면이 같은 요청에서 확인한 월드컵을 사용한다.
export const getPublicGame = cache(async (id: string) => {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) notFound();
  const response = await fetchPublic(`/worldcup/${id}`);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("월드컵을 불러오지 못했습니다.");
  const game: BackendWorldcupGame = await response.json();
  if (game.id !== Number(id)) throw new Error("요청한 월드컵과 응답이 일치하지 않습니다.");
  return game;
});
