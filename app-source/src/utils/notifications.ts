import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const TIMER_CHANNEL_ID = 'pouchable-timers';
let activeTimerNotificationId: string | null = null;
const sentLimitAlertsByDay = new Map<string, { warning?: boolean; exceeded?: boolean }>();

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Defensive guard for environments where native notifications handler isn't available
}

const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(TIMER_CHANNEL_ID, {
      name: 'Temporizador y metas',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#00E5A0',
    });
  } catch {
    // Ignore on unsupported runtimes
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  try {
    await ensureChannel();
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function cancelMouthTimerNotification(): Promise<void> {
  if (!activeTimerNotificationId) return;
  const targetId = activeTimerNotificationId;
  activeTimerNotificationId = null;
  try {
    await Notifications.cancelScheduledNotificationAsync(targetId);
  } catch {
    // Ignore if already fired or dismissed
  }
}

export async function scheduleMouthTimerNotification(
  minutes: number,
  label: string,
  discreetMode: boolean
): Promise<string | null> {
  try {
    await cancelMouthTimerNotification();
    const granted = await requestNotificationPermissions();
    if (!granted) return null;

    const seconds = Math.max(10, Math.round(minutes * 60));
    const title = discreetMode ? 'Temporizador finalizado' : 'Sesión terminada';
    const body = discreetMode
      ? 'Tu sesión programada ha terminado.'
      : `Ya puedes retirar tu ${label}.`;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: TIMER_CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
      },
    });
    activeTimerNotificationId = id;
    return id;
  } catch {
    return null;
  }
}

export async function sendDailyLimitAlert(
  todayMg: number,
  dailyMgLimit: number,
  level: 'warning' | 'exceeded',
  discreetMode: boolean
): Promise<void> {
  if (dailyMgLimit <= 0) return;
  const dayKey = getTodayKey();
  const flags = sentLimitAlertsByDay.get(dayKey) ?? {};
  if (flags[level]) return;

  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    flags[level] = true;
    sentLimitAlertsByDay.set(dayKey, flags);

    const title = discreetMode
      ? level === 'exceeded'
        ? 'Objetivo alcanzado'
        : 'Cerca de tu objetivo'
      : level === 'exceeded'
        ? 'Límite diario alcanzado'
        : 'Te acercas a tu límite diario';

    const body =
      level === 'exceeded'
        ? `Llevas ${todayMg.toFixed(1)} mg hoy (meta ${dailyMgLimit} mg). Hidrátate y espacia la siguiente.`
        : `Has alcanzado ${todayMg.toFixed(1)} de ${dailyMgLimit} mg hoy (${Math.round((todayMg / dailyMgLimit) * 100)}%).`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: level === 'exceeded',
        ...(Platform.OS === 'android' ? { channelId: TIMER_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
  } catch {
    // Ignore on unsupported runtimes
  }
}
