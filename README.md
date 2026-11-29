# Mobile Application Development — Real-Time Chat App (Expo Go / Android)

A React Native (Expo SDK 58) real-time messaging app built for Android using Expo Go, designed to meet all 6 criteria of the Mobile Application Development Evaluation Rubric.

## Features Implemented

1. **Mobile Fundamentals & Native UI** (`View`, `Text`, `Pressable`, `FlatList`, `Image`, `TextInput`, `KeyboardAvoidingView`, `AppState` lifecycle handling).
2. **Screen Architecture & Navigation**: Bottom Tabs (`Chats`, `Settings`) nested in a Native Stack (`HomeTabs` → `ChatDetail` → `MediaPreview`) with `route.params` data passing and hardware back navigation.
3. **Remote Integration & Local Persistence**:
   - Remote fetch (`chat-server` REST API or `dummyjson.com` in Demo Mode) with loading spinner, error banner, Retry button, and `FlatList`.
   - `AsyncStorage` (`JSON.stringify` / `JSON.parse`) for unsent drafts per chat, last-opened chat resume banner, cached messages, and user settings.
4. **Real-Time UX & Message Lifecycle**:
   - WebSocket live messaging + typing indicator (or simulated real-time in Demo Mode).
   - Visible message states: `sending → sent → delivered` and `failed → tap to retry`.
   - Keyboard-safe pinned input bar.
5. **Device Hardware, Permissions & Media**:
   - Camera & Gallery via `expo-image-picker` with explicit permission handling (granted, denied, permanently revoked → Open Settings).
   - `MediaPreviewScreen` before sending + `expo-file-system` copy from temporary cache URI to persistent `Paths.document/media/`.
6. **Notifications, App-State Awareness & Failure Handling**:
   - Local notifications via `expo-notifications` with Android channel, permission handling, tap-to-navigate deep-linking to `ChatDetail`, and suppression when already viewing the target chat in foreground.
   - Message deduplication, WebSocket auto-reconnect, foreground re-sync, and simulated failure mode for testing retries.

## Running on Android (Expo Go)

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** on Android.

## Running Unit Tests

```bash
npm test
```

### Optional Local Chat Server

```bash
cd server
npm install
npm start
```

Enter the printed `LAN_IP:3001` in the app's **Settings** tab and turn off **Demo Mode**.
