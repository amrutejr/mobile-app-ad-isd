// screens/MediaPreviewScreen.js — Preview captured/picked media & persist local reference before send
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatFileSize, persistMediaFile } from "../utils/mediaStorage";

export default function MediaPreviewScreen({ navigation, route }) {
  const { tempUri, chatId, name, avatar, source } = route.params;
  const [caption, setCaption] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleConfirmSend() {
    setSaving(true);
    try {
      const persisted = await persistMediaFile(tempUri);
      navigation.navigate({
        name: "ChatDetail",
        params: {
          chatId,
          name,
          avatar,
          pendingMedia: {
            imageUri: persisted.persistedUri,
            temporaryUri: persisted.temporaryUri,
            sizeLabel: formatFileSize(persisted.sizeBytes),
            caption: caption.trim(),
            nonce: Date.now(),
          },
        },
        merge: true,
      });
    } catch (err) {
      Alert.alert("Media Error", `Could not persist photo: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.previewArea}>
        <Image source={{ uri: tempUri }} style={styles.image} resizeMode="contain" />
      </View>

      <View style={styles.infoCard}>
        <View style={styles.infoHeader}>
          <Ionicons name="folder-outline" size={16} color="#1f7aec" />
          <Text style={styles.infoTitle}>
            Source: {source === "camera" ? "Camera Capture" : "Photo Library"}
          </Text>
        </View>
        <Text style={styles.infoBody} numberOfLines={2}>
          Temp cache URI: {tempUri}
        </Text>
        <Text style={styles.infoHint}>
          Tapping Send copies this temporary file into persistent app document storage so it survives restarts.
        </Text>
      </View>

      <View style={styles.bottomBar}>
        <TextInput
          style={styles.input}
          value={caption}
          onChangeText={setCaption}
          placeholder="Add a caption (optional)..."
          placeholderTextColor="#8c9ba5"
        />
        <View style={styles.btnRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            disabled={saving}
            style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={handleConfirmSend}
            disabled={saving}
            style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.85 }]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="send" size={16} color="#fff" />
                <Text style={styles.sendText}>Send Photo</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f1720" },
  previewArea: { flex: 1, justifyContent: "center", alignItems: "center", padding: 12 },
  image: { width: "100%", height: "100%", borderRadius: 12 },
  infoCard: {
    marginHorizontal: 14,
    marginBottom: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#1b2633",
    borderWidth: 1,
    borderColor: "#2d3b4d",
  },
  infoHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  infoTitle: { color: "#e6edf3", fontSize: 13, fontWeight: "700" },
  infoBody: { color: "#9fb0c0", fontSize: 11, marginBottom: 4 },
  infoHint: { color: "#7cc0ff", fontSize: 12, lineHeight: 16 },
  bottomBar: {
    padding: 14,
    backgroundColor: "#151e28",
    borderTopWidth: 1,
    borderTopColor: "#263342",
    gap: 10,
  },
  input: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: "#222e3c",
    color: "#ffffff",
    fontSize: 15,
  },
  btnRow: { flexDirection: "row", gap: 10 },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#293645",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { color: "#e6edf3", fontWeight: "700", fontSize: 15 },
  sendBtn: {
    flex: 2,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#1f7aec",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  sendText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
});
