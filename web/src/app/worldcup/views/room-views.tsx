"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  Check,
  Copy,
  Crown,
  MessageCircle,
  Play,
  Send,
  Trophy,
  UserRoundPlus,
  Users,
} from "lucide-react";
import {
  type MatchResponse,
  type WorldcupItemResponse,
} from "@/lib/room-socket";
import type { WorldcupGame } from "@/lib/worldcup";
import { type Player, useWorldcupStore } from "@/store/worldcup-store";
import { MediaPreview } from "./media-preview";
import type { MatchReveal } from "./use-match-reveal";
import type { ChatMessage } from "./chat-messages";
import { getAvatarForName } from "./profile-view";
import ui from "./pickon-ui.module.css";

type VoteStamp = {
  avatar: string;
  memberId: number;
  name: string;
  rotate: number;
  selectItemId: number;
  x: number;
  y: number;
};
type TiePhase = "idle" | "spinning" | "decided" | "revealed";
const validRoundSizes = [8, 16, 32, 64, 128];

export function getRoundSizeOptions(candidateCount: number) {
  return validRoundSizes.filter((size) => size <= candidateCount);
}

export function getDefaultRoundSize(candidateCount: number) {
  return getRoundSizeOptions(candidateCount).at(-1);
}

function getMatchRoundLabel(match: MatchResponse, activeRoundSize: number | null) {
  if (activeRoundSize === null) return `매치 ${match.match_index}`;
  const roundSize = Math.max(
    2,
    Math.floor(activeRoundSize / 2 ** Math.max(match.round_id - 1, 0)),
  );
  const totalMatches = Math.max(1, Math.ceil(roundSize / 2));

  return roundSize === 2
    ? "결승 · 마지막 선택"
    : `${roundSize}강 · 매치 ${match.match_index}/${totalMatches}`;
}

export function LobbyView({
  currentMemberId,
  game,
  gameLoadFailed,
  inviteCode,
  onRetryGame,
  isCurrentHost,
  isStarting,
  messages,
  notice,
  onInvite,
  onSendChat,
  onStart,
}: {
  currentMemberId: number | null;
  game?: WorldcupGame;
  gameLoadFailed: boolean;
  inviteCode?: string | null;
  onRetryGame: () => void;
  isCurrentHost: boolean;
  isStarting: boolean;
  messages: ChatMessage[];
  notice: string | null;
  onSendChat: (message: string) => void;
  onStart: (roundSize?: number) => void;
  onInvite: () => void;
}) {
  const players = useWorldcupStore((state) => state.players);
  const [selectedRoundSize, setSelectedRoundSize] = useState<
    number | undefined
  >();
  const emptyCount = Math.max(6 - players.length, 0);
  const candidateCount = game?.participants ?? 0;
  const roundSizeOptions = getRoundSizeOptions(candidateCount);
  const activeRoundSize =
    selectedRoundSize && roundSizeOptions.includes(selectedRoundSize)
      ? selectedRoundSize
      : getDefaultRoundSize(candidateCount);
  const activeRoundLabel = game ? (activeRoundSize ? `${activeRoundSize}강` : "전체") : "—";
  const canStartWithRoundSize =
    roundSizeOptions.length > 0 ||
    candidateCount === 2 ||
    candidateCount === 4;

  return (
    <section className={ui.lobby}>
      <div className={`${ui.surface} ${ui.lobbyIntro}`}>
        <p className={ui.eyebrow}>
          <Users size={15} aria-hidden="true" /> 함께하는 대기실
        </p>
        <h1 title={game?.title}>{game?.title ?? (gameLoadFailed ? "월드컵 정보를 불러오지 못했어요." : "월드컵 정보를 불러오는 중…")}</h1>
        {!game && gameLoadFailed && <button type="button" className={ui.secondary} onClick={onRetryGame}>다시 불러오기</button>}
        {game && isCurrentHost && !canStartWithRoundSize && (
          <p className="text-[13px] text-[#b42318]">
            후보 수를 2개, 4개 또는 8개 이상으로 맞춰야 시작할 수 있습니다.
          </p>
        )}
        {notice && (
          <p className="mt-2 px-1 text-[13px] leading-[1.4] tracking-[-0.12px] text-[#b42318]">
            {notice}
          </p>
        )}
        {inviteCode && (
          <div className={ui.lobbyInvite}>
            <p>
              <span>초대 코드</span>
              <strong>{inviteCode}</strong>
            </p>
            <button className={ui.secondary} type="button" onClick={onInvite}>
              <Copy className="size-4" aria-hidden="true" /> 링크 복사
            </button>
          </div>
        )}
      </div>

      <div className={`${ui.surface} ${ui.participants}`}>
        <h2 className={ui.sectionLabel}>
          참여한 친구들 <span>{players.length}명</span>
        </h2>
        <div
          className={ui.participantGrid}
          role="region"
          aria-label="참가자 목록"
          tabIndex={0}
        >
          {players.map((player) => (
            <div key={player.id} className={ui.participant}>
              <div className="relative grid size-10 shrink-0 place-items-center rounded-full border border-[#dce5eb] bg-white md:mx-auto md:size-[58px]">
                <Image
                  alt={`${player.name} 아바타`}
                  className="size-full rounded-full object-cover"
                  height={58}
                  src={player.avatar}
                  unoptimized
                  width={58}
                />
                {player.isHost && (
                  <span className="absolute -bottom-0.5 -right-0.5 grid size-[18px] place-items-center rounded-full bg-[#dceef7] text-[#245a7a] md:-bottom-1 md:-right-1 md:size-6">
                    <Crown className="size-3 md:size-3.5" aria-hidden="true" />
                    <span className="sr-only">방장</span>
                  </span>
                )}
              </div>
              <p className="max-w-28 truncate text-[15px] font-medium text-[#425563] md:mt-1 md:max-w-full md:text-[12px] md:font-normal" title={player.name}>
                {player.name}
              </p>
            </div>
          ))}
          {Array.from({ length: Math.min(emptyCount, 8) }).map((_, index) => (
            <div
              key={`empty-${index}`}
              className={`${ui.participant} ${ui.emptySeat}`}
            >
              <div className="mx-auto grid size-[58px] place-items-center rounded-full border border-dashed border-[#dce5eb] bg-[#f7fafc] text-[12px] text-[#63727c]">
                빈 자리
              </div>
              <p className="mt-1 truncate text-[12px] tracking-[-0.12px] text-[#63727c]">
                대기
              </p>
            </div>
          ))}
        </div>
      </div>

      <section className={ui.lobbyChat}>
        <div className={ui.lobbyChatPanel}>
          <ChatPanel
            currentMemberId={currentMemberId}
            messages={messages}
            onSend={onSendChat}
            players={players}
          />
        </div>
      </section>

      <div className={ui.lobbyActions}>
        {/* PC 전용: 라운드를 버튼으로 고른다. 모바일은 아래 시작 버튼 옆 선택 상자를 쓴다 */}
        <div className={ui.roundPicker}>
          <p className={ui.roundPickerLabel}>
            {isCurrentHost ? "시작 라운드" : "게임 시작"}
          </p>
          {isCurrentHost ? (
            roundSizeOptions.length > 1 ? (
              <div className={ui.roundOptions} role="radiogroup" aria-label="시작 라운드">
                {roundSizeOptions.map((size) => (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={size === activeRoundSize}
                    disabled={isStarting}
                    onClick={() => setSelectedRoundSize(size)}
                  >
                    {size}강
                  </button>
                ))}
              </div>
            ) : (
              <p className={ui.roundPickerHint}>{activeRoundLabel}으로 시작해요</p>
            )
          ) : (
            <p className={ui.roundPickerHint}>방장이 라운드를 고르고 시작해요</p>
          )}
        </div>
        <div>
          <button
            className={`${ui.secondary} ${ui.lobbyInviteButton}`}
            type="button"
            onClick={onInvite}
          >
            <UserRoundPlus className="size-4" aria-hidden="true" /> 친구 초대
          </button>
          {isCurrentHost ? (
            <div className={ui.lobbyStart}>
              {roundSizeOptions.length > 1 ? (
                <select
                  aria-label="시작 라운드"
                  value={activeRoundSize}
                  disabled={isStarting}
                  onChange={(event) => setSelectedRoundSize(Number(event.target.value))}
                >
                  {roundSizeOptions.map((size) => (
                    <option key={size} value={size}>{size}강</option>
                  ))}
                </select>
              ) : (
                <span>{activeRoundLabel}</span>
              )}
              <button
                className={ui.primary}
                type="button"
                disabled={isStarting || !canStartWithRoundSize}
                onClick={() => onStart(activeRoundSize)}
              >
                <Play className="size-4" aria-hidden="true" />
                {isStarting ? "시작 중" : "시작하기"}
              </button>
            </div>
          ) : (
            <button
              className="h-12 rounded-full bg-[#e8e8ed] text-[16px] tracking-[-0.374px] text-[#63727c]"
              type="button"
              disabled
            >
              방장을 기다리는 중..
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function PlayView({
  activeRoundSize,
  currentMemberId,
  isSoloMode,
  isVoting,
  messages,
  match,
  notice,
  onSendChat,
  onVote,
  players,
  reveal,
  finalReveal,
  selectedItemId,
  tieBreakerMemberId,
  tiePhase,
  voteStamps,
}: {
  activeRoundSize: number | null;
  currentMemberId: number | null;
  isSoloMode: boolean;
  isVoting: boolean;
  messages: ChatMessage[];
  match: MatchResponse;
  notice: string | null;
  onSendChat: (message: string) => void;
  onVote: (selectItemId: number) => void;
  players: Player[];
  reveal: MatchReveal | null;
  finalReveal: boolean;
  selectedItemId: number | null;
  tieBreakerMemberId: number | null;
  tiePhase: TiePhase;
  voteStamps: VoteStamp[];
}) {
  const roundLabel = getMatchRoundLabel(reveal?.match ?? match, activeRoundSize);
  const isTieActive = tieBreakerMemberId !== null;
  const isTieSpinning = tiePhase === "spinning";
  const isTieBreaker = tieBreakerMemberId === currentMemberId;
  const isTieVoteLocked = isTieActive && (isTieSpinning || !isTieBreaker);
  const voteDisabled = isVoting || isTieVoteLocked || reveal !== null;
  const isWaitingForOthers =
    !isSoloMode && selectedItemId !== null && !isVoting && !reveal;
  const [waitingDotCount, setWaitingDotCount] = useState(1);

  useEffect(() => {
    if (!isWaitingForOthers) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setWaitingDotCount((count) => (count % 3) + 1);
    }, 450);

    return () => window.clearInterval(intervalId);
  }, [isWaitingForOthers]);

  return (
    <section className={`${ui.play} ${isSoloMode ? ui.soloPlay : ""}`}>
      <div className={ui.playHeading}>
        <div className={ui.playStatus}>
          <p className={ui.roundLabel}>
            <Trophy size={17} aria-hidden="true" /> {roundLabel}
          </p>
          {isWaitingForOthers && notice && !isTieActive && (
            <span className={ui.playHint} role="alert">{notice}</span>
          )}
          {isWaitingForOthers && !notice && (
            <span className={ui.playHint}>
              선택 완료 · 친구들을 기다리는 중{".".repeat(waitingDotCount)}
            </span>
          )}
          {!isWaitingForOthers && !isTieActive && !reveal && (
            <span className={ui.playHint}>
              {isVoting
                ? "선택을 전달하고 있어요"
                : isSoloMode && selectedItemId !== null
                  ? "다음 대결을 준비하고 있어요"
                  : "마음에 드는 사진을 눌러주세요"}
            </span>
          )}
        </div>
        {notice && !isWaitingForOthers && !isTieActive && (
          <p className="mt-2 rounded-2xl bg-[#f1f6f9] px-3 py-2 text-[13px] leading-[1.4] tracking-[-0.12px] text-[#27729b]">
            {notice}
          </p>
        )}
      </div>

      <div className={ui.matchArena}>
        <VoteCard
          key={`${match.id}:${match.item_a.id}`}
          playerCount={players.length}
          currentMemberId={currentMemberId}
          inert={Boolean(reveal)}
          disabled={voteDisabled || selectedItemId === match.item_a_id}
          item={match.item_a}
          onSelect={() => onVote(match.item_a_id)}
          selected={selectedItemId === match.item_a_id}
          stamps={voteStamps.filter(
            (stamp) => stamp.selectItemId === match.item_a_id,
          )}
        />
        <VoteCard
          key={`${match.id}:${match.item_b.id}`}
          playerCount={players.length}
          currentMemberId={currentMemberId}
          inert={Boolean(reveal)}
          disabled={voteDisabled || selectedItemId === match.item_b_id}
          item={match.item_b}
          onSelect={() => onVote(match.item_b_id)}
          selected={selectedItemId === match.item_b_id}
          stamps={voteStamps.filter(
            (stamp) => stamp.selectItemId === match.item_b_id,
          )}
        />
        {!isTieActive && (
          <span className={ui.versus} aria-hidden="true">
            VS
          </span>
        )}
        {reveal && (
          <WinnerReveal
            key={`${reveal.match.id}-${reveal.winnerId}`}
            reveal={reveal}
            holdWinner={finalReveal || (isSoloMode && match.id === reveal.match.id)}
          />
        )}
        {isTieActive && !reveal && (
          <TieBreakerOverlay
            currentMemberId={currentMemberId}
            phase={tiePhase}
            players={players}
            tieBreakerMemberId={tieBreakerMemberId}
          />
        )}
      </div>

      {!isSoloMode && (
        <div className={ui.playChat}>
          <ChatPanel
            currentMemberId={currentMemberId}
            messages={messages}
            onSend={onSendChat}
            players={players}
          />
        </div>
      )}
    </section>
  );
}

// 다음 카드는 아래에서 바로 로드한다. 이전 두 후보를 한 겹으로 걷어내야 패자가 다시 비치지 않는다.
function WinnerReveal({ reveal, holdWinner }: { reveal: MatchReveal; holdWinner: boolean }) {
  const fromRight = reveal.winnerId === reveal.match.item_b_id;
  const winner = fromRight ? reveal.match.item_b : reveal.match.item_a;
  const loser = fromRight ? reveal.match.item_a : reveal.match.item_b;
  return (
    <div className={`${ui.revealLayer} ${fromRight ? ui.winnerFromRight : ""} ${holdWinner ? ui.finalReveal : ""}`}
      role="status" aria-label={`${winner.name} 승리`}>
      <div className={ui.outgoingCard} aria-hidden="true">
        <MediaPreview src={loser.image_url} alt="" className={ui.votePreview} eager voteImage />
        <div className={ui.voteCaption}><strong className={ui.voteName}>{loser.name}</strong></div>
      </div>
      <div className={ui.winnerReveal}>
        <MediaPreview src={winner.image_url} alt="" className={ui.votePreview} eager voteImage />
        <div className={ui.revealCaption}>
          <span><Trophy size={16} aria-hidden="true" /> 승리</span>
          <strong>{winner.name}</strong>
        </div>
      </div>
    </div>
  );
}

function VoteCard({
  playerCount,
  currentMemberId,
  disabled,
  inert,
  item,
  onSelect,
  selected,
  stamps,
}: {
  playerCount: number;
  currentMemberId: number | null;
  disabled: boolean;
  inert: boolean;
  item: WorldcupItemResponse;
  onSelect: () => void;
  selected: boolean;
  stamps: VoteStamp[];
}) {
  // 대진별로 새 카드를 만들 때 크기를 고정해 참가 인원이나 득표수가 변해도 도장이 흔들리지 않는다.
  const [avatarSize] = useState(() => playerCount <= 2 ? 60 : playerCount <= 4 ? 48 : 40);
  const [playingItemId, setPlayingItemId] = useState<number | null>(null);
  const isPlaying = playingItemId === item.id;

  function handleSelect() {
    if (!disabled) {
      onSelect();
    }
  }

  return (
    <div inert={inert} className={ui.voteCard}>
      <MediaPreview
        alt={`${item.name} 후보 이미지`}
        className={`${ui.votePreview} ${isPlaying ? ui.votePlaying : ""}`}
        fit="cover"
        eager
        isPlaying={isPlaying}
        onPlay={() => setPlayingItemId(item.id)}
        playControl="corner"
        src={item.image_url}
        voteImage
      />
      <button
        className={ui.voteTarget}
        type="button"
        aria-label={`${item.name} ${selected ? "선택함" : "선택"}`}
        aria-pressed={selected}
        disabled={disabled}
        onClick={handleSelect}
      >
        <span className={ui.voteCaption}>
          <span className={ui.voteTitle}>
            <span className={ui.voteName} title={item.name}>{item.name}</span>
            {selected && (
              <span className={ui.selectedBadge}><Check size={14} aria-hidden="true" /> 내 선택</span>
            )}
          </span>
          {isPlaying && !selected && <span className={ui.videoVoteHint}>이 후보 선택</span>}
        </span>
      </button>
      <VoteStampLayer stamps={stamps} avatarSize={avatarSize} currentMemberId={currentMemberId} />
    </div>
  );
}

function TieBreakerOverlay({
  currentMemberId,
  phase,
  players,
  tieBreakerMemberId,
}: {
  currentMemberId: number | null;
  phase: TiePhase;
  players: Player[];
  tieBreakerMemberId: number;
}) {
  const [rouletteIndex, setRouletteIndex] = useState(0);
  const roulettePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [
            {
              id: tieBreakerMemberId,
              name: "참가자",
              avatar: getAvatarForName(String(tieBreakerMemberId)),
            },
          ],
    [players, tieBreakerMemberId],
  );
  const targetPlayer =
    roulettePlayers.find((player) => player.id === tieBreakerMemberId) ??
    roulettePlayers[0];

  useEffect(() => {
    if (phase !== "spinning") {
      return;
    }

    const intervalId = window.setInterval(() => {
      setRouletteIndex((index) => (index + 1) % roulettePlayers.length);
    }, 90);

    return () => window.clearInterval(intervalId);
  }, [phase, roulettePlayers, tieBreakerMemberId]);

  const displayPlayer =
    phase !== "spinning"
      ? targetPlayer
      : roulettePlayers[rouletteIndex % roulettePlayers.length];
  const isCurrentUserTurn =
    phase !== "spinning" && tieBreakerMemberId === currentMemberId;
  const isCompactBannerVisible = phase === "revealed" || isCurrentUserTurn;
  const headline =
    phase === "spinning" ? "동점입니다!" : `${displayPlayer.name}님`;
  const description =
    phase === "spinning"
      ? "결정권자를 고르는 중입니다"
      : isCurrentUserTurn
        ? "결과를 정해주세요!"
        : `${displayPlayer.name}님이 결과를 정하고 있어요`;

  if (isCompactBannerVisible) {
    const compactDescription = isCurrentUserTurn
      ? "아래 두 후보 중 하나를 선택하세요."
      : null;

    return (
      <div className="pointer-events-none absolute inset-x-3 top-3 z-40 flex justify-center md:top-5">
        <div className="tie-winner-pop flex w-full max-w-[420px] items-center gap-3 rounded-[18px] border border-[#c9e1ee] bg-white/95 px-4 py-3 text-left text-[#25343e] backdrop-blur-md">
          <Image
            alt={`${displayPlayer.name} 아바타`}
            className="size-12 shrink-0 rounded-full border border-white/20 bg-white object-cover"
            height={48}
            src={displayPlayer.avatar}
            unoptimized
            width={48}
          />
          <div className="min-w-0">
            <p className="truncate text-[17px] font-semibold leading-[1.24] tracking-[-0.374px]">
              {isCurrentUserTurn
                ? `${displayPlayer.name}님, 결과를 정해주세요!`
                : `${displayPlayer.name}님이 결과를 정하고 있어요`}
            </p>
            {compactDescription && (
              <p className="mt-1 text-[13px] font-normal leading-[1.35] tracking-[-0.12px] text-[#63727c]">
                {compactDescription}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/72 px-4 text-center text-white backdrop-blur-md">
      <div className="w-full max-w-[360px]">
        <p className="text-[34px] font-semibold leading-[1.07] tracking-[-0.28px] md:text-[40px]">
          {headline}
        </p>
        <div
          key={`${phase}-${displayPlayer.id}-${rouletteIndex}`}
          className={`mx-auto mt-6 grid size-[118px] place-items-center rounded-full border border-white/20 bg-white shadow-[rgba(0,0,0,0.22)_3px_5px_30px_0] md:size-[140px] ${
            phase === "decided" ? "tie-winner-pop" : "tie-slot-pop"
          }`}
        >
          <Image
            alt={`${displayPlayer.name} 아바타`}
            className="size-[104px] rounded-full object-cover md:size-[124px]"
            height={124}
            src={displayPlayer.avatar}
            unoptimized
            width={124}
          />
        </div>
        <p className="mt-4 truncate text-[21px] font-semibold leading-[1.19] tracking-[-0.12px]">
          {displayPlayer.name}
        </p>
        <p className="mx-auto mt-2 max-w-[280px] text-[17px] font-normal leading-[1.47] tracking-[-0.374px] text-[#cccccc]">
          {description}
        </p>
      </div>
    </div>
  );
}

function ChatPanel({
  currentMemberId,
  messages,
  onSend,
  players,
}: {
  currentMemberId: number | null;
  messages: ChatMessage[];
  onSend: (message: string) => void;
  players: Player[];
}) {
  const [message, setMessage] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const followsLatestRef = useRef(true);
  const previousLastMessageKeyRef = useRef<string | null>(null);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const chatGroups = messages.reduce<
    Array<{ memberId: number; messages: ChatMessage[] }>
  >((groups, chat) => {
    const memberId = Number(chat.memberId);
    const lastGroup = groups.at(-1);

    if (lastGroup?.memberId === memberId) {
      lastGroup.messages.push(chat);
    } else {
      groups.push({ memberId, messages: [chat] });
    }

    return groups;
  }, []);

  useEffect(() => {
    // Measure after layout, using the reader's position before messages arrived.
    const frame = window.requestAnimationFrame(() => {
      const scrollArea = scrollRef.current;
      if (!scrollArea) return;
      const lastMessage = messages.at(-1);
      const lastMessageKey = lastMessage
        ? lastMessage.localId ?? JSON.stringify([lastMessage.memberId, lastMessage.createdAt, lastMessage.message])
        : null;

      if (followsLatestRef.current) {
        scrollArea.scrollTo({
          top: scrollArea.scrollHeight,
          behavior: "instant",
        });
        setHasNewMessages(false);
      } else if (lastMessageKey !== previousLastMessageKeyRef.current) {
        setHasNewMessages(true);
      }
      previousLastMessageKeyRef.current = lastMessageKey;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [messages]);

  function handleChatScroll() {
    const scrollArea = scrollRef.current;
    if (!scrollArea) return;

    const isNearBottom =
      scrollArea.scrollHeight - scrollArea.scrollTop - scrollArea.clientHeight <
      40;
    followsLatestRef.current = isNearBottom;
    if (isNearBottom) setHasNewMessages(false);
  }

  function scrollToLatest() {
    const scrollArea = scrollRef.current;
    if (!scrollArea) return;

    followsLatestRef.current = true;
    setHasNewMessages(false);
    scrollArea.scrollTo({
      top: scrollArea.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      return;
    }

    followsLatestRef.current = true;
    setHasNewMessages(false);
    onSend(trimmedMessage);
    setMessage("");
  }

  return (
    <section
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-[16px] border border-[#e2e9ed] bg-white"
      aria-label="실시간 채팅"
    >
      <div className={ui.chatHeader}>
        <span>
          <MessageCircle size={15} aria-hidden="true" /> 실시간 채팅
        </span>
        <small>{players.length}명 참여 중</small>
      </div>
      <div className={ui.chatBody}>
        <div
          ref={scrollRef}
          className={ui.chatMessages}
          onScroll={handleChatScroll}
          role="region"
          aria-label="채팅 내역"
          tabIndex={0}
        >
          {chatGroups.length === 0 && (
            <div className={ui.chatEmpty}>
              <MessageCircle size={24} strokeWidth={1.5} aria-hidden="true" />
              <p>친구들과 가볍게 인사를 나눠보세요.</p>
            </div>
          )}
          {chatGroups.map((group, groupIndex) => {
            const isOwnGroup =
              currentMemberId !== null &&
              Number(currentMemberId) === group.memberId;
            const player = players.find(
              (currentPlayer) => Number(currentPlayer.id) === group.memberId,
            );
            const lastMessage = group.messages.at(-1);

            return (
              <div
                key={group.messages[0]?.localId ?? `${group.memberId}-${group.messages[0]?.createdAt ?? groupIndex}`}
                className={`mt-3 flex items-start gap-2 first:mt-0 ${
                  isOwnGroup ? "justify-end" : ""
                }`}
              >
                <Image
                  alt={`${player?.name ?? "참가자"} 아바타`}
                  className={`${isOwnGroup ? "hidden " : ""}size-8 shrink-0 rounded-full border border-[#e2e9ed] bg-white`}
                  height={32}
                  src={
                    player?.avatar ?? getAvatarForName(String(group.memberId))
                  }
                  unoptimized
                  width={32}
                />
                <div
                  className={`flex min-w-0 flex-col ${isOwnGroup ? "max-w-[90%] items-end" : "max-w-[calc(100%-40px)] items-start"}`}
                >
                  {!isOwnGroup && (
                    <div className="mb-1 flex max-w-full items-center gap-2">
                      <span className="min-w-0 max-w-[120px] truncate text-[12px] font-normal leading-none tracking-[-0.12px] text-[#425563] md:max-w-[160px] md:text-[13px]">
                        {player?.name ?? "참가자"}
                      </span>
                      {lastMessage && (
                        <time className="shrink-0 text-[10px] leading-[1.3] tracking-[-0.08px] text-[#63727c] md:text-[11px]">
                          {formatChatTime(lastMessage.createdAt)}
                        </time>
                      )}
                    </div>
                  )}
                  <div
                    className={`flex max-w-full flex-col gap-1 ${isOwnGroup ? "items-end" : "items-start"}`}
                  >
                    {group.messages.map((chat, messageIndex) => {
                      const isFirstInGroup = messageIndex === 0;
                      const isLastInGroup =
                        messageIndex === group.messages.length - 1;

                      return (
                        <div
                          key={chat.localId ?? `${chat.memberId}-${chat.createdAt}-${messageIndex}`}
                          className={`flex max-w-full items-end gap-1.5 ${
                            isOwnGroup ? "justify-end" : "justify-start"
                          }`}
                        >
                          {isOwnGroup && (isLastInGroup || chat.delivery === "unconfirmed") && (
                            <span className="shrink-0 pb-0.5 text-[10px] leading-[1.3] tracking-[-0.08px] text-[#63727c] md:text-[11px]">
                              {chat.delivery === "unconfirmed" ? (
                                <span role="status">전송 확인 지연</span>
                              ) : (
                                <time dateTime={chat.createdAt}>{formatChatTime(chat.createdAt)}</time>
                              )}
                            </span>
                          )}
                          <p
                            className={`w-fit min-w-0 max-w-full whitespace-pre-wrap break-words px-3 py-2 text-[15px] font-normal leading-[1.47] tracking-[-0.374px] md:py-2.5 md:text-[16px] ${
                              isOwnGroup
                                ? `bg-[#dceef7] text-[#245a7a] ${
                                    isFirstInGroup
                                      ? "rounded-tr-[18px]"
                                      : "rounded-tr-[8px]"
                                  } ${
                                    isLastInGroup
                                      ? "rounded-br-[18px]"
                                      : "rounded-br-[8px]"
                                  } rounded-l-[18px]`
                                : `border border-[#edf1f4] bg-white text-[#25343e] shadow-sm ${
                                    isFirstInGroup
                                      ? "rounded-tl-[18px]"
                                      : "rounded-tl-[8px]"
                                  } ${
                                    isLastInGroup
                                      ? "rounded-bl-[18px]"
                                      : "rounded-bl-[8px]"
                                  } rounded-r-[18px]`
                            }`}
                          >
                            {chat.message}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {hasNewMessages && (
          <button
            className={ui.chatLatest}
            type="button"
            onClick={scrollToLatest}
          >
            <ArrowDown size={14} aria-hidden="true" /> 새 메시지
          </button>
        )}
      </div>
      <form
        className="flex h-16 shrink-0 items-center gap-2 border-t border-[#edf1f4] bg-[#f1f6f9]/90 px-3 py-2 backdrop-blur-xl md:h-[72px] md:px-4 md:py-3"
        onSubmit={handleSubmit}
      >
        <input
          className="h-11 min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 text-[17px] font-normal leading-[1.47] tracking-[-0.374px] text-[#25343e] outline-none placeholder:text-[#63727c] focus:border-[#27729b] focus:ring-4 focus:ring-[#27729b]/10 md:h-12"
          maxLength={120}
          aria-label="채팅 메시지"
          placeholder="메시지 보내기"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <button
          aria-label="채팅 보내기"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-[#dceef7] text-[#245a7a] active:scale-95 disabled:bg-[#dce5eb] disabled:text-[#63727c] md:size-12"
          type="submit"
          disabled={message.trim().length === 0}
        >
          <Send className="size-4" />
        </button>
      </form>
    </section>
  );
}

function formatChatTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function VoteStampLayer({ stamps, avatarSize, currentMemberId }: {
  stamps: VoteStamp[];
  avatarSize: number;
  currentMemberId: number | null;
}) {
  if (stamps.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {stamps.map((stamp) => (
        <div
          key={stamp.memberId}
          className={ui.voteStamp}
          style={{
            left: `${stamp.x}%`,
            top: `${stamp.y}%`,
            rotate: `${stamp.rotate}deg`,
          }}
        >
          <div className="rounded-full border-[3px] border-[#27729b] bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
            <Image
              alt={`${stamp.name} 투표 도장`}
              className="block rounded-full"
              height={avatarSize}
              src={stamp.avatar}
              unoptimized
              width={avatarSize}
            />
          </div>
          <span className={ui.stampLabel}>
            {stamp.memberId === currentMemberId && <b>나</b>}
            <span className="truncate">{stamp.name}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function ResultView({
  actionLabel = "로비로",
  entering = false,
  match,
  onBackToLobby,
  winnerId,
}: {
  actionLabel?: string;
  entering?: boolean;
  match: MatchResponse | null;
  onBackToLobby: () => void;
  winnerId: number | null;
}) {
  const winner =
    match?.item_a_id === winnerId
      ? match.item_a
      : match?.item_b_id === winnerId
        ? match.item_b
        : null;

  return (
    <section className={`${ui.result} ${entering ? ui.resultEntering : ""}`} inert={entering}>
      <header className={ui.resultHeading}>
        <p className={`${ui.resultBadge} ${winner && !entering ? ui.championBadge : ""}`}>
          <span className={ui.trophyMark} aria-hidden="true">
            <Trophy size={18} />
            {winner && [0, 60, 120, 180, 240, 300].map((angle) => (
              <i key={angle} className={ui.goldSpark} style={{ rotate: `${angle}deg` }} />
            ))}
          </span>
          {winner ? "최종 우승" : "최종 결과"}
        </p>
        <h1>{winner?.name ?? "우승자 확인 중"}</h1>
      </header>
      <div className={ui.resultCard}>
        {winner ? (
          <MediaPreview
            alt={`${winner.name} 우승 이미지`}
            className={ui.resultImage}
            eager
            loadOriginal
            src={winner.image_url}
            voteImage
          />
        ) : (
          <p className={ui.empty} role="status">
            결과 정보를 불러오는 중입니다.
          </p>
        )}
      </div>
      <button
        className={`${ui.primary} ${ui.resultAction}`}
        type="button"
        onClick={onBackToLobby}
      >
        {actionLabel}
      </button>
    </section>
  );
}
