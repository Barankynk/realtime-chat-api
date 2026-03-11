import type { Server, Socket } from "socket.io";

const SOCKET_EVENTS = {
  presenceUpdate: "presence:update",
} as const;

const onlineUsers = new Set<string>();

function emitPresence(io: Server): void {
  io.emit(SOCKET_EVENTS.presenceUpdate, {
    onlineUsers: Array.from(onlineUsers),
  });
}

export function registerPresenceHandlers(io: Server, socket: Socket): void {
  const rawUserId = socket.handshake.query.userId;
  const userId = typeof rawUserId === "string" ? rawUserId.trim() : "";

  if (!userId) {
    return;
  }

  onlineUsers.add(userId);
  emitPresence(io);

  socket.on("disconnect", () => {
    onlineUsers.delete(userId);
    emitPresence(io);
  });
}
