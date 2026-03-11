"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createPrivateConversation,
  getConversationMessages,
  getConversations,
  getUsers,
} from "@/services/api";
import { getSocket } from "@/services/socket";
import type {
  Conversation,
  ConversationParticipant,
  Message,
  User,
} from "@/types/chat";

const USER_STORAGE_KEY = "chat_user";

type UIConversation = Conversation & {
  participants?: ConversationParticipant[];
};

type PresenceUpdatePayload = {
  onlineUsers: string[];
};

type TypingUpdatePayload = {
  conversationId: string;
  userId: string;
  username: string;
  isTyping: boolean;
};

function getConversationTitle(conversation: UIConversation, currentUserId?: string): string {
  if (conversation.type === "PRIVATE" && conversation.participants && currentUserId) {
    const otherUser = conversation.participants.find(
      (participant) => participant.userId !== currentUserId
    );

    if (otherUser?.user.username) {
      return otherUser.user.username;
    }

    return "Private chat";
  }

  return conversation.name ?? "Untitled";
}

function getConversationPreview(conversation: UIConversation): string {
  return conversation.lastMessage?.content ?? "No messages yet";
}

function getConversationPreviewTime(conversation: UIConversation): string {
  if (!conversation.lastMessage?.createdAt) {
    return "";
  }

  return new Date(conversation.lastMessage.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [conversations, setConversations] = useState<UIConversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [messageInput, setMessageInput] = useState("");
  const [typingUser, setTypingUser] = useState<TypingUpdatePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const selectedConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === selectedConversationId) ?? null,
    [conversations, selectedConversationId]
  );
  const roomConversations = useMemo(
    () => conversations.filter((conversation) => conversation.type === "PUBLIC"),
    [conversations]
  );
  const directMessageConversations = useMemo(
    () => conversations.filter((conversation) => conversation.type === "PRIVATE"),
    [conversations]
  );

  useEffect(() => {
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    if (!rawUser) {
      router.push("/");
      return;
    }

    try {
      const parsedUser = JSON.parse(rawUser) as User;
      setUser(parsedUser);
    } catch {
      localStorage.removeItem(USER_STORAGE_KEY);
      router.push("/");
    }
  }, [router]);

  useEffect(() => {
    async function loadConversations() {
      try {
        const data = await getConversations();
        setConversations(data);
        if (data.length > 0) {
          setSelectedConversationId((current) => current ?? data[0].id);
        }
      } catch {
        setError("Conversation listesi yuklenemedi.");
      }
    }

    loadConversations();
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    const currentUserId = user.id;

    async function loadUsers() {
      try {
        const data = await getUsers();
        setUsers(data.filter((item) => item.id !== currentUserId));
      } catch {
        setError("Kullanici listesi yuklenemedi.");
      }
    }

    loadUsers();
  }, [user]);

  useEffect(() => {
    if (!user) {
      return;
    }

    const socket = getSocket(user.id);
    const handlePresenceUpdate = (payload: PresenceUpdatePayload) => {
      setOnlineUsers(payload.onlineUsers ?? []);
    };

    socket.on("presence:update", handlePresenceUpdate);

    return () => {
      socket.off("presence:update", handlePresenceUpdate);
    };
  }, [user]);

  useEffect(() => {
    if (!selectedConversationId || !user) {
      setMessages([]);
      setTypingUser(null);
      return;
    }

    const conversationId = selectedConversationId;

    async function loadMessages() {
      try {
        const data = await getConversationMessages(conversationId);
        setMessages(data);
      } catch {
        setError("Mesajlar yuklenemedi.");
      }
    }

    loadMessages();

    const socket = getSocket(user.id);
    socket.emit("conversation:join", { conversationId });

    const handleNewMessage = (incoming: Message) => {
      if (incoming.conversationId !== conversationId) {
        setUnreadCounts((previous) => ({
          ...previous,
          [incoming.conversationId]: (previous[incoming.conversationId] ?? 0) + 1,
        }));
        return;
      }

      setMessages((previous) => [...previous, incoming]);
    };

    const handleTypingUpdate = (payload: TypingUpdatePayload) => {
      if (payload.conversationId !== conversationId) {
        return;
      }

      if (!payload.isTyping) {
        setTypingUser((current) => (current?.userId === payload.userId ? null : current));
        return;
      }

      setTypingUser(payload);
    };

    socket.on("message:new", handleNewMessage);
    socket.on("typing:update", handleTypingUpdate);

    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("typing:update", handleTypingUpdate);
      setTypingUser(null);
    };
  }, [selectedConversationId, user]);

  function handleLogout() {
    localStorage.removeItem(USER_STORAGE_KEY);
    router.push("/");
  }

  function handleSelectConversation(conversationId: string) {
    if (user && selectedConversationId && isTypingRef.current) {
      const socket = getSocket(user.id);
      socket.emit("typing:stop", {
        conversationId: selectedConversationId,
        userId: user.id,
        username: user.username,
      });
      isTypingRef.current = false;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    setSelectedConversationId(conversationId);
    setUnreadCounts((previous) => ({
      ...previous,
      [conversationId]: 0,
    }));
    setMessageInput("");
    setTypingUser(null);
  }

  async function handleStartPrivateChat(targetUserId: string) {
    if (!user) {
      return;
    }

    setError(null);

    try {
      const conversation = await createPrivateConversation(user.id, targetUserId);

      setConversations((previous) => {
        const exists = previous.some((item) => item.id === conversation.id);
        if (exists) {
          return previous.map((item) =>
            item.id === conversation.id ? { ...item, ...conversation } : item
          );
        }
        return [conversation, ...previous];
      });

      setSelectedConversationId(conversation.id);
      setUnreadCounts((previous) => ({
        ...previous,
        [conversation.id]: 0,
      }));

      const socket = getSocket(user.id);
      socket.emit("conversation:join", { conversationId: conversation.id });

      const history = await getConversationMessages(conversation.id);
      setMessages(history);
      setMessageInput("");
    } catch {
      setError("Private chat olusturulamadi.");
    }
  }

  function handleSubmitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !selectedConversationId) {
      return;
    }

    const trimmedContent = messageInput.trim();
    if (!trimmedContent) {
      return;
    }

    const socket = getSocket(user.id);

    if (isTypingRef.current) {
      socket.emit("typing:stop", {
        conversationId: selectedConversationId,
        userId: user.id,
        username: user.username,
      });
      isTypingRef.current = false;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    socket.emit("message:send", {
      conversationId: selectedConversationId,
      senderId: user.id,
      content: trimmedContent,
    });

    setMessageInput("");
  }

  function handleMessageInputChange(value: string) {
    setMessageInput(value);

    if (!user || !selectedConversationId) {
      return;
    }

    const socket = getSocket(user.id);
    const isNowTyping = value.trim().length > 0;

    if (isNowTyping && !isTypingRef.current) {
      socket.emit("typing:start", {
        conversationId: selectedConversationId,
        userId: user.id,
        username: user.username,
      });
      isTypingRef.current = true;
    }

    if (!isNowTyping && isTypingRef.current) {
      socket.emit("typing:stop", {
        conversationId: selectedConversationId,
        userId: user.id,
        username: user.username,
      });
      isTypingRef.current = false;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (isNowTyping) {
      typingTimeoutRef.current = setTimeout(() => {
        if (!isTypingRef.current) {
          return;
        }

        socket.emit("typing:stop", {
          conversationId: selectedConversationId,
          userId: user.id,
          username: user.username,
        });
        isTypingRef.current = false;
      }, 1200);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto h-[calc(100vh-2rem)] md:h-[calc(100vh-3rem)] max-w-6xl bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-[320px_1fr]">
        <aside className="border-r border-slate-200 p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Chat</h2>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-600 hover:text-slate-900"
            >
              Cikis
            </button>
          </div>

          <p className="text-sm text-slate-500">
            {user ? `Aktif kullanici: ${user.username}` : "Kullanici yukleniyor..."}
          </p>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
              Conversations
            </h3>
            <div className="space-y-4 max-h-52 overflow-y-auto">
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
                  Rooms
                </h4>
                <div className="space-y-2">
                  {roomConversations.map((conversation) => {
                    const isActive = conversation.id === selectedConversationId;
                    const unreadCount = unreadCounts[conversation.id] ?? 0;
                    return (
                      <button
                        key={conversation.id}
                        onClick={() => handleSelectConversation(conversation.id)}
                        className={`w-full text-left px-3 py-2 rounded-md border ${
                          isActive
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium truncate">
                            {getConversationTitle(conversation, user?.id)}
                          </span>
                          {unreadCount > 0 ? (
                            <span className="h-5 min-w-5 px-1 rounded-full bg-emerald-500 text-white text-[11px] leading-5 text-center shrink-0">
                              {unreadCount}
                            </span>
                          ) : (
                            <span
                              className={`text-[11px] shrink-0 ${
                                isActive ? "text-slate-200" : "text-slate-400"
                              }`}
                            >
                              {getConversationPreviewTime(conversation)}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs mt-1 truncate ${
                            isActive ? "text-slate-200" : "text-slate-500"
                          }`}
                        >
                          {getConversationPreview(conversation)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
                  Direct Messages
                </h4>
                <div className="space-y-2">
                  {directMessageConversations.map((conversation) => {
                    const isActive = conversation.id === selectedConversationId;
                    const unreadCount = unreadCounts[conversation.id] ?? 0;
                    return (
                      <button
                        key={conversation.id}
                        onClick={() => handleSelectConversation(conversation.id)}
                        className={`w-full text-left px-3 py-2 rounded-md border ${
                          isActive
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium truncate">
                            {getConversationTitle(conversation, user?.id)}
                          </span>
                          {unreadCount > 0 ? (
                            <span className="h-5 min-w-5 px-1 rounded-full bg-emerald-500 text-white text-[11px] leading-5 text-center shrink-0">
                              {unreadCount}
                            </span>
                          ) : (
                            <span
                              className={`text-[11px] shrink-0 ${
                                isActive ? "text-slate-200" : "text-slate-400"
                              }`}
                            >
                              {getConversationPreviewTime(conversation)}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs mt-1 truncate ${
                            isActive ? "text-slate-200" : "text-slate-500"
                          }`}
                        >
                          {getConversationPreview(conversation)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
              Users
            </h3>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {users.map((targetUser) => (
                <button
                  key={targetUser.id}
                  onClick={() => handleStartPrivateChat(targetUser.id)}
                  className="w-full text-left px-3 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        onlineUsers.includes(targetUser.id)
                          ? "bg-green-500"
                          : "bg-slate-400"
                      }`}
                    />
                    <span>{targetUser.username}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section className="flex flex-col h-full">
          <header className="border-b border-slate-200 px-4 py-3">
            <h3 className="font-semibold text-slate-900">
              {selectedConversation
                ? getConversationTitle(selectedConversation, user?.id)
                : "Conversation sec"}
            </h3>
            {typingUser ? (
              <p className="text-xs text-slate-500 mt-1">{typingUser.username} is typing...</p>
            ) : null}
          </header>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-500">Bu odada henuz mesaj yok.</p>
            ) : (
              messages.map((message) => (
                <div key={message.id} className="rounded-md border border-slate-200 p-3">
                  <div className="text-xs text-slate-500 mb-1">
                    {message.sender.username} - {new Date(message.createdAt).toLocaleString()}
                  </div>
                  <p className="text-sm text-slate-900">{message.content}</p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmitMessage}
            className="border-t border-slate-200 p-3 flex gap-2"
          >
            <input
              value={messageInput}
              onChange={(event) => handleMessageInputChange(event.target.value)}
              placeholder="Mesaj yaz..."
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-slate-300"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 text-white px-4 py-2 font-medium"
            >
              Gonder
            </button>
          </form>

          {error ? <p className="px-4 pb-3 text-sm text-red-600">{error}</p> : null}
        </section>
      </div>
    </main>
  );
}
