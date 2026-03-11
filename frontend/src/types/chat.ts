export type User = {
  id: string;
  username: string;
  createdAt: string;
  updatedAt: string;
};

export type Conversation = {
  id: string;
  type: "PUBLIC" | "PRIVATE";
  name: string | null;
  createdAt: string;
  lastMessage?: {
    id: string;
    content: string;
    createdAt: string;
  } | null;
};

export type ConversationParticipant = {
  id: string;
  userId: string;
  joinedAt: string;
  user: {
    id: string;
    username: string;
  };
};

export type PrivateConversation = Conversation & {
  participants: ConversationParticipant[];
};

export type Message = {
  id: string;
  content: string;
  createdAt: string;
  conversationId: string;
  sender: {
    id: string;
    username: string;
  };
};
