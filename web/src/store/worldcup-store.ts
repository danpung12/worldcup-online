"use client";

import { create } from "zustand";
import { mockGames, type WorldcupGame } from "@/lib/worldcup";

export type AppView = "home" | "create" | "profile" | "lobby" | "play" | "result" | "ranking";

export type Player = {
  id: number;
  name: string;
  avatar: string;
  isHost?: boolean;
};

type WorldcupUiState = {
  catalogReturn: { query: string; sort: "popular" | "latest"; gameId: number; offset: number } | null;
  view: AppView;
  selectedGameId: number;
  roomCode: string | null;
  roomGameId: number | undefined;
  players: Player[];
  setView: (view: AppView) => void;
  selectGame: (gameId: number, view?: AppView) => void;
  enterLobby: (roomCode: string, players: Player[], gameId: number | undefined) => void;
  setRoomContext: (roomCode: string, players: Player[]) => void;
  setPlayers: (players: Player[]) => void;
  selectedGame: () => WorldcupGame;
};

export const useWorldcupStore = create<WorldcupUiState>((set, get) => ({
  catalogReturn: null,
  view: "home",
  selectedGameId: mockGames[0].id,
  roomCode: null,
  roomGameId: undefined,
  players: [],
  setView: (view) => set({ view }),
  selectGame: (selectedGameId, view = "profile") => set({ selectedGameId, view }),
  // 대기실 첫 화면부터 해당 방의 월드컵을 표시하도록 입장 정보를 함께 저장한다.
  enterLobby: (roomCode, players, roomGameId) =>
    set((state) => ({
      roomCode,
      roomGameId,
      selectedGameId: roomGameId ?? state.selectedGameId,
      players,
      view: "lobby",
    })),
  setRoomContext: (roomCode, players) => set({ roomCode, players, roomGameId: undefined }),
  setPlayers: (players) => set({ players }),
  selectedGame: () =>
    mockGames.find((game) => game.id === get().selectedGameId) ?? mockGames[0],
}));
