import type { Socket } from "socket.io";

type TypingPayload = {
  conversationId: string;
  userId: string;
  username: string;
};

const SOCKET_EVENTS = {
  typingStart: "typing:start",
  typingStop: "typing:stop",
  typingUpdate: "typing:update",
} as const;

export function registerTypingHandlers(socket: Socket): void {
  socket.on(SOCKET_EVENTS.typingStart, (payload: TypingPayload) => {
    const conversationId = payload?.conversationId?.trim();
    const userId = payload?.userId?.trim();
    const username = payload?.username?.trim();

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
    const userId = payload?.userId?.trim();
    const username = payload?.username?.trim();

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
