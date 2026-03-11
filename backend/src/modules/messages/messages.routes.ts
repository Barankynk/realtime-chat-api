import { Router } from "express";
import { getMessagesByConversation } from "./messages.controller.js";

const messagesRouter = Router();

messagesRouter.get("/:id/messages", getMessagesByConversation);
messagesRouter.get("/:conversationId", getMessagesByConversation);

export default messagesRouter;
