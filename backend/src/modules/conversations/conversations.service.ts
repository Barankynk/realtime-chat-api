import { prisma } from "../../shared/index.js";

const PUBLIC_TYPE = "PUBLIC" as const;
const PRIVATE_TYPE = "PRIVATE" as const;

const latestMessageSelect = {
  orderBy: { createdAt: "desc" as const },
  take: 1,
  select: {
    id: true,
    content: true,
    createdAt: true,
  },
};

function mapLastMessage<T extends { messages: Array<{ id: string; content: string; createdAt: Date }> }>(
  conversation: T
) {
  const [lastMessage] = conversation.messages;
  return {
    ...conversation,
    lastMessage: lastMessage ?? null,
    messages: undefined,
  };
}

export async function getPublicConversations() {
  const conversations = await prisma.conversation.findMany({
    where: { type: PUBLIC_TYPE },
    select: {
      id: true,
      type: true,
      name: true,
      createdAt: true,
      messages: latestMessageSelect,
    },
    orderBy: { createdAt: "asc" },
  });

  return conversations.map(mapLastMessage);
}

export async function findOrCreatePrivateConversation(
  currentUserId: string,
  targetUserId: string
) {
  const [currentUser, targetUser] = await Promise.all([
    prisma.user.findUnique({ where: { id: currentUserId }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true } }),
  ]);

  if (!currentUser || !targetUser) {
    return null;
  }

  const existingConversation = await prisma.conversation.findFirst({
    where: {
      type: PRIVATE_TYPE,
      AND: [
        { participants: { some: { userId: currentUserId } } },
        { participants: { some: { userId: targetUserId } } },
      ],
    },
    include: {
      participants: {
        select: {
          id: true,
          userId: true,
          joinedAt: true,
          user: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      },
      messages: latestMessageSelect,
    },
  });

  if (existingConversation) {
    return mapLastMessage(existingConversation);
  }

  const newConversation = await prisma.conversation.create({
    data: {
      type: PRIVATE_TYPE,
      participants: {
        create: [{ userId: currentUserId }, { userId: targetUserId }],
      },
    },
    include: {
      participants: {
        select: {
          id: true,
          userId: true,
          joinedAt: true,
          user: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      },
      messages: latestMessageSelect,
    },
  });

  return mapLastMessage(newConversation);
}
