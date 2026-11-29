// components/ErrorBanner.js — Reusable error state banner with Retry and Demo Mode fallback
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADII } from "../utils/theme";

export default function ErrorBanner({ message, onRetry, onEnableDemo, showDemoAction = false }) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="cloud-offline-outline" size={20} color="#b42318" />
        <Text style={styles.title}>Connection Issue</Text>
      </View>
      <Text style={styles.body}>{message}</Text>
      <View style={styles.actions}>
        {onRetry ? (
          <Pressable
            onPress={onRetry}
            style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        ) : null}
        {showDemoAction && onEnableDemo ? (
          <Pressable
            onPress={onEnableDemo}
            style={({ pressed }) => [styles.demoBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.demoText}>Use Demo Mode</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    margin: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#fef3f2",
    borderWidth: 1,
    borderColor: "#fecdca",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: "#b42318",
  },
  body: {
    fontSize: 13,
    lineHeight: 18,
    color: "#7a271a",
    marginBottom: 10,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  retryBtn: {
    backgroundColor: "#b42318",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  demoBtn: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#1f7aec",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  demoText: {
    color: "#1f7aec",
    fontSize: 13,
    fontWeight: "700",
  },
});
