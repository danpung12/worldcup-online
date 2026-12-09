"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import { useWorldcupStore } from "@/store/worldcup-store";
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  ImageIcon,
  Layers3,
  Play,
  Search,
  Users,
  X,
} from "lucide-react";
import type { WorldcupGame } from "@/lib/worldcup";
import styles from "./home.module.css";
import { ImageCredit } from "./image-credit";

type HomeSortMode = "popular" | "latest";

// 대표 후보가 바뀌면 이전 사진의 초점을 물려받지 않도록 이미지 주소로 구분한다.
const mobileCoverFocus: Record<string, string> = {
  "https://pub-5a1f4840dba34b6b82c6ee77d0359545.r2.dev/images/9a66a330-bb3e-460d-8b9d-e0549090dc45.jpg": styles.gunhoCover,
  "https://pub-5a1f4840dba34b6b82c6ee77d0359545.r2.dev/images/704cf205-76e0-487c-b193-4cdf91c79296.jpg": styles.nayeonCover,
};

export function HomeView({
  games,
  hasBackendError,
  isLoading = false,
  joiningId,
  onRetry,
  onJoin,
  onStart,
}: {
  games: WorldcupGame[];
  hasBackendError: boolean;
  isLoading?: boolean;
  joiningId: number | null;
  onRetry: () => void;
  onJoin: (id: number) => void;
  onStart: (id: number) => void;
}) {
  const [returnTo] = useState(() => useWorldcupStore.getState().catalogReturn);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState(returnTo?.query ?? "");
  const [sortMode, setSortMode] = useState<HomeSortMode>(returnTo?.sort ?? "popular");
  // 검색어를 지운 뒤에도 바로 새 검색어를 입력할 수 있게 한다.
  function clearSearch() {
    setSearchQuery("");
    searchInputRef.current?.focus();
  }
  useEffect(() => {
    if (!returnTo || isLoading || useWorldcupStore.getState().catalogReturn !== returnTo) return;
    const frame = requestAnimationFrame(() => {
      const card = document.getElementById(`game-card-${returnTo.gameId}`);
      if (card) window.scrollBy({ top: card.getBoundingClientRect().top - returnTo.offset, behavior: "instant" });
      useWorldcupStore.setState({ catalogReturn: null });
    });
    return () => cancelAnimationFrame(frame);
  }, [returnTo, isLoading]);

  // 랭킹에서 돌아올 때 같은 카드와 탐색 조건을 복원한다.
  function rememberCard(gameId: number) {
    const offset = document.getElementById(`game-card-${gameId}`)?.getBoundingClientRect().top ?? 0;
    useWorldcupStore.setState({ catalogReturn: { gameId, offset, query: searchQuery, sort: sortMode } });
  }
  const sortFilters: Array<{ label: string; value: HomeSortMode }> = [
    { label: "인기순", value: "popular" },
    { label: "최신순", value: "latest" },
  ];
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const visibleGames = [...games]
    .filter((game) => {
      if (!normalizedSearchQuery) {
        return true;
      }

      return [game.title, game.description, ...game.candidates].some((text) =>
        text.toLowerCase().includes(normalizedSearchQuery),
      );
    })
    .sort((a, b) => {
      if (sortMode === "latest") {
        return getLatestValue(b) - getLatestValue(a);
      }

      return getPopularValue(b) - getPopularValue(a);
    });

  return (
    <section className={styles.home} aria-label="월드컵 둘러보기">
      <div className={styles.hero}>
        <div className={styles.heroShapes} aria-hidden="true">
          <span className={styles.heroCircle} />
          <span className={styles.heroArc} />
          <span className={styles.heroCardFront} />
        </div>
        <div className={`${styles.container} ${styles.heroContent}`}>
          <h1>
            <span className={styles.heroLead}>친구와 함께 즐기는,<br /></span>
            <span>온라인 이상형 월드컵.</span>
          </h1>
        </div>
      </div>

      <div
        className={`${styles.container} ${styles.catalog}`}
        id="worldcup-list"
      >
        <div className={styles.catalogHeading}>
          <h2>월드컵 목록</h2>
          <span className={styles.resultCount} role="status">
            {isLoading ? "불러오는 중" : `${normalizedSearchQuery ? "검색 결과" : hasBackendError ? "예시" : "전체"} ${visibleGames.length}개`}
          </span>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.searchBox} role="search">
            <Search size={19} aria-hidden="true" />
            <input
              ref={searchInputRef}
              aria-label="월드컵 검색"
              type="search"
              placeholder="월드컵 검색"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearSearch}
                aria-label="검색어 지우기"
                onClick={clearSearch}
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <div
            className={styles.sortFilters}
            role="group"
            aria-label="월드컵 정렬"
          >
            {sortFilters.map((filter) => (
              <button
                key={filter.value}
                aria-pressed={sortMode === filter.value}
                className={
                  sortMode === filter.value
                    ? styles.sortActive
                    : styles.sortButton
                }
                type="button"
                onClick={() => setSortMode(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
        {hasBackendError && (
          <div className={styles.errorNotice} role="status">
            <AlertCircle size={18} aria-hidden="true" />
            <p>
              목록을 불러오지 못해 예시 월드컵을 보여드려요. 실제 플레이는 서버
              연결 후 이용할 수 있어요.
            </p>
            <button className="shrink-0 underline" type="button" onClick={onRetry}>다시 불러오기</button>
          </div>
        )}
        <div className={styles.grid} aria-busy={isLoading}>
          {isLoading
            ? Array.from({ length: 3 }, (_, index) => (
                <div
                  className={styles.skeletonCard}
                  key={index}
                  aria-hidden="true"
                >
                  <div className={styles.skeletonImage} />
                  <div className={styles.skeletonBody}>
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              ))
            : visibleGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  onJoin={() => onJoin(game.id)}
                  onOpenRanking={() => rememberCard(game.id)}
                  isExample={hasBackendError}
                  joiningId={joiningId}
                  onStart={() => onStart(game.id)}
                />
              ))}
          {!isLoading && visibleGames.length === 0 && (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}>
                <Search size={28} aria-hidden="true" />
              </span>
              <h3>
                {normalizedSearchQuery
                  ? "검색 결과가 없습니다."
                  : "등록된 월드컵이 없습니다."}
              </h3>
              <p>
                {normalizedSearchQuery
                  ? "다른 검색어로 검색해주세요."
                  : "만들기 버튼으로 월드컵을 등록할 수 있습니다."}
              </p>
              {normalizedSearchQuery && (
                <button
                  className={styles.emptyReset}
                  type="button"
                  onClick={clearSearch}
                >
                  전체 월드컵 보기 <ChevronRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function getPopularValue(game: WorldcupGame) {
  return game.playCount ?? game.ranking[0]?.wins ?? game.participants;
}

function getLatestValue(game: WorldcupGame) {
  return Number.isFinite(game.updatedAtTime)
    ? (game.updatedAtTime ?? 0)
    : game.id;
}

function GameCard({
  game,
  isExample,
  joiningId,
  onJoin,
  onOpenRanking,
  onStart,
}: {
  game: WorldcupGame;
  isExample: boolean;
  joiningId: number | null;
  onJoin: () => void;
  onOpenRanking: () => void;
  onStart: () => void;
}) {
  const authLoaded = useAuthStore((state) => state.isLoaded);
  const rankingHref = `/ranking/${game.id}`;
  const canNavigate = !isExample && joiningId === null;
  return (
    <article
      id={`game-card-${game.id}`}
      className={styles.gameCard}
      aria-labelledby={`home-game-${game.id}`}
    >
      <div className={styles.cardMedia}>
        <HomeThumbnail
          key={game.imageUrl}
          src={game.imageUrl}
          title={game.title}
        />
      </div>
      <div className={styles.cardBody}>
        <h3 id={`home-game-${game.id}`} title={game.title}>
          {game.title}
        </h3>
        <p className={styles.cardDescription}>{game.description}</p>
        <div className={styles.cardMeta}>
          <span>
            <Layers3 size={14} aria-hidden="true" /> 후보{" "}
            {game.participants.toLocaleString()}개
          </span>
          {canNavigate && (
            <Link
              className={styles.rankingButton}
              href={rankingHref}
              prefetch={false}
              aria-label={`${game.title} 랭킹 보기`}
              onNavigate={onOpenRanking}
            >
              <BarChart3 size={14} aria-hidden="true" /> 랭킹
            </Link>
          )}
        </div>
        {!isExample && (
          <div className={styles.cardActions}>
            <button className={styles.soloButton} type="button" disabled={joiningId !== null} onClick={onStart}>
              <Play size={15} aria-hidden="true" /> 혼자 하기
            </button>
            <button className={styles.joinButton} type="button" disabled={!authLoaded || joiningId !== null} onClick={onJoin}>
              <Users size={16} aria-hidden="true" /> {joiningId === game.id ? "방 만드는 중" : "함께하기"}{" "}
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

// 홈에서는 영상도 대표 썸네일만 표시하고, 재생 UI는 기존 게임 화면에 둡니다.
function HomeThumbnail({ src, title }: { src: string; title: string }) {
  const [hasError, setHasError] = useState(false);
  const videoId = src.match(
    /(?:embed\/|watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/,
  )?.[1];
  const thumbnail = videoId
    ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
    : src;

  if (!thumbnail || hasError) {
    return (
      <div
        className={styles.imageFallback}
        role="img"
        aria-label={`${title} 대표 이미지 없음`}
      >
        <ImageIcon size={30} aria-hidden="true" />
        <span>이미지 없음</span>
      </div>
    );
  }

  return (
    <>
      <Image
        alt={`${title} 대표 이미지`}
        src={thumbnail}
        fill
        sizes="(max-width: 639px) calc(100vw - 40px), (max-width: 1023px) calc((100vw - 72px) / 2), 370px"
        className={`${styles.thumbnail} ${mobileCoverFocus[src] ?? ""}`}
        onError={() => setHasError(true)}
      />
      <ImageCredit src={thumbnail} compact />
    </>
  );
}
