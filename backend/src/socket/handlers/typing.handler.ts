import type { Socket } from "socket.io";

type TypingPayload = {
  conversationId: string;
};

const SOCKET_EVENTS = {
  typingStart: "typing:start",
  typingStop: "typing:stop",
  typingUpdate: "typing:update",
} as const;

export function registerTypingHandlers(socket: Socket): void {
  socket.on(SOCKET_EVENTS.typingStart, (payload: TypingPayload) => {
    const conversationId = payload?.conversationId?.trim();
    const userId = String(socket.data.userId ?? "").trim();
    const username = String(socket.data.username ?? "").trim();

    if (!conversationId || !userId || !username) {
      return;
    }

    socket.to(conversationId).emit(SOCKET_EVENTS.typingUpdate, {
      conversationId,
      userId,
      username,
      isTyping: true,
    });
  });

  socket.on(SOCKET_EVENTS.typingStop, (payload: TypingPayload) => {
    const conversationId = payload?.conversationId?.trim();
    const userId = String(socket.data.userId ?? "").trim();
    const username = String(socket.data.username ?? "").trim();

    if (!conversationId || !userId || !username) {
      return;
    }

    socket.to(conversationId).emit(SOCKET_EVENTS.typingUpdate, {
      conversationId,
      userId,
      username,
      isTyping: false,
    });
  });
}
