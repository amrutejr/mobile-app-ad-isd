// db.js — SQLite persistence for chat server (chats + messages with media & deduplication)
import Database from "better-sqlite3";
import { readFileSync, existsSync } from "node:fs";

const DB_FILE = new URL("./chat.db", import.meta.url).pathname;
const SEED_FILE = new URL("./data/chats.json", import.meta.url).pathname;

export const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS chats (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL,
    avatar       TEXT,
    unread_count INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id    INTEGER NOT NULL REFERENCES chats(id),
    client_id  TEXT,
    sender     TEXT NOT NULL,
    text       TEXT NOT NULL DEFAULT '',
    image_uri  TEXT,
    status     TEXT NOT NULL DEFAULT 'delivered',
    time       TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_id
    ON messages(chat_id, client_id) WHERE client_id IS NOT NULL;
`);

export function seedIfEmpty() {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM chats").get();
  if (n > 0) return { seeded: false, chats: n };

  if (!existsSync(SEED_FILE)) {
    throw new Error(`Seed file not found: ${SEED_FILE}`);
  }
  const chats = JSON.parse(readFileSync(SEED_FILE, "utf8"));

  const insertChat = db.prepare(
    "INSERT INTO chats (id, name, avatar, unread_count) VALUES (@id, @name, @avatar, @unreadCount)"
  );
  const insertMsg = db.prepare(
    "INSERT INTO messages (chat_id, sender, text, status, time, created_at) VALUES (?, ?, ?, 'delivered', ?, ?)"
  );

  const seed = db.transaction((list) => {
    let t = Date.now() - list.length * 1000 * 60;
    for (const c of list) {
      insertChat.run({
        id: c.id,
        name: c.name,
        avatar: c.avatar ?? initials(c.name),
        unreadCount: c.unreadCount ?? 0,
      });
      for (const m of c.messages ?? []) {
        insertMsg.run(c.id, m.sender, m.text, m.time ?? "", t++);
      }
    }
  });
  seed(chats);
  return { seeded: true, chats: chats.length };
}

export function listChats() {
  return db
    .prepare(
      `SELECT c.id, c.name, c.avatar, c.unread_count AS unreadCount,
              CASE
                WHEN m.image_uri IS NOT NULL AND (m.text IS NULL OR m.text = '') THEN '📷 Photo'
                WHEN m.image_uri IS NOT NULL THEN '📷 ' || m.text
                ELSE m.text
              END AS lastMessage,
              m.time AS lastTime, m.sender AS lastSender
         FROM chats c
         LEFT JOIN messages m ON m.id = (SELECT MAX(id) FROM messages WHERE chat_id = c.id)
        ORDER BY COALESCE(m.created_at, 0) DESC, c.id ASC`
    )
    .all();
}

export function getChat(chatId) {
  const chat = db
    .prepare("SELECT id, name, avatar, unread_count AS unreadCount FROM chats WHERE id = ?")
    .get(chatId);
  if (!chat) return null;
  chat.messages = getMessages(chatId);
  return chat;
}

export function getMessages(chatId) {
  return db
    .prepare(
      "SELECT id, client_id AS clientId, sender, text, image_uri AS imageUri, status, time FROM messages WHERE chat_id = ? ORDER BY id"
    )
    .all(chatId);
}

export function findByClientId(chatId, clientId) {
  if (!clientId) return null;
  return db
    .prepare(
      "SELECT id, client_id AS clientId, sender, text, image_uri AS imageUri, status, time FROM messages WHERE chat_id = ? AND client_id = ?"
    )
    .get(chatId, clientId);
}

export function addMessage(chatId, sender, text, options = {}) {
  const { clientId = null, imageUri = null, status = "sent" } = options;
  if (clientId) {
    const existing = findByClientId(chatId, clientId);
    if (existing) return existing;
  }
  const time = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  const info = db
    .prepare(
      "INSERT INTO messages (chat_id, client_id, sender, text, image_uri, status, time, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
    .run(chatId, clientId, sender, text, imageUri, status, time, Date.now());
  return {
    id: Number(info.lastInsertRowid),
    clientId,
    sender,
    text,
    imageUri,
    status,
    time,
  };
}

export function updateMessageStatus(messageId, status) {
  db.prepare("UPDATE messages SET status = ? WHERE id = ?").run(status, messageId);
}

export function setUnread(chatId, count) {
  db.prepare("UPDATE chats SET unread_count = ? WHERE id = ?").run(count, chatId);
}

export function chatExists(chatId) {
  return !!db.prepare("SELECT 1 FROM chats WHERE id = ?").get(chatId);
}

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}
