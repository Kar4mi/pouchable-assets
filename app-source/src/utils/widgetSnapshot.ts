import AsyncStorage from '@react-native-async-storage/async-storage';

export const WIDGET_SNAPSHOT_STORAGE_KEY = '@pouchable_widget_snapshot';

export interface WidgetSnapshot {
  updatedAt: string;
  todayMg: number;
  dailyMgLimit: number;
  todayPouches: number;
  activeTinName: string | null;
  activeTinBrand: string | null;
  activeTinRemaining: number;
  activeTinTotal: number;
  activeSessionEndAt: string | null;
  accentHex: string;
  discreetMode: boolean;
}

/**
 * Writes a compact JSON snapshot of today's state so native iOS WidgetKit / Live Activities
 * and Android AppWidgets can read it via App Groups / SharedPreferences in EAS builds.
 */
export async function writeWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  try {
    await AsyncStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Never interrupt tracking flows if snapshot persistence fails
  }
}
