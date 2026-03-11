import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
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

  io.on("connection", (socket) => {
    registerPresenceHandlers(io, socket);
    registerConversationHandlers(socket);
    registerMessageHandlers(io, socket);
    registerTypingHandlers(socket);
  });

  return io;
}
