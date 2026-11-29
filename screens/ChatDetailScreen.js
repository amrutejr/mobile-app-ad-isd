// screens/ChatDetailScreen.js — Real-time chat with lifecycle tracking, media, drafts & retry
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useHeaderHeight } from "@react-navigation/elements";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useApp } from "../context/AppContext";
import {
  DEMO_REPLIES,
  fetchChatMessages,
  formatNowTime,
  markChatAsRead,
  updateDemoChatLastMessage,
} from "../utils/chatApi";
import { loadDraft, saveCachedMessages, saveDraft } from "../utils/storage";
import { notifyIncomingMessage } from "../utils/notifications";
import MessageBubble from "../components/MessageBubble";
import ErrorBanner from "../components/ErrorBanner";

function deduplicateMessages(list) {
  const seenIds = new Set();
  const seenClientIds = new Set();
  const result = [];

  for (const m of list) {
    const idKey = m.id !== undefined && m.id !== null ? String(m.id) : null;
    const clientKey = m.clientId ? String(m.clientId) : null;
    if (clientKey && seenClientIds.has(clientKey)) continue;
    if (idKey && seenIds.has(idKey)) continue;
    if (idKey) seenIds.add(idKey);
    if (clientKey) seenClientIds.add(clientKey);
    result.push(m);
  }
  return result;
}

export default function ChatDetailScreen({ navigation, route }) {
  const chatId = Number(route.params.chatId);
  const chatName = route.params.name || "Chat";
  const chatAvatar = route.params.avatar || "?";

  const {
    settings,
    recordOpenedChat,
    activeChatIdRef,
    appState,
    appStateRef,
  } = useApp();

  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [typingUser, setTypingUser] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);

  const socketRef = useRef(null);
  const listRef = useRef(null);
  const lastTypingSentRef = useRef(0);
  const handledMediaNonceRef = useRef(null);

  // Track active chat for notification suppression (Criterion 6) & record last opened (Criterion 3)
  useFocusEffect(
    useCallback(() => {
      activeChatIdRef.current = chatId;
      recordOpenedChat({ chatId, name: chatName, avatar: chatAvatar });
      markChatAsRead({
        chatId,
        serverHost: settings.serverHost,
        demoMode: settings.demoMode,
      });

      return () => {
        if (activeChatIdRef.current === chatId) {
          activeChatIdRef.current = null;
        }
      };
    }, [chatId, chatName, chatAvatar, activeChatIdRef, recordOpenedChat, settings.serverHost, settings.demoMode])
  );

  // Load persisted draft and message history
  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [savedDraft, history] = await Promise.all([
        loadDraft(chatId),
        fetchChatMessages({
          chatId,
          serverHost: settings.serverHost,
          demoMode: settings.demoMode,
        }),
      ]);
      setDraft(savedDraft);
      setMessages(deduplicateMessages(history));
    } catch (err) {
      setError(`Failed to load messages: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [chatId, settings.serverHost, settings.demoMode]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Re-sync messages when app returns to foreground (Criterion 1 & 6)
  useEffect(() => {
    if (appState === "active") {
      fetchChatMessages({
        chatId,
        serverHost: settings.serverHost,
        demoMode: settings.demoMode,
      })
        .then((history) => {
          setMessages((prev) => {
            const pendingFailed = prev.filter((m) => m.status === "failed" || m.status === "sending");
            return deduplicateMessages([...history, ...pendingFailed]);
          });
        })
        .catch(() => {});
    }
  }, [appState, chatId, settings.serverHost, settings.demoMode]);

  // WebSocket live connection with automatic reconnect in Server Mode
  useEffect(() => {
    if (settings.demoMode) {
      setWsConnected(true);
      return;
    }

    let closedByUser = false;
    let reconnectTimer = null;

    function connect() {
      const socket = new WebSocket(`ws://${settings.serverHost}/ws`);
      socketRef.current = socket;

      socket.onopen = () => setWsConnected(true);

      socket.onmessage = (event) => {
        let data;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }
        if (Number(data.chatId) !== chatId) {
          if (data.type === "message" && data.message?.sender !== "me") {
            notifyIncomingMessage({
              chatId: data.chatId,
              name: data.message.sender,
              sender: data.message.sender,
              text: data.message.text,
              activeChatId: activeChatIdRef.current,
              appState: appStateRef.current,
              notificationsEnabled: settings.notificationsEnabled,
            });
          }
          return;
        }

        if (data.type === "message") {
          setTypingUser(null);
          setMessages((prev) => {
            const filtered = prev.filter(
              (m) => !(data.message.clientId && m.clientId === data.message.clientId)
            );
            const next = deduplicateMessages([...filtered, data.message]);
            saveCachedMessages(chatId, next).catch(() => {});
            return next;
          });

          if (data.message.sender !== "me") {
            notifyIncomingMessage({
              chatId,
              name: chatName,
              avatar: chatAvatar,
              sender: data.message.sender,
              text: data.message.text,
              activeChatId: activeChatIdRef.current,
              appState: appStateRef.current,
              notificationsEnabled: settings.notificationsEnabled,
            });
          }
        } else if (data.type === "status") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === data.messageId || (data.clientId && m.clientId === data.clientId)
                ? { ...m, status: data.status }
                : m
            )
          );
        } else if (data.type === "typing" && data.from !== "me") {
          setTypingUser(data.from);
          setTimeout(() => setTypingUser(null), 2800);
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (!closedByUser) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };

      socket.onerror = () => {
        setWsConnected(false);
      };
    }

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socketRef.current?.close();
    };
  }, [
    chatId,
    chatName,
    chatAvatar,
    settings.demoMode,
    settings.serverHost,
    settings.notificationsEnabled,
    activeChatIdRef,
    appStateRef,
  ]);

  // Persist draft text on every change
  function handleChangeDraft(text) {
    setDraft(text);
    saveDraft(chatId, text).catch(() => {});

    const now = Date.now();
    if (
      !settings.demoMode &&
      now - lastTypingSentRef.current > 2000 &&
      socketRef.current?.readyState === WebSocket.OPEN
    ) {
      socketRef.current.send(JSON.stringify({ type: "typing", chatId }));
      lastTypingSentRef.current = now;
    }
  }

  // Unified send lifecycle: sending -> sent -> delivered (or failed -> tap to retry)
  const sendMessage = useCallback(
    async ({ text = "", imageUri = null, retryClientId = null }) => {
      const cleanText = text.trim();
      if (!cleanText && !imageUri) return;

      const clientId = retryClientId || `c_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const optimisticMsg = {
        id: clientId,
        clientId,
        sender: "me",
        text: cleanText,
        imageUri,
        status: "sending",
        time: formatNowTime(),
      };

      setMessages((prev) => {
        const withoutOldRetry = retryClientId
          ? prev.filter((m) => m.clientId !== retryClientId)
          : prev;
        const next = deduplicateMessages([...withoutOldRetry, optimisticMsg]);
        saveCachedMessages(chatId, next).catch(() => {});
        return next;
      });

      if (!retryClientId && cleanText) {
        setDraft("");
        saveDraft(chatId, "").catch(() => {});
      }

      // Deliberate failure simulation or disconnected WebSocket in server mode
      if (settings.simulateFailure) {
        setTimeout(() => {
          setMessages((prev) => {
            const next = prev.map((m) =>
              m.clientId === clientId ? { ...m, status: "failed" } : m
            );
            saveCachedMessages(chatId, next).catch(() => {});
            return next;
          });
        }, 500);
        return;
      }

      if (!settings.demoMode) {
        if (socketRef.current?.readyState !== WebSocket.OPEN) {
          setMessages((prev) =>
            prev.map((m) => (m.clientId === clientId ? { ...m, status: "failed" } : m))
          );
          return;
        }
        socketRef.current.send(
          JSON.stringify({ type: "send", chatId, text: cleanText, imageUri, clientId })
        );
        return;
      }

      // Demo Mode: simulate sending -> sent -> delivered + typing + auto-reply
      setTimeout(() => {
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.clientId === clientId ? { ...m, status: "sent" } : m
          );
          saveCachedMessages(chatId, next).catch(() => {});
          return next;
        });
      }, 350);

      setTimeout(() => {
        setMessages((prev) => {
          const next = prev.map((m) =>
            m.clientId === clientId ? { ...m, status: "delivered" } : m
          );
          saveCachedMessages(chatId, next).catch(() => {});
          return next;
        });
        updateDemoChatLastMessage(chatId, optimisticMsg).catch(() => {});
      }, 800);

      const firstName = chatName.split(" ")[0];
      setTimeout(() => setTypingUser(firstName), 1100);
      setTimeout(() => {
        setTypingUser(null);
        const reply = {
          id: `srv_${Date.now()}`,
          sender: firstName,
          text: imageUri
            ? "Got your photo! Looks great."
            : DEMO_REPLIES[Math.floor(Math.random() * DEMO_REPLIES.length)],
          time: formatNowTime(),
          status: "delivered",
        };
        setMessages((prev) => {
          const next = deduplicateMessages([...prev, reply]);
          saveCachedMessages(chatId, next).catch(() => {});
          return next;
        });
        updateDemoChatLastMessage(chatId, reply).catch(() => {});

        notifyIncomingMessage({
          chatId,
          name: chatName,
          avatar: chatAvatar,
          sender: firstName,
          text: reply.text,
          activeChatId: activeChatIdRef.current,
          appState: appStateRef.current,
          notificationsEnabled: settings.notificationsEnabled,
        });
      }, 2200);
    },
    [
      chatId,
      chatName,
      chatAvatar,
      settings.simulateFailure,
      settings.demoMode,
      settings.notificationsEnabled,
      activeChatIdRef,
      appStateRef,
    ]
  );

  // Handle photo returning from MediaPreviewScreen
  useEffect(() => {
    const pending = route.params?.pendingMedia;
    if (pending && pending.nonce !== handledMediaNonceRef.current) {
      handledMediaNonceRef.current = pending.nonce;
      sendMessage({ text: pending.caption, imageUri: pending.imageUri });
    }
  }, [route.params?.pendingMedia, sendMessage]);

  // Camera / Gallery permission & picker flow (Criterion 5)
  async function openMediaPicker(source) {
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        if (!perm.canAskAgain) {
          Alert.alert(
            "Permission Required",
            `${source === "camera" ? "Camera" : "Photo Library"} access was denied permanently. Open Settings to enable it.`,
            [
              { text: "Cancel", style: "cancel" },
              { text: "Open Settings", onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert(
            "Permission Denied",
            `We need ${source === "camera" ? "camera" : "photo library"} permission to attach a photo to your message.`
          );
        }
        return;
      }

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.75 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.75 });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      navigation.navigate("MediaPreview", {
        tempUri: result.assets[0].uri,
        chatId,
        name: chatName,
        avatar: chatAvatar,
        source,
      });
    } catch (err) {
      Alert.alert("Media Error", err.message || "Unable to open media picker.");
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      <View style={styles.statusStrip}>
        <View style={[styles.dot, wsConnected ? styles.dotOnline : styles.dotOffline]} />
        <Text style={styles.statusStripText}>
          {settings.demoMode
            ? "Demo Mode (Real-time Simulation)"
            : wsConnected
              ? "Live WebSocket Connected"
              : "Reconnecting to Server..."}
        </Text>
        <Text style={styles.msgCount}>{messages.length} msgs</Text>
      </View>

      {messages.some((m) => m.status === "failed") ? (
        <Pressable
          onPress={() => {
            messages
              .filter((m) => m.status === "failed")
              .forEach((failedMsg) =>
                sendMessage({
                  text: failedMsg.text,
                  imageUri: failedMsg.imageUri,
                  retryClientId: failedMsg.clientId,
                })
              );
          }}
          style={({ pressed }) => [styles.retryAllBanner, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="refresh-circle" size={18} color="#b42318" />
          <Text style={styles.retryAllText}>
            Some messages failed to send. Tap here to retry all.
          </Text>
        </Pressable>
      ) : null}

      {error ? <ErrorBanner message={error} onRetry={loadHistory} /> : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1f7aec" />
          <Text style={styles.loadingText}>Loading conversation...</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item, idx) => String(item.clientId || item.id || idx)}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => (
            <MessageBubble
              item={item}
              onRetry={(failedMsg) =>
                sendMessage({
                  text: failedMsg.text,
                  imageUri: failedMsg.imageUri,
                  retryClientId: failedMsg.clientId,
                })
              }
            />
          )}
        />
      )}

      {typingUser ? (
        <Text style={styles.typing}>{typingUser} is typing...</Text>
      ) : null}

      <View style={[styles.inputBar, { paddingBottom: Math.max(10, insets.bottom) }]}>
        <Pressable
          onPress={() => openMediaPicker("camera")}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="camera-outline" size={23} color="#1f7aec" />
        </Pressable>
        <Pressable
          onPress={() => openMediaPicker("gallery")}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="image-outline" size={23} color="#1f7aec" />
        </Pressable>

        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={handleChangeDraft}
          placeholder="Message..."
          placeholderTextColor="#8c9ba5"
          multiline
        />

        <Pressable
          onPress={() => sendMessage({ text: draft })}
          disabled={!draft.trim()}
          style={({ pressed }) => [
            styles.sendButton,
            !draft.trim() && styles.sendDisabled,
            pressed && draft.trim() && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="send" size={18} color="#ffffff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f3f6f8" },
  statusStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e4eaee",
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotOnline: { backgroundColor: "#16a34a" },
  dotOffline: { backgroundColor: "#d97706" },
  statusStripText: { flex: 1, fontSize: 12, color: "#526370", fontWeight: "600" },
  msgCount: { fontSize: 11, color: "#6d7d87", fontWeight: "600" },
  retryAllBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#fef3f2",
    borderBottomWidth: 1,
    borderBottomColor: "#fecdca",
  },
  retryAllText: { flex: 1, fontSize: 12, fontWeight: "600", color: "#b42318" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 8, fontSize: 14, color: "#6d7d87" },
  list: { padding: 12, paddingBottom: 16 },
  typing: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    color: "#6d7d87",
    fontStyle: "italic",
    fontSize: 13,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#e3e8eb",
    backgroundColor: "#ffffff",
  },
  iconBtn: {
    width: 38,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 10 : 8,
    backgroundColor: "#f1f4f6",
    fontSize: 15,
    color: "#13212b",
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1f7aec",
    alignItems: "center",
    justifyContent: "center",
  },
  sendDisabled: { backgroundColor: "#a9c8f3" },
});
