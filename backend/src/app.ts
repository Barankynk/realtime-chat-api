import express from "express";
import cors from "cors";
import { config } from "./config/index.js";
import { logger, requireAuth } from "./middleware/index.js";
import authRouter from "./modules/auth/auth.routes.js";
import conversationsRouter from "./modules/conversations/conversations.routes.js";
import messagesRouter from "./modules/messages/messages.routes.js";
import usersRouter from "./modules/users/users.routes.js";

const app = express();

app.use(
  cors({
    origin: config.corsOrigins,
  })
);
app.use(express.json());
app.use(logger);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", message: "Server is running" });
});

app.use("/auth", authRouter);
app.use("/users", requireAuth, usersRouter);
app.use("/conversations", requireAuth, conversationsRouter);
app.use("/conversations", requireAuth, messagesRouter);
app.use("/messages", requireAuth, messagesRouter);

export default app;
