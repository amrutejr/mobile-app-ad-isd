// screens/SettingsScreen.js — Persisted preferences, notification permissions, failure simulation & storage
import { useCallback, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useApp } from "../context/AppContext";
import { clearAllStorage, getStorageStats } from "../utils/storage";
import {
  getNotificationPermissionStatus,
  notifyIncomingMessage,
  requestNotificationPermission,
} from "../utils/notifications";

export default function SettingsScreen() {
  const {
    settings,
    updateSettings,
    setLastOpenedChat,
    activeChatIdRef,
    appState,
    appStateRef,
    notificationTapCount,
  } = useApp();

  const [serverHostInput, setServerHostInput] = useState(settings.serverHost);
  const [displayNameInput, setDisplayNameInput] = useState(settings.displayName);
  const [notifStatus, setNotifStatus] = useState("unknown");
  const [stats, setStats] = useState({ keyCount: 0, draftCount: 0, lastOpenedName: null });

  const refreshMeta = useCallback(async () => {
    const [perm, s] = await Promise.all([
      getNotificationPermissionStatus(),
      getStorageStats(),
    ]);
    setNotifStatus(perm.status);
    setStats(s);
    setServerHostInput(settings.serverHost);
    setDisplayNameInput(settings.displayName);
  }, [settings.serverHost, settings.displayName]);

  useFocusEffect(
    useCallback(() => {
      refreshMeta();
    }, [refreshMeta])
  );

  async function handleRequestNotifications() {
    const perm = await requestNotificationPermission();
    setNotifStatus(perm.status);
    if (!perm.granted && !perm.canAskAgain) {
      Alert.alert(
        "Notifications Disabled",
        "Enable notification permission in Android Settings to receive message alerts.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => Linking.openSettings() },
        ]
      );
    }
  }

  async function handleTestNotification() {
    const perm = await requestNotificationPermission();
    setNotifStatus(perm.status);
    if (!perm.granted) {
      Alert.alert("Permission Required", "Notification permission is not granted.");
      return;
    }
    await notifyIncomingMessage({
      chatId: 1,
      name: "Aman Sharma",
      avatar: "AS",
      sender: "Aman",
      text: "Tap this notification to deep-link into Aman's chat!",
      activeChatId: activeChatIdRef.current,
      appState: appStateRef.current,
      notificationsEnabled: true,
    });
  }

  async function handleClearStorage() {
    await clearAllStorage();
    setLastOpenedChat(null);
    await refreshMeta();
    Alert.alert("Storage Cleared", "Cached chats, drafts, and last-opened state were reset.");
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Profile & Connection</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Display Name</Text>
        <TextInput
          style={styles.input}
          value={displayNameInput}
          onChangeText={setDisplayNameInput}
          onEndEditing={() => updateSettings({ displayName: displayNameInput.trim() || "You" })}
          placeholder="Your name"
        />

        <View style={styles.switchRow}>
          <View style={styles.switchTextWrap}>
            <Text style={styles.rowTitle}>Demo Mode (No local server needed)</Text>
            <Text style={styles.rowSub}>
              Fetches remote contacts & simulates real-time WebSocket replies
            </Text>
          </View>
          <Switch
            value={settings.demoMode}
            onValueChange={(v) => updateSettings({ demoMode: v })}
          />
        </View>

        <Text style={styles.label}>Local Chat Server (host:port)</Text>
        <TextInput
          style={styles.input}
          value={serverHostInput}
          onChangeText={setServerHostInput}
          onEndEditing={() =>
            updateSettings({ serverHost: serverHostInput.trim() || "192.168.1.7:3001" })
          }
          placeholder="192.168.1.7:3001"
          autoCapitalize="none"
        />
      </View>

      <Text style={styles.sectionTitle}>Notifications & Failure Testing</Text>
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.switchTextWrap}>
            <Text style={styles.rowTitle}>Message Notifications</Text>
            <Text style={styles.rowSub}>Permission status: {notifStatus}</Text>
          </View>
          <Switch
            value={settings.notificationsEnabled}
            onValueChange={(v) => updateSettings({ notificationsEnabled: v })}
          />
        </View>

        <View style={styles.btnRow}>
          <Pressable
            onPress={handleRequestNotifications}
            style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.secondaryBtnText}>Request Permission</Text>
          </Pressable>
          <Pressable
            onPress={handleTestNotification}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.primaryBtnText}>Send Test Alert</Text>
          </Pressable>
        </View>

        <View style={[styles.switchRow, { marginTop: 12 }]}>
          <View style={styles.switchTextWrap}>
            <Text style={styles.rowTitle}>Simulate Send Failure</Text>
            <Text style={styles.rowSub}>
              Forces outgoing messages to fail so you can test tap-to-retry
            </Text>
          </View>
          <Switch
            value={settings.simulateFailure}
            onValueChange={(v) => updateSettings({ simulateFailure: v })}
          />
        </View>
      </View>

      <Text style={styles.sectionTitle}>AsyncStorage & App Diagnostics</Text>
      <View style={styles.card}>
        <Text style={styles.statLine}>AppState: {appState}</Text>
        <Text style={styles.statLine}>Notification deep-links handled: {notificationTapCount}</Text>
        <Text style={styles.statLine}>Persisted keys: {stats.keyCount}</Text>
        <Text style={styles.statLine}>Saved unsent drafts: {stats.draftCount}</Text>
        <Text style={styles.statLine}>
          Last opened chat: {stats.lastOpenedName ?? "None yet"}
        </Text>

        <Pressable
          onPress={handleClearStorage}
          style={({ pressed }) => [styles.dangerBtn, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.dangerBtnText}>Clear Cached Data</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f6f8f9" },
  content: { padding: 14, paddingBottom: 32 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#526370",
    textTransform: "uppercase",
    marginTop: 10,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e4eaee",
    marginBottom: 12,
  },
  label: { fontSize: 13, fontWeight: "600", color: "#334155", marginBottom: 6, marginTop: 4 },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d5dee5",
    paddingHorizontal: 12,
    fontSize: 15,
    color: "#13212b",
    marginBottom: 12,
    backgroundColor: "#fafbfc",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 6,
  },
  switchTextWrap: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: "600", color: "#13212b" },
  rowSub: { fontSize: 12, color: "#6d7d87", marginTop: 2 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  primaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#1f7aec",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#eef4fb",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: { color: "#1f7aec", fontWeight: "700", fontSize: 13 },
  statLine: { fontSize: 14, color: "#334155", marginBottom: 6 },
  dangerBtn: {
    marginTop: 8,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#fef3f2",
    borderWidth: 1,
    borderColor: "#fecdca",
    alignItems: "center",
    justifyContent: "center",
  },
  dangerBtnText: { color: "#b42318", fontWeight: "700", fontSize: 14 },
});
