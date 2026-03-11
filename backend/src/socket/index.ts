import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { verifyAuthToken } from "../modules/auth/auth.token.js";
import { registerConversationHandlers } from "./handlers/conversation.handler.js";
import { registerMessageHandlers } from "./handlers/message.handler.js";
import { registerPresenceHandlers } from "./handlers/presence.handler.js";
import { registerTypingHandlers } from "./handlers/typing.handler.js";

export function setupSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  io.use((socket, next) => {
    const authToken =
      typeof socket.handshake.auth.token === "string"
        ? socket.handshake.auth.token
        : undefined;
    const queryToken =
      typeof socket.handshake.query.token === "string"
        ? socket.handshake.query.token
        : undefined;
    const token = (authToken ?? queryToken ?? "").trim();

    if (!token) {
      next(new Error("Unauthorized"));
      return;
    }

    const payload = verifyAuthToken(token);
    if (!payload) {
      next(new Error("Unauthorized"));
      return;
    }

    socket.data.userId = payload.userId;
    socket.data.username = payload.username;
    next();
  });

  io.on("connection", (socket) => {
    registerPresenceHandlers(io, socket);
    registerConversationHandlers(socket);
    registerMessageHandlers(io, socket);
    registerTypingHandlers(socket);
  });

  return io;
}
