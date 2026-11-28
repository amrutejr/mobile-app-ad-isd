// utils/storage.js — AsyncStorage wrapper using JSON.stringify / JSON.parse
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEYS = {
  SETTINGS: "@chat_app_settings_v1",
  DRAFTS: "@chat_app_drafts_v1",
  LAST_OPENED: "@chat_app_last_opened_v1",
  CACHED_CHATS: "@chat_app_cached_chats_v1",
  MESSAGES_PREFIX: "@chat_app_messages_v1_",
};

export const DEFAULT_SETTINGS = {
  displayName: "You",
  serverHost: "192.168.1.7:3001",
  demoMode: true,
  notificationsEnabled: true,
  simulateFailure: false,
};

async function readJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJson(key, value) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function loadSettings() {
  const saved = await readJson(KEYS.SETTINGS, null);
  return saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS;
}

export async function saveSettings(nextSettings) {
  await writeJson(KEYS.SETTINGS, nextSettings);
}

export async function loadDraft(chatId) {
  const drafts = await readJson(KEYS.DRAFTS, {});
  return drafts[String(chatId)] ?? "";
}

export async function saveDraft(chatId, text) {
  const drafts = await readJson(KEYS.DRAFTS, {});
  if (text && text.length > 0) {
    drafts[String(chatId)] = text;
  } else {
    delete drafts[String(chatId)];
  }
  await writeJson(KEYS.DRAFTS, drafts);
}

export async function loadAllDrafts() {
  return readJson(KEYS.DRAFTS, {});
}

export async function loadLastOpenedChat() {
  return readJson(KEYS.LAST_OPENED, null);
}

export async function saveLastOpenedChat(chat) {
  if (!chat) return;
  await writeJson(KEYS.LAST_OPENED, {
    chatId: chat.chatId,
    name: chat.name,
    avatar: chat.avatar,
    openedAt: new Date().toISOString(),
  });
}

export async function loadCachedChats() {
  return readJson(KEYS.CACHED_CHATS, []);
}

export async function saveCachedChats(chats) {
  await writeJson(KEYS.CACHED_CHATS, chats);
}

export async function loadCachedMessages(chatId) {
  return readJson(`${KEYS.MESSAGES_PREFIX}${chatId}`, []);
}

export async function saveCachedMessages(chatId, messages) {
  await writeJson(`${KEYS.MESSAGES_PREFIX}${chatId}`, messages);
}

export async function getStorageStats() {
  const allKeys = await AsyncStorage.getAllKeys();
  const appKeys = allKeys.filter((k) => k.startsWith("@chat_app_"));
  const drafts = await loadAllDrafts();
  const lastOpened = await loadLastOpenedChat();
  return {
    keyCount: appKeys.length,
    draftCount: Object.keys(drafts).length,
    lastOpenedName: lastOpened?.name ?? null,
  };
}

export async function clearAllStorage() {
  const allKeys = await AsyncStorage.getAllKeys();
  const appKeys = allKeys.filter((k) => k.startsWith("@chat_app_"));
  if (appKeys.length > 0) {
    await AsyncStorage.multiRemove(appKeys);
  }
}
