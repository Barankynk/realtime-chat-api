import type { Socket } from "socket.io";

type JoinConversationPayload = {
  conversationId: string;
};

const SOCKET_EVENTS = {
  conversationJoin: "conversation:join",
} as const;

export function registerConversationHandlers(socket: Socket): void {
  socket.on(SOCKET_EVENTS.conversationJoin, (payload: JoinConversationPayload) => {
    const conversationId = payload?.conversationId?.trim();
    if (!conversationId) {
      return;
    }

    socket.join(conversationId);
  });
}
