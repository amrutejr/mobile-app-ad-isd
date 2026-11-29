// components/MessageBubble.js — Incoming/outgoing bubble with media & lifecycle status
import { View, Text, Image, Pressable, ActivityIndicator, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../utils/theme";

function StatusBadge({ status, isMe }) {
  if (!isMe) return null;

  if (status === "sending") {
    return (
      <View style={styles.statusRow}>
        <ActivityIndicator size={10} color="#dcebff" />
        <Text style={styles.mineMeta}>Sending</Text>
      </View>
    );
  }
  if (status === "failed") {
    return (
      <View style={styles.statusRow}>
        <Ionicons name="alert-circle" size={13} color="#ffd1d1" />
        <Text style={styles.failedText}>Failed · Tap to retry</Text>
      </View>
    );
  }
  if (status === "delivered") {
    return (
      <View style={styles.statusRow}>
        <Ionicons name="checkmark-done" size={14} color="#dcebff" />
        <Text style={styles.mineMeta}>Delivered</Text>
      </View>
    );
  }
  return (
    <View style={styles.statusRow}>
      <Ionicons name="checkmark" size={14} color="#dcebff" />
      <Text style={styles.mineMeta}>Sent</Text>
    </View>
  );
}

export default function MessageBubble({ item, onRetry }) {
  const isMe = item.sender === "me";
  const isFailed = isMe && item.status === "failed";

  return (
    <Pressable
      disabled={!isFailed}
      onPress={() => isFailed && onRetry?.(item)}
      style={({ pressed }) => [
        styles.bubble,
        isMe ? styles.mine : styles.theirs,
        isFailed && styles.failedBubble,
        pressed && isFailed && { opacity: 0.8 },
      ]}
    >
      {item.imageUri ? (
        <Image source={{ uri: item.imageUri }} style={styles.image} resizeMode="cover" />
      ) : null}

      {item.text ? (
        <Text style={[styles.text, isMe && styles.mineText]}>{item.text}</Text>
      ) : null}

      <View style={styles.footer}>
        <Text style={[styles.time, isMe && styles.mineMeta]}>{item.time}</Text>
        <StatusBadge status={item.status} isMe={isMe} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: "78%",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    marginVertical: 4,
  },
  theirs: {
    alignSelf: "flex-start",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4eaee",
    borderBottomLeftRadius: 4,
  },
  mine: {
    alignSelf: "flex-end",
    backgroundColor: "#1f7aec",
    borderBottomRightRadius: 4,
  },
  failedBubble: {
    backgroundColor: "#b42318",
  },
  image: {
    width: 210,
    height: 160,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: "#d9e2ec",
  },
  text: {
    fontSize: 15,
    lineHeight: 20,
    color: "#13212b",
    flexShrink: 1,
  },
  mineText: {
    color: "#ffffff",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 4,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  time: {
    fontSize: 11,
    color: "#6d7d87",
  },
  mineMeta: {
    fontSize: 11,
    color: "#dcebff",
  },
  failedText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#ffe4e4",
  },
});
