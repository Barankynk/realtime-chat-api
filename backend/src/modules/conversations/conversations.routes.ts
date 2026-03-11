import { Router } from "express";
import {
  createPrivateConversation,
  getConversations,
} from "./conversations.controller.js";

const conversationsRouter = Router();

conversationsRouter.get("/", getConversations);
conversationsRouter.post("/private", createPrivateConversation);

export default conversationsRouter;
