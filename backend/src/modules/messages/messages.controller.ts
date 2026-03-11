import type { Request, Response } from "express";
import { getConversationMessages } from "./messages.service.js";

type Params = {
  id?: string;
  conversationId?: string;
};

export async function getMessagesByConversation(
  req: Request<Params>,
  res: Response
) {
  try {
    const conversationId = req.params.id ?? req.params.conversationId;

    if (!conversationId) {
      return res.status(400).json({ message: "conversation id is required" });
    }

    const messages = await getConversationMessages(conversationId);
    return res.status(200).json(messages);
  } catch {
    return res.status(500).json({ message: "Internal server error" });
  }
}
