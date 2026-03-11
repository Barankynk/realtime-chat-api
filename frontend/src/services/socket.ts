import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";

let socket: Socket | null = null;
let socketToken: string | null = null;

export function getSocket(token?: string): Socket {
  const normalizedToken = token?.trim();

  if (!socket || (normalizedToken && socketToken !== normalizedToken)) {
    if (socket) {
      socket.disconnect();
    }

    socket = io(API_BASE_URL, {
      autoConnect: true,
      transports: ["websocket"],
      auth: normalizedToken ? { token: normalizedToken } : undefined,
    });
    socketToken = normalizedToken ?? null;
  }

  return socket;
}
