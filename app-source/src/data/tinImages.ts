import * as FileSystem from 'expo-file-system/legacy';

const CACHE_DIR = `${FileSystem.cacheDirectory ?? ''}pouches_v2/`;

export async function clearTinImageCache(): Promise<void> {
  if (!FileSystem.cacheDirectory) return;
  try {
    await FileSystem.deleteAsync(CACHE_DIR, { idempotent: true });
  } catch {
    // ignore cleanup error
  }
}
