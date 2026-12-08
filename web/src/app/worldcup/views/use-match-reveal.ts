"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchResponse } from "@/lib/room-socket";

export type MatchReveal = { match: MatchResponse; winnerId: number };

// 서버가 확정한 이전 대진만 700ms 동안 다음 화면 위에 유지한다.
export function useMatchReveal() {
  const [reveal, setReveal] = useState<MatchReveal | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMatchId = useRef<number | null>(null);

  const clearReveal = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    lastMatchId.current = null;
    setReveal(null);
  }, []);

  const revealWinner = useCallback((match: MatchResponse, winnerId: number) => {
    // The same outcome may arrive through both the socket event and vote ack.
    if (lastMatchId.current === match.id) return;
    lastMatchId.current = match.id;
    if (timer.current) clearTimeout(timer.current);
    setReveal({ match, winnerId });
    timer.current = setTimeout(() => {
      setReveal(null);
      timer.current = null;
    }, 700);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { reveal, revealWinner, clearReveal };
}
