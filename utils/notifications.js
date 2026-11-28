// utils/notifications.js — Local notification permissions, channel setup, and smart suppression
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function configureNotificationChannel() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("messages", {
      name: "Messages",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: "#1f7aec",
    });
  }
}

export async function getNotificationPermissionStatus() {
  const current = await Notifications.getPermissionsAsync();
  return {
    granted: current.status === "granted",
    status: current.status,
    canAskAgain: current.canAskAgain ?? true,
  };
}

export async function requestNotificationPermission() {
  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === "granted") {
    return { granted: true, status: existing.status, canAskAgain: true };
  }
  const requested = await Notifications.requestPermissionsAsync();
  return {
    granted: requested.status === "granted",
    status: requested.status,
    canAskAgain: requested.canAskAgain ?? false,
  };
}

/**
 * Schedules a local notification for an incoming message unless the user is
 * currently viewing that exact chat in the foreground.
 */
export async function notifyIncomingMessage({
  chatId,
  name,
  avatar,
  sender,
  text,
  activeChatId,
  appState,
  notificationsEnabled,
}) {
  if (!notificationsEnabled) {
    return { skipped: true, reason: "disabled_in_settings" };
  }

  const isViewingSameChat =
    appState === "active" && activeChatId !== null && Number(activeChatId) === Number(chatId);

  if (isViewingSameChat) {
    return { skipped: true, reason: "already_viewing" };
  }

  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== "granted") {
    return { skipped: true, reason: "permission_denied" };
  }

  await configureNotificationChannel();

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: name || sender || "New Message",
      body: text || "Sent a photo",
      data: { chatId: Number(chatId), name, avatar },
      sound: "default",
    },
    trigger: null,
  });

  return { skipped: false, id };
}
