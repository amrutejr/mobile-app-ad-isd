// utils/chatApi.js — Remote REST API + Demo Mode fallback (with dummyjson remote fetch)
import {
  loadCachedChats,
  loadCachedMessages,
  saveCachedChats,
  saveCachedMessages,
} from "./storage";

const DEMO_GREETINGS = [
  "Hey! Are we still on for the React Native review?",
  "Can you share the updated Expo Go build link?",
  "Just pushed the navigation changes, take a look.",
  "How is the AsyncStorage persistence working on Android?",
  "Let me know once you test the camera preview!",
  "Did you check the notification deep-link flow?",
];

export const DEMO_REPLIES = [
  "Got it! 👍",
  "Sounds good to me.",
  "Nice, looks super clean on Android!",
  "Let me check and get back to you.",
  "Awesome, thanks for sharing!",
  "Can we test this together after class?",
];

function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export function formatNowTime() {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Fetches the chat list either from the configured local chat-server
 * or from the remote DummyJSON API (for Demo Mode) and caches to AsyncStorage.
 */
export async function fetchChats({ serverHost, demoMode }) {
  if (!demoMode) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`http://${serverHost}/chats`, { signal: controller.signal });
      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
      const data = await res.json();
      await saveCachedChats(data);
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  // Demo Mode: use cached chats if already seeded, otherwise fetch real contacts from DummyJSON
  const cached = await loadCachedChats();
  if (cached.length > 0) {
    return cached;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch("https://dummyjson.com/users?limit=12", { signal: controller.signal });
    if (!res.ok) throw new Error(`Remote API returned HTTP ${res.status}`);
    const json = await res.json();
    const users = json.users ?? [];

    const chats = users.map((u, idx) => {
      const fullName = `${u.firstName} ${u.lastName}`;
      const greeting = DEMO_GREETINGS[idx % DEMO_GREETINGS.length];
      return {
        id: u.id,
        name: fullName,
        avatar: initials(fullName),
        unreadCount: idx % 3 === 0 ? 1 : 0,
        lastMessage: greeting,
        lastTime: formatNowTime(),
        lastSender: u.firstName,
      };
    });

    await saveCachedChats(chats);

    // Seed initial message for each demo chat
    await Promise.all(
      chats.map((c) =>
        saveCachedMessages(c.id, [
          {
            id: c.id * 1000 + 1,
            sender: c.name.split(" ")[0],
            text: c.lastMessage,
            time: c.lastTime,
            status: "delivered",
          },
        ])
      )
    );

    return chats;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchChatMessages({ chatId, serverHost, demoMode }) {
  if (!demoMode) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`http://${serverHost}/chats/${chatId}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
      const chat = await res.json();
      const messages = chat.messages ?? [];
      await saveCachedMessages(chatId, messages);
      return messages;
    } finally {
      clearTimeout(timer);
    }
  }

  return loadCachedMessages(chatId);
}

export async function markChatAsRead({ chatId, serverHost, demoMode }) {
  if (!demoMode) {
    fetch(`http://${serverHost}/chats/${chatId}/read`, { method: "POST" }).catch(() => {});
    return;
  }

  const cached = await loadCachedChats();
  const updated = cached.map((c) =>
    Number(c.id) === Number(chatId) ? { ...c, unreadCount: 0 } : c
  );
  await saveCachedChats(updated);
}

export async function updateDemoChatLastMessage(chatId, message) {
  const cached = await loadCachedChats();
  const preview = message.imageUri
    ? message.text
      ? `📷 ${message.text}`
      : "📷 Photo"
    : message.text;

  const updated = cached.map((c) =>
    Number(c.id) === Number(chatId)
      ? {
          ...c,
          lastMessage: preview,
          lastTime: message.time,
          lastSender: message.sender,
          unreadCount: 0,
        }
      : c
  );
  await saveCachedChats(updated);
}
