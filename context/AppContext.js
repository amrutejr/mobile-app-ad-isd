// context/AppContext.js — Shared settings, AppState awareness, and active chat tracking
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  DEFAULT_SETTINGS,
  loadLastOpenedChat,
  loadSettings,
  saveLastOpenedChat,
  saveSettings,
} from "../utils/storage";
import { configureNotificationChannel } from "../utils/notifications";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [lastOpenedChat, setLastOpenedChat] = useState(null);
  const [appState, setAppState] = useState(AppState.currentState);
  const [notificationTapCount, setNotificationTapCount] = useState(0);

  const activeChatIdRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, loadedLast] = await Promise.all([
        loadSettings(),
        loadLastOpenedChat(),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setLastOpenedChat(loadedLast);
      setSettingsLoaded(true);
      await configureNotificationChannel();
    })();

    const sub = AppState.addEventListener("change", (nextState) => {
      appStateRef.current = nextState;
      setAppState(nextState);
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const updateSettings = useCallback(async (patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const recordOpenedChat = useCallback(async (chat) => {
    setLastOpenedChat(chat);
    await saveLastOpenedChat(chat);
  }, []);

  const recordNotificationTap = useCallback(() => {
    setNotificationTapCount((c) => c + 1);
  }, []);

  return (
    <AppContext.Provider
      value={{
        settings,
        settingsLoaded,
        updateSettings,
        lastOpenedChat,
        setLastOpenedChat,
        recordOpenedChat,
        activeChatIdRef,
        appState,
        appStateRef,
        notificationTapCount,
        recordNotificationTap,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
