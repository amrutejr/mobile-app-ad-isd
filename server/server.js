// server.js — REST + WebSocket chat server with message ack, deduplication & media support
import express from "express";
import cors from "cors";
import http from "node:http";
import os from "node:os";
import { WebSocketServer } from "ws";
import {
  seedIfEmpty,
  listChats,
  getChat,
  addMessage,
  updateMessageStatus,
  setUnread,
  chatExists,
} from "./db.js";

const PORT = Number(process.env.PORT) || 3001;
const AUTO_REPLY = process.env.AUTO_REPLY !== "false";

const seed = seedIfEmpty();

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/", (_req, res) =>
  res.json({ ok: true, endpoints: ["/health", "/chats", "/chats/:id", "ws://<host>:" + PORT + "/ws"] })
);

app.get("/health", (_req, res) =>
  res.json({ ok: true, uptimeSeconds: Math.floor(process.uptime()), clients: wss.clients.size })
);

app.get("/chats", (_req, res) => res.json(listChats()));

app.get("/chats/:id", (req, res) => {
  const chat = getChat(Number(req.params.id));
  if (!chat) return res.status(404).json({ error: "Chat not found" });
  res.json(chat);
});

app.post("/chats/:id/read", (req, res) => {
  const id = Number(req.params.id);
  if (!chatExists(id)) return res.status(404).json({ error: "Chat not found" });
  setUnread(id, 0);
  res.json({ ok: true });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

function broadcast(payload) {
  const data = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === client.OPEN) client.send(data);
  }
}

const REPLIES = [
  "Got it! 👍",
  "Sounds good to me",
  "Haha, true",
  "On my way!",
  "Let me check and get back to you",
  "Can we discuss this after class?",
  "Done!",
  "Looks great, thanks for sharing!",
];

wss.on("connection", (socket) => {
  socket.send(JSON.stringify({ type: "hello", message: "Connected to chat server" }));

  socket.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    const chatId = Number(msg.chatId);
    if (!chatExists(chatId)) {
      socket.send(JSON.stringify({ type: "error", error: `Chat ${msg.chatId} not found` }));
      return;
    }

    if (msg.type === "typing") {
      broadcast({ type: "typing", chatId, from: "me" });
      return;
    }

    if (msg.type === "send") {
      const text = String(msg.text ?? "").trim();
      const imageUri = msg.imageUri ? String(msg.imageUri) : null;
      const clientId = msg.clientId ? String(msg.clientId) : null;
      if (!text && !imageUri) return;

      const message = addMessage(chatId, "me", text, {
        clientId,
        imageUri,
        status: "sent",
      });
      broadcast({ type: "message", chatId, message });

      // Simulate delivery confirmation shortly after server persistence
      setTimeout(() => {
        updateMessageStatus(message.id, "delivered");
        broadcast({ type: "status", chatId, messageId: message.id, clientId, status: "delivered" });
      }, 450);

      if (AUTO_REPLY) {
        const chat = getChat(chatId);
        const from = chat.name.split(" ")[0];
        setTimeout(() => broadcast({ type: "typing", chatId, from }), 700);
        setTimeout(() => {
          const replyText = imageUri
            ? "Nice photo! Thanks for sending it."
            : REPLIES[Math.floor(Math.random() * REPLIES.length)];
          const reply = addMessage(chatId, from, replyText, { status: "delivered" });
          broadcast({ type: "message", chatId, message: reply });
        }, 1900);
      }
    }
  });
});

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i.address);
}

server.listen(PORT, "0.0.0.0", () => {
  const ips = lanAddresses();
  console.log("\n  Chat server is running");
  console.log(
    `  Database: chat.db (${seed.seeded ? `seeded ${seed.chats} chats` : `${seed.chats} chats loaded`})`
  );
  console.log(`  Auto-reply: ${AUTO_REPLY ? "on" : "off"}\n`);
  console.log(`  Local:           http://localhost:${PORT}/chats`);
  for (const ip of ips) {
    console.log(`  From your phone: http://${ip}:${PORT}/chats   ws://${ip}:${PORT}/ws`);
  }
  console.log("\n  Phone and computer must be on the same Wi-Fi.\n");
});
