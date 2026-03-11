import type { Server, Socket } from "socket.io";
import { prisma } from "../../shared/index.js";

type SendMessagePayload = {
  conversationId: string;
  senderId: string;
  content: string;
};

const SOCKET_EVENTS = {
  messageSend: "message:send",
  messageNew: "message:new",
} as const;

export function registerMessageHandlers(io: Server, socket: Socket): void {
  socket.on(SOCKET_EVENTS.messageSend, async (payload: SendMessagePayload) => {
    const conversationId = payload?.conversationId?.trim();
    const senderId = payload?.senderId?.trim();
    const content = payload?.content?.trim();

    if (!conversationId || !senderId || !content) {
      return;
    }

    try {
      const message = await prisma.message.create({
        data: {
          conversationId,
          senderId,
          content,
        },
        select: {
          id: true,
          content: true,
          createdAt: true,
          sender: {
            select: {
              id: true,
              username: true,
            },
          },
          conversationId: true,
        },
      });

      io.to(conversationId).emit(SOCKET_EVENTS.messageNew, message);
    } catch {
      // Keep socket handler minimal for now; auth/validation comes later.
    }
  });
}
