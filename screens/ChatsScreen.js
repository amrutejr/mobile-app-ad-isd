// screens/ChatsScreen.js — Chat list with search, AsyncStorage resume banner, loading/error states
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useApp } from "../context/AppContext";
import { fetchChats, markChatAsRead } from "../utils/chatApi";
import { notifyIncomingMessage } from "../utils/notifications";
import ErrorBanner from "../components/ErrorBanner";
import EmptyState from "../components/EmptyState";

export default function ChatsScreen({ navigation }) {
  const { settings, settingsLoaded, updateSettings, lastOpenedChat, activeChatIdRef, appStateRef } =
    useApp();

  const [chats, setChats] = useState([]);
  const [query, setQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!settingsLoaded) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const data = await fetchChats({
          serverHost: settings.serverHost,
          demoMode: settings.demoMode,
        });
        setChats(data);
      } catch (err) {
        setError(
          settings.demoMode
            ? `Could not load remote contacts: ${err.message}`
            : `Could not reach server at http://${settings.serverHost} (${err.message}). Start the server or switch to Demo Mode.`
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [settings.demoMode, settings.serverHost, settingsLoaded]
  );

  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load])
  );

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={async () => {
            const target = chats[0] ?? { id: 1, name: "Aman Sharma", avatar: "AS" };
            await notifyIncomingMessage({
              chatId: target.id,
              name: target.name,
              avatar: target.avatar,
              sender: target.name,
              text: "New message! Tap to open this chat.",
              activeChatId: activeChatIdRef.current,
              appState: appStateRef.current,
              notificationsEnabled: settings.notificationsEnabled,
            });
          }}
          style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="notifications-outline" size={20} color="#1f7aec" />
          <Text style={styles.headerBtnText}>Ping</Text>
        </Pressable>
      ),
    });
  }, [navigation, chats, activeChatIdRef, appStateRef, settings.notificationsEnabled]);

  const filteredChats = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chats.filter((c) => {
      if (unreadOnly && !(c.unreadCount > 0)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.lastMessage ?? "").toLowerCase().includes(q)
      );
    });
  }, [chats, query, unreadOnly]);

  const openChat = (chat) => {
    navigation.navigate("ChatDetail", {
      chatId: chat.id ?? chat.chatId,
      name: chat.name,
      avatar: chat.avatar,
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color="#7a8b96" />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search conversations..."
          placeholderTextColor="#8c9ba5"
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery("")}>
            <Ionicons name="close-circle" size={18} color="#8c9ba5" />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filterRow}>
        <Pressable
          onPress={() => setUnreadOnly(false)}
          style={[styles.chip, !unreadOnly && styles.chipActive]}
        >
          <Text style={[styles.chipText, !unreadOnly && styles.chipTextActive]}>
            All ({chats.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setUnreadOnly(true)}
          style={[styles.chip, unreadOnly && styles.chipActive]}
        >
          <Text style={[styles.chipText, unreadOnly && styles.chipTextActive]}>
            Unread ({chats.filter((c) => c.unreadCount > 0).length})
          </Text>
        </Pressable>
      </View>

      {lastOpenedChat ? (
        <Pressable
          onPress={() => openChat(lastOpenedChat)}
          style={({ pressed }) => [styles.resumeBanner, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="time-outline" size={16} color="#1f7aec" />
          <Text style={styles.resumeText} numberOfLines={1}>
            Resume last chat: {lastOpenedChat.name}
          </Text>
          <Ionicons name="chevron-forward" size={16} color="#1f7aec" />
        </Pressable>
      ) : null}

      {error ? (
        <ErrorBanner
          message={error}
          onRetry={() => load(false)}
          showDemoAction={!settings.demoMode}
          onEnableDemo={() => updateSettings({ demoMode: true })}
        />
      ) : null}

      {loading && chats.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1f7aec" />
          <Text style={styles.loadingText}>Loading conversations...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredChats}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor="#1f7aec"
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title={unreadOnly ? "All caught up!" : "No conversations found"}
              subtitle={
                unreadOnly
                  ? "You have no unread conversations right now."
                  : "Try a different search term or pull down to refresh."
              }
              actionLabel={unreadOnly || query ? "Clear filters" : undefined}
              onAction={() => {
                setUnreadOnly(false);
                setQuery("");
              }}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openChat(item)}
              onLongPress={async () => {
                if (item.unreadCount > 0) {
                  await markChatAsRead({
                    chatId: item.id,
                    serverHost: settings.serverHost,
                    demoMode: settings.demoMode,
                  });
                  setChats((prev) =>
                    prev.map((c) => (c.id === item.id ? { ...c, unreadCount: 0 } : c))
                  );
                }
              }}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.avatar || "?"}</Text>
              </View>
              <View style={styles.middle}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.last} numberOfLines={1}>
                  {item.lastMessage || "No messages yet"}
                </Text>
              </View>
              <View style={styles.right}>
                <Text style={styles.time}>{item.lastTime || ""}</Text>
                {item.unreadCount > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.unreadCount}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f6f8f9" },
  headerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  headerBtnText: { color: "#1f7aec", fontWeight: "700", fontSize: 13 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e3e8eb",
  },
  searchInput: { flex: 1, fontSize: 15, color: "#13212b" },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e3e8eb",
  },
  chipActive: {
    backgroundColor: "#e8f2ff",
    borderColor: "#1f7aec",
  },
  chipText: { fontSize: 12, fontWeight: "600", color: "#526370" },
  chipTextActive: { color: "#1f7aec" },
  resumeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#e8f2ff",
    borderWidth: 1,
    borderColor: "#c5deff",
  },
  resumeText: { flex: 1, fontSize: 13, fontWeight: "600", color: "#1557b0" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  loadingText: { marginTop: 10, fontSize: 14, color: "#6d7d87" },
  emptyText: { fontSize: 14, color: "#6d7d87", textAlign: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e8edf0",
    backgroundColor: "#ffffff",
  },
  rowPressed: { backgroundColor: "#eef3f7" },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#1f7aec",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
  middle: { flex: 1 },
  name: { fontSize: 16, fontWeight: "700", color: "#13212b" },
  last: { fontSize: 14, color: "#6d7d87", marginTop: 2 },
  right: { alignItems: "flex-end", gap: 4 },
  time: { fontSize: 12, color: "#6d7d87" },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#1f7aec",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  badgeText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
});
