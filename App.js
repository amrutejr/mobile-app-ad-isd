// App.js — Navigation architecture (Tabs + Stack) and notification deep-linking
import { useEffect } from "react";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";

import { AppProvider, useApp } from "./context/AppContext";
import ChatsScreen from "./screens/ChatsScreen";
import ChatDetailScreen from "./screens/ChatDetailScreen";
import MediaPreviewScreen from "./screens/MediaPreviewScreen";
import SettingsScreen from "./screens/SettingsScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef();

function HomeTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarActiveTintColor: "#1f7aec",
        tabBarInactiveTintColor: "#6d7d87",
        tabBarIcon: ({ color, size }) => {
          const iconName =
            route.name === "Chats" ? "chatbubbles-outline" : "settings-outline";
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Chats"
        component={ChatsScreen}
        options={{ title: "Messages" }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: "Settings" }}
      />
    </Tab.Navigator>
  );
}

function navigateFromNotification(response) {
  const data = response?.notification?.request?.content?.data;
  if (!data?.chatId) return;

  const tryNavigate = () => {
    if (navigationRef.isReady()) {
      navigationRef.navigate("ChatDetail", {
        chatId: Number(data.chatId),
        name: data.name || "Chat",
        avatar: data.avatar || "?",
      });
    } else {
      setTimeout(tryNavigate, 150);
    }
  };
  tryNavigate();
}

function AppNavigator() {
  const { recordNotificationTap } = useApp();
  const lastNotificationResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (lastNotificationResponse) {
      recordNotificationTap();
      navigateFromNotification(lastNotificationResponse);
    }
  }, [lastNotificationResponse, recordNotificationTap]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      recordNotificationTap();
      navigateFromNotification(response);
    });
    return () => sub.remove();
  }, [recordNotificationTap]);

  return (
    <NavigationContainer ref={navigationRef}>
      <StatusBar style="dark" />
      <Stack.Navigator>
        <Stack.Screen
          name="HomeTabs"
          component={HomeTabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ChatDetail"
          component={ChatDetailScreen}
          options={({ route }) => ({
            title: route.params?.name || "Chat",
          })}
        />
        <Stack.Screen
          name="MediaPreview"
          component={MediaPreviewScreen}
          options={{
            title: "Preview Photo",
            presentation: "modal",
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <AppNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}
