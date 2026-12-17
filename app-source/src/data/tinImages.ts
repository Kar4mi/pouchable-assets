import * as FileSystem from 'expo-file-system/legacy';
import { POUCH_IMAGES } from './pouchImages';
import { cleanHttpsUrl, cleanId } from '../utils/backup';

export type TinImageSource = number | { uri: string };

const REMOTE_BASE_URL = 'https://raw.githubusercontent.com/Kar4mi/pouchable-assets/main/pouches';
const CACHE_DIR = `${FileSystem.cacheDirectory ?? ''}pouches_v2/`;

const memoryUriCache: Record<string, string> = {};
const inflightDownloads = new Map<string, Promise<string | null>>();

async function ensureCacheDir() {
  if (!FileSystem.cacheDirectory) return;
  const info = await FileSystem.getInfoAsync(CACHE_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
  }
}

export async function downloadTinImage(productId: string, fallbackUrl?: string): Promise<string | null> {
  const safeId = cleanId(productId);
  if (!safeId || POUCH_IMAGES[productId]) return null;
  if (memoryUriCache[safeId]) return memoryUriCache[safeId];
  const inflight = inflightDownloads.get(safeId);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const cleanFallback = cleanHttpsUrl(fallbackUrl);
      if (!FileSystem.cacheDirectory) return cleanFallback || `${REMOTE_BASE_URL}/${safeId}.png`;
      await ensureCacheDir();
      const localPath = `${CACHE_DIR}${safeId}.png`;
      const info = await FileSystem.getInfoAsync(localPath);
      if (info.exists && (info.size ?? 0) > 256) {
        memoryUriCache[safeId] = localPath;
        return localPath;
      }
      const candidates = [
        `${REMOTE_BASE_URL}/${safeId}.png`,
        ...(cleanFallback ? [cleanFallback] : []),
      ];
      for (const url of candidates) {
        try {
          const res = await FileSystem.downloadAsync(url, localPath);
          if (res.status === 200) {
            memoryUriCache[safeId] = res.uri;
            return res.uri;
          }
          await FileSystem.deleteAsync(localPath, { idempotent: true });
        } catch {
          await FileSystem.deleteAsync(localPath, { idempotent: true });
        }
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightDownloads.delete(safeId);
    }
  })();

  inflightDownloads.set(safeId, task);
  return task;
}

export function resolveTinImage(
  product: { id: string; imageUrl?: string },
  options?: { allowRemote?: boolean }
): TinImageSource | null {
  const local = POUCH_IMAGES[product.id];
  if (local) return local;
  const safeId = cleanId(product.id);
  if (!safeId) return null;
  const cached = memoryUriCache[safeId];
  if (cached) return { uri: cached };
  if (options?.allowRemote) {
    const cleanUrl = cleanHttpsUrl(product.imageUrl);
    downloadTinImage(safeId, cleanUrl);
    if (cleanUrl) return { uri: cleanUrl };
    return { uri: `${REMOTE_BASE_URL}/${safeId}.png` };
  }
  return null;
}

export async function clearTinImageCache(): Promise<void> {
  for (const key of Object.keys(memoryUriCache)) {
    delete memoryUriCache[key];
  }
  if (!FileSystem.cacheDirectory) return;
  try {
    await FileSystem.deleteAsync(CACHE_DIR, { idempotent: true });
  } catch {
    // ignore cleanup error
  }
}
