import { io, type Socket } from "socket.io-client";
import { apiBaseUrl, fetchWithAuthRefresh, socketBaseUrl } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";

type RoomMemberResponse = {
  avatar?: string | null;
  id: number;
  nickname: string;
  is_host: boolean;
};

type RoomResponse = {
  id: number;
  game_id?: number;
  room_code: string;
  member: RoomMemberResponse[];
};

type WorldcupItemResponse = {
  id: number;
  name: string;
  image_url: string;
};

type MatchResponse = {
  id: number;
  round_id: number;
  match_index: number;
  item_a_id: number;
  item_b_id: number;
  winner_id: number | null;
  item_a: WorldcupItemResponse;
  item_b: WorldcupItemResponse;
};

type GameUpdateResponse =
  | MatchResponse
  | { status: "winner"; winnerId: number }
  | {
      status: "voting";
      vote?: {
        memberId: number;
        selectItemId: number;
      };
    }
  | {
      status: "tie";
      match: MatchResponse;
      tieBreakerMemberId?: number;
      tieMembers?: number;
    }
  | {
      status: "nextMatch";
      match: MatchResponse;
      vote?: {
        memberId: number;
        selectItemId: number;
      };
    }
  | {
      winnerId: number;
      finished: true;
    };

type ChatResponse = {
  memberId: number;
  message: string;
  createdAt: string;
};

type CreateRoomAck = {
  message: string;
  roomCode: string;
  member?: RoomMemberResponse;
  room: RoomResponse;
};

type JoinRoomAck = {
  message: string;
  roomCode?: string;
  member: RoomMemberResponse;
  room: RoomResponse;
};

type RoomVoteResponse = {
  select_item_id: number;
};

type RoomStateResponse = {
  status: string;
  room: RoomResponse;
  member: RoomMemberResponse;
  match: MatchResponse | null;
  vote: RoomVoteResponse | null;
  tieVoteMemberId: number | null;
};

let socket: Socket | null = null;

export function getRoomSocket() {
  socket ??= io(socketBaseUrl, {
    autoConnect: false,
    transports: ["websocket", "polling"],
    withCredentials: true,
  });

  return socket;
}

// 로그인 회원은 방 생성 직전에 프록시에서 티켓을 받아 소켓 메시지에 담는다.
export async function createRoom(payload: {
  avatar: string;
  gameId: number;
  nickname: string;
}) {
  let ticket: string | undefined;
  if (useAuthStore.getState().isLoggedIn) {
    const response = await fetchWithAuthRefresh(`${apiBaseUrl}/auth/socket-ticket`, {
      method: "POST",
    });
    if (!response.ok) throw new Error("방 생성 티켓을 발급받지 못했습니다.");

    const body: { ticket?: unknown } | null = await response.json();
    if (typeof body?.ticket !== "string" || !body.ticket) {
      throw new Error("방 생성 티켓 응답이 올바르지 않습니다.");
    }
    ticket = body.ticket;
  }

  const activeSocket = getRoomSocket();

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  return activeSocket.timeout(5000).emitWithAck(
    "createRoom",
    ticket ? { ...payload, ticket } : payload,
  ) as Promise<CreateRoomAck>;
}

export async function joinRoom(payload: {
  avatar: string;
  roomCode: string;
  nickname: string;
}) {
  const activeSocket = getRoomSocket();

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  return activeSocket.timeout(5000).emitWithAck("joinRoom", payload) as Promise<JoinRoomAck>;
}

export function startGame(payload?: { roundSize?: number }) {
  const activeSocket = getRoomSocket();

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  activeSocket.emit("startGame", payload ?? {});
}

export async function vote(selectItemId: number) {
  const activeSocket = getRoomSocket();

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  return activeSocket.timeout(5000).emitWithAck("vote", {
    selectItemId,
  }) as Promise<GameUpdateResponse>;
}

export async function roomState(payload: { memberId: number; roomCode: string }) {
  const activeSocket = getRoomSocket();

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  return activeSocket.timeout(5000).emitWithAck("roomState", payload) as Promise<RoomStateResponse>;
}

export function sendChat(message: string) {
  const activeSocket = getRoomSocket();

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  activeSocket.emit("sendChat", { message });
}

export function onRoomUpdate(callback: (room: RoomResponse) => void) {
  const activeSocket = getRoomSocket();

  activeSocket.on("roomUpdate", callback);

  return () => {
    activeSocket.off("roomUpdate", callback);
  };
}

export function onGameUpdate(callback: (update: GameUpdateResponse) => void) {
  const activeSocket = getRoomSocket();

  activeSocket.on("gameUpdate", callback);

  return () => {
    activeSocket.off("gameUpdate", callback);
  };
}

export function onChatHistory(callback: (chats: ChatResponse[]) => void) {
  const activeSocket = getRoomSocket();

  activeSocket.on("chatHistory", callback);

  return () => {
    activeSocket.off("chatHistory", callback);
  };
}

export function onChatUpdate(callback: (chat: ChatResponse) => void) {
  const activeSocket = getRoomSocket();

  activeSocket.on("chatUpdate", callback);

  return () => {
    activeSocket.off("chatUpdate", callback);
  };
}

export function onSocketException(callback: (error: unknown) => void) {
  const activeSocket = getRoomSocket();

  activeSocket.on("exception", callback);

  return () => {
    activeSocket.off("exception", callback);
  };
}

export type {
  ChatResponse,
  GameUpdateResponse,
  MatchResponse,
  RoomStateResponse,
  RoomMemberResponse,
  RoomResponse,
  WorldcupItemResponse,
};
