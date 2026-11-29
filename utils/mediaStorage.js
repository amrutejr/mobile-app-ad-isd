// utils/mediaStorage.js — Copies temporary picker/camera URIs into persistent app document storage
import { Directory, File, Paths } from "expo-file-system";

/**
 * Copies a temporary image URI (from Camera or Gallery cache) into Paths.document/media/
 * so the persisted reference survives cache eviction and app restarts.
 */
export async function persistMediaFile(tempUri) {
  if (!tempUri) {
    throw new Error("No media URI provided");
  }

  const mediaDir = new Directory(Paths.document, "media");
  if (!mediaDir.exists) {
    mediaDir.create({ intermediates: true, idempotent: true });
  }

  const cleanUri = tempUri.split("?")[0];
  const extMatch = cleanUri.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : "jpg";
  const filename = `photo_${Date.now()}_${Math.floor(Math.random() * 1000)}.${ext}`;

  const sourceFile = new File(tempUri);
  const destFile = new File(mediaDir, filename);
  sourceFile.copy(destFile);

  return {
    temporaryUri: tempUri,
    persistedUri: destFile.uri,
    filename,
    sizeBytes: destFile.size ?? 0,
  };
}

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes <= 0) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
