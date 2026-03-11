import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";

let socket: Socket | null = null;
let socketUserId: string | null = null;

export function getSocket(userId?: string): Socket {
  const normalizedUserId = userId?.trim();

  if (!socket || (normalizedUserId && socketUserId !== normalizedUserId)) {
    if (socket) {
      socket.disconnect();
    }

    socket = io(API_BASE_URL, {
      autoConnect: true,
      transports: ["websocket"],
      query: normalizedUserId ? { userId: normalizedUserId } : undefined,
    });
    socketUserId = normalizedUserId ?? null;
  }

  return socket;
}
