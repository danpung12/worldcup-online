"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchResponse } from "@/lib/room-socket";

export type MatchReveal = { match: MatchResponse; winnerId: number };

// 연출은 700ms 동안 재생하고, 혼자 하기 응답이 늦으면 승자 카드를 그대로 유지한다.
export function useMatchReveal() {
  const [reveal, setReveal] = useState<MatchReveal | null>(null);
  const [soloPreview, setSoloPreview] = useState<MatchReveal | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReveal = useRef<MatchReveal | null>(null);

  const clearReveal = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    lastReveal.current = null;
    setSoloPreview(null);
    setReveal(null);
  }, []);

  const revealWinner = useCallback((match: MatchResponse, winnerId: number, source: "soloVote" | "server" = "server") => {
    const next = { match, winnerId };
    setSoloPreview(source === "soloVote" ? next : null);
    // 서버가 같은 승자를 확인하면 클릭 시점에 시작한 연출을 이어간다.
    if (lastReveal.current?.match.id === match.id && lastReveal.current.winnerId === winnerId) return;
    lastReveal.current = next;
    if (timer.current) clearTimeout(timer.current);
    setReveal(next);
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

  return { reveal: reveal ?? soloPreview, revealWinner, clearReveal };
}
