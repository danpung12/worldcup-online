"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import {
  BarChart3,
  Expand,
  Loader2,
  MessageCircle,
  Play,
  Send,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthUser } from "@/lib/auth";
import { useAuthStore } from "@/store/auth-store";
import {
  createWorldcupComment,
  deleteWorldcupComment,
  fetchWorldcupComments,
  fetchWorldcupGameDetail,
  mapBackendGame,
  queryKeys,
  WorldcupNotFoundError,
  type WorldcupComment,
  type WorldcupGame,
} from "@/lib/worldcup";
import { ExpandedMedia, MediaPreview, type LoadedThumbnail } from "./media-preview";
import { getMediaImageSrc, getYouTubeId } from "./media-source";
import { PageIntro } from "./pickon-ui";
import ui from "./pickon-ui.module.css";

// 확대할 의도가 있는 사진만 원본 요청을 앞당겨, 창을 열 때 같은 요청을 이어 쓴다.
function preloadRankPhoto(src: string) {
  if (src && !getYouTubeId(src)) preload(getMediaImageSrc(src), { as: "image" });
}

// URL의 게임을 확인한 후에만 랭킹과 참여 버튼을 표시한다.
export function RankingScreen({ gameId, authUser, onJoin, joining }: {
  gameId: number;
  authUser: AuthUser | null;
  onJoin: (id: number) => void;
  joining: boolean;
}) {
  const validId = Number.isSafeInteger(gameId) && gameId > 0;
  const detail = useQuery({
    queryKey: queryKeys.gameDetail(gameId),
    queryFn: () => fetchWorldcupGameDetail(gameId),
    enabled: validId,
    retry: false,
    select: mapBackendGame,
  });
  if (validId && detail.data?.id === gameId && !detail.isError) {
    return (
      <RankingView
        key={gameId}
        game={detail.data}
        authUser={authUser}
        joining={joining}
        onJoin={() => onJoin(gameId)}
      />
    );
  }
  const missing = !validId || detail.error instanceof WorldcupNotFoundError;
  const loading = validId && detail.isPending;
  return (
    <section className={ui.content}>
      <h1 role="status">{missing ? "월드컵을 찾을 수 없습니다." : loading
        ? "랭킹을 불러오는 중…" : "랭킹을 불러오지 못했습니다."}</h1>
      {!missing && !loading && (
        <button type="button" className={ui.secondary} onClick={() => void detail.refetch()}>다시 불러오기</button>
      )}
    </section>
  );
}

function RankingView({
  authUser,
  game,
  joining,
  onJoin,
}: {
  authUser: AuthUser | null;
  game: WorldcupGame;
  joining: boolean;
  onJoin: () => void;
}) {
  const authLoaded = useAuthStore((state) => state.isLoaded);
  const [expandedRank, setExpandedRank] = useState<{
    rank: WorldcupGame["ranking"][number];
    thumbnail: LoadedThumbnail | null;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function cancelHover() {
    if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
  }
  useEffect(() => cancelHover, []);
  const visibleRanks = expanded ? game.ranking : game.ranking.slice(0, 10);
  const hasNoWins =
    game.ranking.length > 0 && game.ranking.every((rank) => rank.wins === 0);

  return (
    <section className={ui.page}>
      <PageIntro
        label={
          <>
            <BarChart3 size={15} aria-hidden="true" /> 우승 랭킹
          </>
        }
        title={game.title}
      />
      <div className={ui.content}>
        <button className={`${ui.primary} mb-4`} type="button" disabled={!authLoaded || joining} onClick={onJoin}>
          <Play size={15} aria-hidden="true" /> {joining ? "방 만드는 중" : "함께하기"}
        </button>
        <div className={ui.rankingSummary}>
          <h2 className={ui.sectionLabel}>
            {hasNoWins ? "첫 우승을 기다리는 후보들" : "전체 순위"} <span>{game.ranking.length}</span>
          </h2>
        </div>
        <div className={`${ui.surface} ${ui.rankingList}`}>
          {game.ranking.length === 0 && (
            <p className={ui.empty}>아직 등록된 후보가 없습니다.</p>
          )}
          {visibleRanks.map((rank, index) => (
            <button
              key={`${rank.name}-${index}`}
              className={`${ui.rankRow} ${hasNoWins ? ui.unrankedRow : ""} ${index === 0 && rank.wins > 0 ? ui.rankLeader : ""}`}
              type="button"
              aria-label={hasNoWins ? `${rank.name}, 크게 보기` : `${index + 1}위 ${rank.name}, ${rank.wins}회 우승, 크게 보기`}
              onPointerEnter={(event) => {
                if (event.pointerType !== "mouse") return;
                cancelHover();
                hoverTimer.current = setTimeout(() => preloadRankPhoto(rank.imageUrl), 120);
              }}
              onPointerLeave={cancelHover}
              onPointerDown={() => preloadRankPhoto(rank.imageUrl)}
              onFocus={() => preloadRankPhoto(rank.imageUrl)}
              onClick={(event) => {
                // 브라우저가 목록에서 실제로 고른 이미지와 비율을 확대창의 첫 화면에 재사용한다.
                const image = event.currentTarget.querySelector("img");
                const thumbnail = image?.currentSrc && image.naturalWidth && image.naturalHeight
                  ? { src: image.currentSrc, width: image.naturalWidth, height: image.naturalHeight }
                  : null;
                setExpandedRank({ rank, thumbnail });
              }}
            >
              {!hasNoWins && (
                <span className={ui.rankNumber}>
                  {index === 0 && rank.wins > 0 && <Trophy aria-hidden="true" />}
                  {String(index + 1).padStart(2, "0")}
                </span>
              )}
              <MediaPreview
                alt={`${rank.name} 랭킹 이미지`}
                className={ui.rankImage}
                src={rank.imageUrl}
                voteImage
                eager={index < 3}
              />
              <strong className={ui.rankName} title={rank.name}>
                {rank.name}
              </strong>
              {!hasNoWins && (
                <>
                  <span className={ui.rankWins}>
                    <strong>{rank.wins.toLocaleString()}</strong>
                    <span>회 우승</span>
                  </span>
                  <Expand size={15} className="text-[#71838e]" aria-hidden="true" />
                </>
              )}
            </button>
          ))}
        </div>
        {game.ranking.length > 10 && (
          <button className={`${ui.secondary} mt-3 w-full`} type="button" aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}>
            {expanded ? (hasNoWins ? "처음 10명만 보기" : "상위 10명만 보기") : `전체 ${game.ranking.length}명 보기`}
          </button>
        )}
        {authLoaded && <CommentSection
          key={`${game.id}:${authUser?.id ?? "guest"}:${authUser?.nickname ?? "익명"}`}
          authUser={authUser}
          gameId={game.id}
        />}
      </div>
      {expandedRank && (
        <RankMediaDialog
          rank={expandedRank.rank}
          thumbnail={expandedRank.thumbnail}
          onClose={() => setExpandedRank(null)}
        />
      )}
    </section>
  );
}

function RankMediaDialog({
  rank,
  thumbnail,
  onClose,
}: {
  rank: WorldcupGame["ranking"][number];
  thumbnail: LoadedThumbnail | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className={ui.mediaDialog}
      aria-labelledby="rank-media-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={ui.mediaDialogHeader}>
        <h2 id="rank-media-title">{rank.name}</h2>
        <button type="button" onClick={onClose} aria-label="랭킹 이미지 닫기">
          <X size={18} />
        </button>
      </div>
      <ExpandedMedia alt={`${rank.name} 확대 미디어`} src={rank.imageUrl} thumbnail={thumbnail} />
    </dialog>
  );
}

function CommentSection({
  authUser,
  gameId,
}: {
  authUser: AuthUser | null;
  gameId: number;
}) {
  const queryClient = useQueryClient();
  const [nickname, setNickname] = useState(authUser?.nickname ?? "");
  const [content, setContent] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    data: savedComments = [],
    isError,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.comments(gameId),
    queryFn: () => fetchWorldcupComments(gameId),
    retry: false,
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: (draft: { content: string; nickname: string }) =>
      createWorldcupComment({ ...draft, gameId }),
    onError: () => {
      setErrorMessage("댓글을 등록하지 못했습니다.");
    },
    onSuccess: async (saved) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.comments(gameId) });
      queryClient.setQueryData<WorldcupComment[]>(queryKeys.comments(gameId), (rows = []) =>
        [saved, ...rows.filter((row) => row.id !== saved.id)],
      );
      setContent("");
      setErrorMessage(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.comments(gameId),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId: number) => deleteWorldcupComment(commentId),
    onError: () => {
      setErrorMessage("댓글을 삭제하지 못했습니다.");
    },
    onSuccess: async (_, id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.comments(gameId) });
      queryClient.setQueryData<WorldcupComment[]>(queryKeys.comments(gameId), (rows) =>
        rows?.filter((row) => row.id !== id),
      );
      setErrorMessage(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.comments(gameId),
      });
    },
  });

  // 요청 중인 행만 화면에 더하거나 숨겨서, 실패해도 다른 사용자의 댓글과 정렬 순서를 보존한다.
  const comments = deleteMutation.isPending
    ? savedComments.filter((row) => row.id !== deleteMutation.variables)
    : savedComments;
  const pendingComment = createMutation.isPending && createMutation.variables ? {
    ...createMutation.variables,
    id: -1,
    user_id: null,
    created_at: new Date(createMutation.submittedAt).toISOString(),
  } : null;
  const commentCount = comments.length + (pendingComment ? 1 : 0);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (createMutation.isPending) return;

    // 비로그인 사용자가 닉네임을 생략하면 익명으로 등록한다.
    const submittedNickname = nickname.trim() || (authUser ? "" : "익명");
    if (!submittedNickname || !content.trim()) {
      setErrorMessage(authUser ? "닉네임과 댓글을 입력해주세요." : "댓글을 입력해주세요.");
      return;
    }

    setErrorMessage(null);
    createMutation.mutate({ content: content.trim(), nickname: submittedNickname });
  };

  return (
    <section className="mt-5 overflow-hidden rounded-[18px] border border-[#e2e9ed] bg-white">
      <div className="border-b border-[#edf1f4] px-4 py-4 md:px-6 md:py-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f1f6f9] text-[#27729b]">
              <MessageCircle className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[21px] font-semibold leading-[1.19] tracking-[0.231px] text-[#25343e]">
                유저 의견
              </h2>
              <p className="mt-0.5 text-[13px] leading-[1.4] tracking-[-0.12px] text-[#63727c]">
                {commentCount.toLocaleString()}개의 댓글
              </p>
            </div>
          </div>
        </div>

        <form className="mt-4 grid gap-2" onSubmit={handleSubmit}>
          <label className="flex h-11 items-center gap-2 rounded-xl border border-[#dce5eb] bg-white px-4 focus-within:border-[#27729b]">
            <span className="shrink-0 text-[12px] font-semibold leading-none tracking-[-0.12px] text-[#6d7e89]">
              닉네임
            </span>
            <input
              className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-semibold tracking-[-0.224px] text-[#25343e] outline-none placeholder:text-[#6d7e89]"
              maxLength={20}
              placeholder="익명"
              readOnly={createMutation.isPending}
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
            />
          </label>
          <div className="rounded-[18px] border border-[#dce5eb] bg-white focus-within:border-[#27729b]">
            <textarea
              aria-label="댓글 내용"
              readOnly={createMutation.isPending}
              className="min-h-[92px] w-full resize-none rounded-[18px] bg-white px-4 py-3 text-[15px] leading-[1.5] tracking-[-0.224px] text-[#25343e] outline-none placeholder:text-[#6d7e89]"
              maxLength={300}
              placeholder="한마디 남기기"
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
            <div className="flex items-center justify-between gap-3 border-t border-[#edf1f4] px-4 pb-3 pt-2">
              <span className="text-[12px] leading-none tracking-[-0.12px] text-[#6d7e89]">
                {content.length}/300
              </span>
            </div>
          </div>
          <button
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#dceef7] text-[15px] font-semibold tracking-[-0.224px] text-[#245a7a] active:scale-95 disabled:bg-[#afcfe0] md:ml-auto md:w-[132px]"
            type="submit"
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            {createMutation.isPending ? "등록 중" : "댓글 등록"}
          </button>
          {errorMessage && (
            <p className="mt-2 rounded-2xl bg-[#fff8ef] px-4 py-3 text-[13px] leading-[1.4] tracking-[-0.12px] text-[#8a4b00]">
              {errorMessage}
            </p>
          )}
        </form>
      </div>

      <div>
        {pendingComment && <CommentRow comment={pendingComment} authUser={null} pending />}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 px-4 py-8 text-[14px] tracking-[-0.224px] text-[#63727c]">
            <Loader2 className="size-4 animate-spin" />
            댓글 불러오는 중
          </div>
        )}
        {isError && (
          <div className="px-4 py-8 text-center text-[14px] leading-[1.43] tracking-[-0.224px] text-[#63727c]">
            댓글을 불러오지 못했습니다.
            <div>
              <button className="btn-secondary mt-3" type="button" disabled={isFetching} onClick={() => void refetch()}>
                {isFetching ? "불러오는 중" : "다시 불러오기"}
              </button>
            </div>
          </div>
        )}
        {!isLoading && !isError && commentCount === 0 && (
          <div className="px-4 py-8 text-center text-[14px] leading-[1.43] tracking-[-0.224px] text-[#63727c]">
            아직 댓글이 없습니다.
          </div>
        )}
        {!isLoading &&
          !isError &&
          comments.map((comment) => (
            <CommentRow
              key={comment.id}
              authUser={authUser}
              comment={comment}
              isDeleting={deleteMutation.isPending}
              onDelete={() => deleteMutation.mutate(comment.id)}
            />
          ))}
      </div>
    </section>
  );
}

function CommentRow({
  authUser,
  comment,
  isDeleting,
  pending = false,
  onDelete,
}: {
  authUser: AuthUser | null;
  comment: WorldcupComment;
  isDeleting?: boolean;
  pending?: boolean;
  onDelete?: () => void;
}) {
  // 삭제 요청은 사용자가 한 번 더 확인한 뒤에만 보낸다.
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canDelete = Boolean(authUser?.id && comment.user_id === authUser.id);

  return (
    <article className="border-t border-[#edf1f4] px-4 py-4 md:px-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <strong className="max-w-[180px] truncate text-[15px] font-semibold leading-[1.29] tracking-[-0.224px] text-[#25343e]">
              {comment.nickname}
            </strong>
            <time className="text-[12px] leading-none tracking-[-0.12px] text-[#6d7e89]">
              {pending ? "등록 중" : formatCommentDate(comment.created_at)}
            </time>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-[1.55] tracking-[-0.224px] text-[#425563]">
            {comment.content}
          </p>
        </div>
        {canDelete && (confirmDelete ? (
          <div className="flex shrink-0 flex-wrap justify-end gap-2" role="group" aria-label="댓글 삭제 확인">
            <button type="button" className="btn-secondary min-h-11" disabled={isDeleting} onClick={() => setConfirmDelete(false)}>취소</button>
            <button type="button" className="btn-secondary min-h-11 text-[#b42318]" disabled={isDeleting} onClick={() => { setConfirmDelete(false); onDelete?.(); }}>삭제</button>
          </div>
        ) : (
          <button
            className="grid size-11 shrink-0 place-items-center rounded-full bg-[#f1f6f9] text-[#63727c] enabled:hover:bg-[#e2e9ed] enabled:active:scale-95 motion-reduce:active:scale-100 disabled:opacity-50 md:size-9"
            type="button"
            aria-label="댓글 삭제"
            disabled={isDeleting}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="size-4" />
          </button>
        ))}
      </div>
    </article>
  );
}

function formatCommentDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("ko-KR", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  }).format(date);
}
