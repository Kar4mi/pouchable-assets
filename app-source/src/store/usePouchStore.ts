import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_TRIGGERS, INITIAL_CATALOG, Product } from '../data/catalog';
import {
  DEFAULT_THEME_PREFERENCE,
  resolveBrandTheme,
  ThemePreference,
} from '../theme/brandThemes';
import {
  cancelMouthTimerNotification,
  scheduleMouthTimerNotification,
  sendDailyLimitAlert,
} from '../utils/notifications';
import { setHapticsEnabled } from '../utils/haptics';
import { writeWidgetSnapshot } from '../utils/widgetSnapshot';
import {
  BACKUP_LIMITS,
  cleanNum,
  cleanStr,
  isBackupTooLarge,
  sanitizeActiveTin,
  sanitizeCravingLog,
  sanitizeCravingsByDay,
  sanitizeFinishedTin,
  sanitizeList,
  sanitizeLog,
  sanitizeProduct,
  sanitizeStringList,
  sanitizeTaperPlan,
  sanitizeThemePreference,
} from '../utils/backup';
import type { ProPlanId } from '../config/entitlements';
import { LANGUAGES, type AppLanguage } from '../i18n/translations';
import {
  containsBlockedLanguage,
  isSafeLocalImageUri,
  sanitizeHandle,
  sanitizeProfileText,
} from '../utils/moderation';
import type { MemberProgressPayload } from '../utils/circleSync';

export interface UserProfile {
  signedIn: boolean;
  userId: string;
  displayName: string;
  handle: string;
  email?: string;
  bio: string;
  avatarUri?: string;
  avatarColor: string;
  nameColor?: string;
  avatarFrame?: 'none' | 'accent' | 'gold' | 'neon';
  badgeTitle?: string;
  shareDailyCount: boolean;
  createdAt: string;
}

export interface CircleMember extends MemberProgressPayload {
  isExample?: boolean;
  nudgesReceived: number;
  lastNudgedAt?: string;
}

export interface SupportCircle {
  id: string;
  name: string;
  inviteCode: string;
  createdAt: string;
  members: CircleMember[];
}

export interface PouchessStats {
  puzzlesSolved: number;
  botWins: number;
  solvedPuzzleIds: string[];
}

const createDefaultProfile = (): UserProfile => ({
  signedIn: false,
  userId: `usr_${Date.now().toString(36)}`,
  displayName: 'Tú',
  handle: 'pouch_user',
  bio: '',
  avatarColor: '#00E5A0',
  avatarFrame: 'none',
  shareDailyCount: false,
  createdAt: new Date().toISOString(),
});

const INITIAL_POUCHESS_STATS: PouchessStats = {
  puzzlesSolved: 0,
  botWins: 0,
  solvedPuzzleIds: [],
};

export interface ActiveTin {
  id: string;
  product: Product;
  purchasePrice: number;
  totalPouches: number;
  remainingPouches: number;
  openedAt: string;
  accentHex: string;
}

export interface FinishedTinRecord {
  id: string;
  product: Product;
  purchasePrice: number;
  totalPouches: number;
  pouchesConsumedByUser: number;
  pouchesSharedOrLost: number;
  openedAt: string;
  finishedAt: string;
}

export interface PouchLog {
  id: string;
  tinId: string;
  productName: string;
  brandName: string;
  flavorFamily: string;
  mgConsumed: number;
  costImputed: number;
  consumedAt: string;
  accentHex: string;
  trigger?: string;
}

export interface ActiveMouthSession {
  logId: string;
  tinId: string;
  label: string;
  accentHex: string;
  startedAt: string;
  targetMinutes: number;
}

export interface DailySegment {
  tinId: string;
  label: string;
  accentHex: string;
  mg: number;
  count: number;
}

export interface TaperPlan {
  startMg: number;
  targetMg: number;
  weeks: number;
  startedAt: string;
  autoApplyLimit: boolean;
}

export interface TaperStatus {
  currentWeek: number;
  totalWeeks: number;
  currentWeekTargetMg: number;
  progressPct: number;
  isComplete: boolean;
  nextDropDateIso: string | null;
}

export interface CravingLog {
  id: string;
  resistedAt: string;
  trigger?: string;
}

export function computeTaperStatus(plan: TaperPlan, now = new Date()): TaperStatus {
  const startMs = new Date(plan.startedAt).getTime();
  const safeStartMs = Number.isFinite(startMs) ? startMs : now.getTime();
  const daysElapsed = Math.max(0, (now.getTime() - safeStartMs) / 86400000);
  const totalWeeks = Math.max(1, Math.round(plan.weeks));
  const elapsedWeeks = Math.floor(daysElapsed / 7);
  const currentWeek = Math.min(totalWeeks, elapsedWeeks + 1);
  const isComplete = elapsedWeeks >= totalWeeks;

  let currentWeekTargetMg = plan.targetMg;
  if (totalWeeks > 1 && plan.startMg > plan.targetMg) {
    const stepFraction = (currentWeek - 1) / (totalWeeks - 1);
    currentWeekTargetMg = Math.max(
      plan.targetMg,
      Math.round(plan.startMg - (plan.startMg - plan.targetMg) * stepFraction)
    );
  }

  const progressPct = isComplete
    ? 100
    : Math.min(100, Math.max(0, Math.round((daysElapsed / (totalWeeks * 7)) * 100)));

  const nextDropDateIso =
    currentWeek < totalWeeks
      ? new Date(safeStartMs + currentWeek * 7 * 86400000).toISOString()
      : null;

  return {
    currentWeek,
    totalWeeks,
    currentWeekTargetMg,
    progressPct,
    isComplete,
    nextDropDateIso,
  };
}

interface PouchState {
  hasCompletedOnboarding: boolean;
  customProducts: Product[];
  catalog: Product[];
  activeTins: ActiveTin[];
  finishedTins: FinishedTinRecord[];
  selectedTinId: string | null;
  logs: PouchLog[];
  activeSession: ActiveMouthSession | null;
  customTriggers: string[];
  favoriteBrands: string[];
  cravingsByDay: Record<string, number>;
  cravingLogs: CravingLog[];
  taperPlan: TaperPlan | null;
  cigarettePackPrice: number;
  dailyMgLimit: number;
  monthlyBudget: number;
  defaultSessionMinutes: number;
  currencyCode: string;
  currencySymbol: string;
  language: AppLanguage;
  themePreference: ThemePreference;
  hasCustomizedTheme: boolean;
  hapticsEnabled: boolean;
  autoStartTimer: boolean;
  lowStockThreshold: number;
  showCostMetrics: boolean;
  confirmDestructive: boolean;
  discreetMode: boolean;
  unitDisplay: 'mgPouch' | 'mgGram';
  notificationsEnabled: boolean;
  limitAlertsEnabled: boolean;
  isPro: boolean;
  proPlan: ProPlanId | null;
  userProfile: UserProfile;
  circles: SupportCircle[];
  blockedMemberIds: string[];
  pouchessStats: PouchessStats;

  completeOnboarding: (params: {
    dailyMgLimit: number;
    monthlyBudget: number;
    defaultSessionMinutes: number;
    currencySymbol: string;
    starterProducts: Product[];
    favoriteBrands?: string[];
  }) => void;
  openTin: (params: { product: Product; price?: number; totalPouches?: number; initialRemaining?: number; accentHex?: string }) => void;
  selectTin: (tinId: string) => void;
  adjustTinStock: (tinId: string, delta: number) => void;
  updateActiveTin: (tinId: string, partial: { remainingPouches?: number; totalPouches?: number; purchasePrice?: number }) => void;
  archiveEmptyTin: (tinId: string) => void;
  deleteFinishedTin: (tinId: string) => void;
  deleteActiveTin: (tinId: string) => ActiveTin | null;
  restoreActiveTin: (tin: ActiveTin, select?: boolean) => void;
  logPouch: (options?: { tinId?: string; consumedAt?: Date; trigger?: string; startMouthTimer?: boolean }) => {
    success: boolean;
    emptyTin: boolean;
    logId?: string;
    finishedTin?: { product: Product; purchasePrice: number };
  };
  logCravingResisted: (trigger?: string) => void;
  getTodayCravingsResisted: () => number;
  startTaperPlan: (plan: Omit<TaperPlan, 'startedAt'>) => void;
  stopTaperPlan: () => void;
  syncTaperLimitIfNeeded: () => void;
  importBackup: (rawJson: string) => { ok: true; logsCount: number; tinsCount: number } | { ok: false; error: string };
  attachTriggerToLog: (logId: string, trigger?: string) => void;
  addCustomTrigger: (trigger: string) => void;
  deleteLog: (logId: string) => boolean;
  undoLastLog: () => boolean;
  finishMouthSession: () => void;
  extendMouthSession: (extraMinutes: number) => void;
  addCustomProduct: (product: Product) => void;
  addFavoriteBrand: (brand: string) => void;
  removeFavoriteBrand: (brand: string) => void;
  setFavoriteBrands: (brands: string[]) => void;
  updateSettings: (partial: Partial<Pick<PouchState, 'dailyMgLimit' | 'monthlyBudget' | 'defaultSessionMinutes' | 'currencyCode' | 'currencySymbol' | 'language' | 'themePreference' | 'hapticsEnabled' | 'autoStartTimer' | 'lowStockThreshold' | 'showCostMetrics' | 'confirmDestructive' | 'discreetMode' | 'unitDisplay' | 'hasCompletedOnboarding' | 'cigarettePackPrice' | 'notificationsEnabled' | 'limitAlertsEnabled' | 'isPro' | 'proPlan'>>) => void;
  setProStatus: (isPro: boolean, proPlan?: ProPlanId | null) => void;
  updateProfile: (partial: Partial<UserProfile>) => { ok: boolean; error?: string };
  signInLocal: (params: { displayName: string; handle?: string; email?: string }) => { ok: boolean; error?: string };
  signOutLocal: () => void;
  deleteAccountAndData: () => void;
  createCircle: (name: string) => { ok: true; circle: SupportCircle } | { ok: false; error: string };
  leaveOrDeleteCircle: (circleId: string) => void;
  upsertCircleMember: (circleId: string, member: MemberProgressPayload, isExample?: boolean) => void;
  removeCircleMember: (circleId: string, memberId: string) => void;
  blockAndReportMember: (circleId: string, memberId: string) => void;
  nudgeCircleMember: (circleId: string, memberId: string) => void;
  recordPouchessPuzzleSolved: (puzzleId: string) => void;
  recordPouchessBotWin: () => void;
  resetAll: () => void;

  getAllTriggers: () => string[];
  getTodayLogs: () => PouchLog[];
  getTodayMg: () => number;
  getTodaySpend: () => number;
  getDailySegments: () => DailySegment[];
  getWeeklyCompliance: () => { daysUnderLimit: number; totalActiveDays: number; avgDailyMg: number };
}

const INITIAL_CATALOG_IDS = new Set(INITIAL_CATALOG.map((p) => p.id));

const toLocalDayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function buildFinishedTinRecord(tin: ActiveTin, logs: PouchLog[], remainingPouches: number): FinishedTinRecord {
  const consumedCount = logs.filter((l) => l.tinId === tin.id).length;
  const sharedOrLost = Math.max(0, tin.totalPouches - consumedCount - remainingPouches);
  return {
    id: tin.id,
    product: tin.product,
    purchasePrice: tin.purchasePrice,
    totalPouches: tin.totalPouches,
    pouchesConsumedByUser: consumedCount,
    pouchesSharedOrLost: sharedOrLost,
    openedAt: tin.openedAt,
    finishedAt: new Date().toISOString(),
  };
}

function publishWidgetSnapshot(state: PouchState): void {
  const todayKey = toLocalDayKey(new Date());
  const todayLogs = state.logs.filter((l) => toLocalDayKey(new Date(l.consumedAt)) === todayKey);
  const todayMg = Number(todayLogs.reduce((sum, l) => sum + l.mgConsumed, 0).toFixed(1));
  const selected = state.activeTins.find((t) => t.id === state.selectedTinId) ?? state.activeTins[0] ?? null;
  const sessionEndAt = state.activeSession
    ? new Date(new Date(state.activeSession.startedAt).getTime() + state.activeSession.targetMinutes * 60000).toISOString()
    : null;
  void writeWidgetSnapshot({
    updatedAt: new Date().toISOString(),
    todayMg,
    dailyMgLimit: state.dailyMgLimit,
    todayPouches: todayLogs.length,
    activeTinName: selected ? (state.discreetMode ? 'Activa' : selected.product.name) : null,
    activeTinBrand: selected ? (state.discreetMode ? 'Pouchable' : selected.product.brandName) : null,
    activeTinRemaining: selected?.remainingPouches ?? 0,
    activeTinTotal: selected?.totalPouches ?? 0,
    activeSessionEndAt: sessionEndAt,
    accentHex: selected?.accentHex ?? '#00E5A0',
    discreetMode: state.discreetMode,
  });
}

export const usePouchStore = create<PouchState>()(
  persist(
    (set, get) => ({
      hasCompletedOnboarding: false,
      customProducts: [],
      catalog: INITIAL_CATALOG,
      activeTins: [],
      finishedTins: [],
      selectedTinId: null,
      logs: [],
      activeSession: null,
      customTriggers: [],
      favoriteBrands: [],
      cravingsByDay: {},
      cravingLogs: [],
      taperPlan: null,
      cigarettePackPrice: 5.5,
      dailyMgLimit: 0,
      monthlyBudget: 60,
      defaultSessionMinutes: 30,
      currencyCode: 'EUR',
      currencySymbol: '€',
      language: 'es',
      themePreference: DEFAULT_THEME_PREFERENCE,
      hasCustomizedTheme: false,
      hapticsEnabled: true,
      autoStartTimer: true,
      lowStockThreshold: 3,
      showCostMetrics: true,
      confirmDestructive: true,
      discreetMode: false,
      unitDisplay: 'mgPouch',
      notificationsEnabled: true,
      limitAlertsEnabled: true,
      isPro: false,
      proPlan: null,
      userProfile: createDefaultProfile(),
      circles: [],
      blockedMemberIds: [],
      pouchessStats: INITIAL_POUCHESS_STATS,

      completeOnboarding: ({ dailyMgLimit, monthlyBudget, defaultSessionMinutes, currencySymbol, starterProducts, favoriteBrands }) => {
        const now = Date.now();
        const tins: ActiveTin[] = starterProducts.map((product, idx) => ({
          id: `tin_${now}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          product,
          purchasePrice: product.averagePriceEur,
          totalPouches: product.defaultPouchCount,
          remainingPouches: product.defaultPouchCount,
          openedAt: new Date(now - idx * 60000).toISOString(),
          accentHex: resolveBrandTheme(product).accent,
        }));
        set((state) => ({
          hasCompletedOnboarding: true,
          dailyMgLimit,
          monthlyBudget,
          defaultSessionMinutes,
          currencySymbol,
          favoriteBrands: favoriteBrands ?? state.favoriteBrands,
          activeTins: tins.length > 0 ? tins : state.activeTins,
          selectedTinId: tins[0]?.id ?? state.selectedTinId,
        }));
      },

      openTin: ({ product, price, totalPouches, initialRemaining, accentHex }) => {
        const total = Math.max(1, totalPouches ?? product.defaultPouchCount);
        const remaining = initialRemaining !== undefined ? Math.max(1, Math.min(initialRemaining, total)) : total;
        const resolvedAccent = accentHex ?? resolveBrandTheme(product).accent;
        const newTin: ActiveTin = {
          id: `tin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          product,
          purchasePrice: price ?? product.averagePriceEur,
          totalPouches: total,
          remainingPouches: remaining,
          openedAt: new Date().toISOString(),
          accentHex: resolvedAccent,
        };
        set((state) => ({ activeTins: [newTin, ...state.activeTins], selectedTinId: newTin.id }));
        publishWidgetSnapshot(get());
      },

      selectTin: (tinId) => set({ selectedTinId: tinId }),

      adjustTinStock: (tinId, delta) => {
        const { activeTins, finishedTins, logs, selectedTinId } = get();
        const newlyFinished: FinishedTinRecord[] = [];
        const updated = activeTins
          .map((tin) => {
            if (tin.id !== tinId) return tin;
            const nextRem = Math.max(0, Math.min(tin.totalPouches, tin.remainingPouches + delta));
            if (nextRem === 0) newlyFinished.push(buildFinishedTinRecord(tin, logs, 0));
            return { ...tin, remainingPouches: nextRem };
          })
          .filter((tin) => tin.remainingPouches > 0);
        const nextSelected = updated.some((t) => t.id === selectedTinId) ? selectedTinId : updated[0]?.id ?? null;
        set({
          activeTins: updated,
          finishedTins: newlyFinished.length > 0 ? [...newlyFinished, ...finishedTins] : finishedTins,
          selectedTinId: nextSelected,
        });
        publishWidgetSnapshot(get());
      },

      updateActiveTin: (tinId, partial) => {
        set((state) => ({
          activeTins: state.activeTins.map((tin) => {
            if (tin.id !== tinId) return tin;
            const nextTotal = partial.totalPouches !== undefined
              ? Math.max(1, Math.min(100, Math.round(partial.totalPouches)))
              : tin.totalPouches;
            const rawRem = partial.remainingPouches !== undefined
              ? Math.round(partial.remainingPouches)
              : tin.remainingPouches;
            const nextRemaining = Math.max(1, Math.min(nextTotal, rawRem));
            const nextPrice = partial.purchasePrice !== undefined
              ? Math.max(0, Number(partial.purchasePrice.toFixed(2)))
              : tin.purchasePrice;
            return {
              ...tin,
              totalPouches: nextTotal,
              remainingPouches: nextRemaining,
              purchasePrice: nextPrice,
            };
          }),
        }));
      },

      archiveEmptyTin: (tinId) => {
        const { activeTins, logs, finishedTins, selectedTinId } = get();
        const tin = activeTins.find((t) => t.id === tinId);
        if (!tin) return;
        const record = buildFinishedTinRecord(tin, logs, tin.remainingPouches);
        const remainingActive = activeTins.filter((t) => t.id !== tinId);
        set({
          activeTins: remainingActive,
          finishedTins: [record, ...finishedTins],
          selectedTinId: selectedTinId === tinId ? remainingActive[0]?.id ?? null : selectedTinId,
        });
      },

      deleteFinishedTin: (tinId) =>
        set((state) => ({ finishedTins: state.finishedTins.filter((t) => t.id !== tinId) })),

      deleteActiveTin: (tinId) => {
        const { activeTins, selectedTinId } = get();
        const tin = activeTins.find((t) => t.id === tinId) ?? null;
        if (!tin) return null;
        const rem = activeTins.filter((t) => t.id !== tinId);
        set({ activeTins: rem, selectedTinId: selectedTinId === tinId ? (rem[0]?.id ?? null) : selectedTinId });
        return tin;
      },

      restoreActiveTin: (tin, select = false) => {
        set((st) => st.activeTins.some((t) => t.id === tin.id) ? st : { activeTins: [tin, ...st.activeTins], selectedTinId: select || !st.selectedTinId ? tin.id : st.selectedTinId });
      },

      logPouch: (options) => {
        const {
          activeTins,
          finishedTins,
          selectedTinId,
          logs,
          defaultSessionMinutes,
          activeSession,
          notificationsEnabled,
          limitAlertsEnabled,
          dailyMgLimit,
          discreetMode,
          autoStartTimer,
        } = get();
        const targetId = options?.tinId ?? selectedTinId ?? activeTins[0]?.id;
        const tin = activeTins.find((t) => t.id === targetId);
        if (!tin || tin.remainingPouches <= 0) return { success: false, emptyTin: true };

        const timestamp = options?.consumedAt ?? new Date();
        const isRetroactive = Date.now() - timestamp.getTime() > 5 * 60 * 1000;
        const shouldStartTimer = options?.startMouthTimer ?? (!isRetroactive && autoStartTimer);
        const costPerPouch = Number((tin.purchasePrice / tin.totalPouches).toFixed(4));
        const themeAccent = resolveBrandTheme(tin.product).accent;

        const todayKey = toLocalDayKey(new Date());
        const prevTodayMg = logs
          .filter((l) => toLocalDayKey(new Date(l.consumedAt)) === todayKey)
          .reduce((sum, l) => sum + l.mgConsumed, 0);

        const newLog: PouchLog = {
          id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          tinId: tin.id, productName: tin.product.name, brandName: tin.product.brandName, flavorFamily: tin.product.flavorFamily,
          mgConsumed: tin.product.mgPerPouch, costImputed: costPerPouch, consumedAt: timestamp.toISOString(), accentHex: themeAccent, trigger: options?.trigger,
        };

        const nextRemaining = tin.remainingPouches - 1;
        const updatedTins = activeTins.map((t) => (t.id === tin.id ? { ...t, remainingPouches: nextRemaining } : t)).filter((t) => t.remainingPouches > 0);
        const nextSelected = updatedTins.some((t) => t.id === selectedTinId) ? selectedTinId : updatedTins[0]?.id ?? null;
        const sortedLogs = [newLog, ...logs].sort((a, b) => new Date(b.consumedAt).getTime() - new Date(a.consumedAt).getTime());
        const nextFinished = nextRemaining === 0
          ? [buildFinishedTinRecord(tin, sortedLogs, 0), ...finishedTins]
          : finishedTins;

        const sessionLabel = `${tin.product.brandName} ${tin.product.name}`;

        set({
          activeTins: updatedTins,
          finishedTins: nextFinished,
          selectedTinId: nextSelected,
          logs: sortedLogs,
          activeSession: shouldStartTimer ? { logId: newLog.id, tinId: tin.id, label: sessionLabel, accentHex: themeAccent, startedAt: timestamp.toISOString(), targetMinutes: defaultSessionMinutes } : activeSession,
        });

        if (shouldStartTimer && notificationsEnabled) {
          void scheduleMouthTimerNotification(defaultSessionMinutes, sessionLabel, discreetMode);
        }
        publishWidgetSnapshot(get());
        if (limitAlertsEnabled && dailyMgLimit > 0 && toLocalDayKey(timestamp) === todayKey) {
          const newTodayMg = prevTodayMg + tin.product.mgPerPouch;
          if (newTodayMg >= dailyMgLimit && prevTodayMg < dailyMgLimit) {
            void sendDailyLimitAlert(newTodayMg, dailyMgLimit, 'exceeded', discreetMode);
          } else if (newTodayMg >= dailyMgLimit * 0.85 && prevTodayMg < dailyMgLimit * 0.85) {
            void sendDailyLimitAlert(newTodayMg, dailyMgLimit, 'warning', discreetMode);
          }
        }

        return {
          success: true,
          emptyTin: nextRemaining === 0,
          logId: newLog.id,
          finishedTin: nextRemaining === 0 ? { product: tin.product, purchasePrice: tin.purchasePrice } : undefined,
        };
      },

      logCravingResisted: (trigger) => {
        const now = new Date();
        const key = toLocalDayKey(now);
        const cleanTrigger = trigger?.trim();
        const entry: CravingLog = {
          id: `crv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          resistedAt: now.toISOString(),
          ...(cleanTrigger ? { trigger: cleanTrigger } : {}),
        };
        set((state) => ({
          cravingsByDay: { ...state.cravingsByDay, [key]: (state.cravingsByDay[key] ?? 0) + 1 },
          cravingLogs: [entry, ...state.cravingLogs].slice(0, 500),
        }));
      },

      getTodayCravingsResisted: () => get().cravingsByDay[toLocalDayKey(new Date())] ?? 0,

      startTaperPlan: (planInput) => {
        const cleanPlan: TaperPlan = {
          startMg: Math.max(1, Math.round(planInput.startMg)),
          targetMg: Math.max(0, Math.round(planInput.targetMg)),
          weeks: Math.max(2, Math.min(24, Math.round(planInput.weeks))),
          startedAt: new Date().toISOString(),
          autoApplyLimit: planInput.autoApplyLimit,
        };
        const status = computeTaperStatus(cleanPlan);
        set((state) => ({
          taperPlan: cleanPlan,
          dailyMgLimit: cleanPlan.autoApplyLimit ? status.currentWeekTargetMg : state.dailyMgLimit,
        }));
      },

      stopTaperPlan: () => set({ taperPlan: null }),

      syncTaperLimitIfNeeded: () => {
        const { taperPlan, dailyMgLimit } = get();
        if (!taperPlan || !taperPlan.autoApplyLimit) return;
        const status = computeTaperStatus(taperPlan);
        if (dailyMgLimit !== status.currentWeekTargetMg) {
          set({ dailyMgLimit: status.currentWeekTargetMg });
        }
      },

      importBackup: (rawJson) => {
        try {
          const trimmed = rawJson.trim();
          if (isBackupTooLarge(trimmed)) {
            return { ok: false, error: 'La copia supera el tamaño máximo permitido (5 MB).' };
          }
          const parsed = JSON.parse(trimmed) as Record<string, unknown>;
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return { ok: false, error: 'El JSON no tiene formato de objeto válido.' };
          }
          const hasKnownKeys =
            'logs' in parsed || 'activeTins' in parsed || 'finishedTins' in parsed || 'dailyMgLimit' in parsed;
          if (!hasKnownKeys) {
            return { ok: false, error: 'Este archivo no parece una copia de seguridad de Pouchable.' };
          }

          const nextLogs = sanitizeList(parsed.logs, sanitizeLog, BACKUP_LIMITS.MAX_LOGS) ?? get().logs;
          const nextActiveTins =
            sanitizeList(parsed.activeTins, sanitizeActiveTin, BACKUP_LIMITS.MAX_TINS) ?? get().activeTins;
          const nextFinishedTins =
            sanitizeList(parsed.finishedTins, sanitizeFinishedTin, BACKUP_LIMITS.MAX_TINS) ?? get().finishedTins;
          const nextCustomProducts =
            sanitizeList(parsed.customProducts, sanitizeProduct, BACKUP_LIMITS.MAX_PRODUCTS) ?? get().customProducts;

          const validLangs = new Set<string>(LANGUAGES.map((l) => l.code));
          const parsedLang = cleanStr(parsed.language, 8);
          const nextFavoriteBrands = sanitizeStringList(parsed.favoriteBrands, 60);
          const nextCustomTriggers = sanitizeStringList(parsed.customTriggers, 40);
          const nextCravingsByDay = sanitizeCravingsByDay(parsed.cravingsByDay);
          const nextCravingLogs = sanitizeList(parsed.cravingLogs, sanitizeCravingLog, BACKUP_LIMITS.MAX_LOGS);
          const nextTaperPlan = sanitizeTaperPlan(parsed.taperPlan);
          const nextThemePref = sanitizeThemePreference(parsed.themePreference);
          const nextDailyMgLimit = cleanNum(parsed.dailyMgLimit, 0, 500);
          const nextMonthlyBudget = cleanNum(parsed.monthlyBudget, 0, 10000);
          const nextSessionMins = cleanNum(parsed.defaultSessionMinutes, 5, 120);
          const nextLowStock = cleanNum(parsed.lowStockThreshold, 0, 20);
          const nextCurrencyCode = cleanStr(parsed.currencyCode, 6);
          const nextCurrencySymbol = cleanStr(parsed.currencySymbol, 6);

          set((state) => ({
            hasCompletedOnboarding: true,
            activeTins: nextActiveTins,
            finishedTins: nextFinishedTins,
            logs: nextLogs,
            customProducts: nextCustomProducts,
            catalog: nextCustomProducts.length > 0 ? [...nextCustomProducts, ...INITIAL_CATALOG] : INITIAL_CATALOG,
            selectedTinId: nextActiveTins[0]?.id ?? null,
            favoriteBrands: nextFavoriteBrands ?? state.favoriteBrands,
            customTriggers: nextCustomTriggers ?? state.customTriggers,
            cravingsByDay: nextCravingsByDay ?? state.cravingsByDay,
            cravingLogs: nextCravingLogs ?? state.cravingLogs,
            taperPlan: nextTaperPlan ?? state.taperPlan,
            dailyMgLimit: nextDailyMgLimit !== null ? Math.round(nextDailyMgLimit) : state.dailyMgLimit,
            monthlyBudget: nextMonthlyBudget !== null ? Number(nextMonthlyBudget.toFixed(2)) : state.monthlyBudget,
            defaultSessionMinutes: nextSessionMins !== null ? Math.round(nextSessionMins) : state.defaultSessionMinutes,
            currencyCode: nextCurrencyCode ?? state.currencyCode,
            currencySymbol: nextCurrencySymbol ?? state.currencySymbol,
            language: parsedLang && validLangs.has(parsedLang) ? (parsedLang as AppLanguage) : state.language,
            themePreference: nextThemePref ?? state.themePreference,
            hasCustomizedTheme: nextThemePref ? true : state.hasCustomizedTheme,
            hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : state.hapticsEnabled,
            autoStartTimer: typeof parsed.autoStartTimer === 'boolean' ? parsed.autoStartTimer : state.autoStartTimer,
            lowStockThreshold: nextLowStock !== null ? Math.round(nextLowStock) : state.lowStockThreshold,
            showCostMetrics: typeof parsed.showCostMetrics === 'boolean' ? parsed.showCostMetrics : state.showCostMetrics,
            confirmDestructive:
              typeof parsed.confirmDestructive === 'boolean' ? parsed.confirmDestructive : state.confirmDestructive,
          }));

          publishWidgetSnapshot(get());

          return {
            ok: true,
            logsCount: nextLogs.length,
            tinsCount: nextActiveTins.length + nextFinishedTins.length,
          };
        } catch {
          return { ok: false, error: 'JSON inválido. Revisa que copiaste todo el texto sin cortes.' };
        }
      },

      attachTriggerToLog: (logId, trigger) => set((state) => ({ logs: state.logs.map((l) => (l.id === logId ? { ...l, trigger } : l)) })),

      addCustomTrigger: (trigger) => {
        const clean = trigger.trim();
        if (!clean || get().getAllTriggers().some((t) => t.toLowerCase() === clean.toLowerCase())) return;
        set((state) => ({ customTriggers: [...state.customTriggers, clean] }));
      },

      deleteLog: (logId) => {
        const { logs, activeTins, finishedTins, selectedTinId, activeSession } = get();
        const target = logs.find((l) => l.id === logId);
        if (!target) return false;
        const existingTin = activeTins.find((t) => t.id === target.tinId);
        let updatedTins = activeTins;
        let updatedFinished = finishedTins;
        let nextSelected = selectedTinId;

        if (existingTin) {
          updatedTins = activeTins.map((t) => (t.id === target.tinId ? { ...t, remainingPouches: Math.min(t.totalPouches, t.remainingPouches + 1) } : t));
        } else {
          const archivedTin = finishedTins.find((t) => t.id === target.tinId);
          if (archivedTin) {
            const revived: ActiveTin = {
              id: archivedTin.id,
              product: archivedTin.product,
              purchasePrice: archivedTin.purchasePrice,
              totalPouches: archivedTin.totalPouches,
              remainingPouches: 1,
              openedAt: archivedTin.openedAt,
              accentHex: resolveBrandTheme(archivedTin.product).accent,
            };
            updatedTins = [revived, ...activeTins];
            updatedFinished = finishedTins.filter((t) => t.id !== target.tinId);
            nextSelected = nextSelected ?? revived.id;
          }
        }

        if (activeSession?.logId === logId) {
          void cancelMouthTimerNotification();
        }
        set({
          logs: logs.filter((l) => l.id !== logId),
          activeTins: updatedTins,
          finishedTins: updatedFinished,
          selectedTinId: nextSelected,
          activeSession: activeSession?.logId === logId ? null : activeSession,
        });
        publishWidgetSnapshot(get());
        return true;
      },

      undoLastLog: () => {
        const latest = get().logs[0];
        return latest ? get().deleteLog(latest.id) : false;
      },

      finishMouthSession: () => {
        void cancelMouthTimerNotification();
        set({ activeSession: null });
        publishWidgetSnapshot(get());
      },

      extendMouthSession: (extraMinutes) => {
        const { activeSession, notificationsEnabled, discreetMode } = get();
        if (!activeSession) return;
        const nextTargetMinutes = activeSession.targetMinutes + extraMinutes;
        set({
          activeSession: { ...activeSession, targetMinutes: nextTargetMinutes },
        });
        if (notificationsEnabled) {
          const endMs = new Date(activeSession.startedAt).getTime() + nextTargetMinutes * 60000;
          const remainingMins = Math.max(0.2, (endMs - Date.now()) / 60000);
          void scheduleMouthTimerNotification(remainingMins, activeSession.label, discreetMode);
        }
      },

      addCustomProduct: (product) => set((state) => ({
        customProducts: [product, ...state.customProducts],
        catalog: [product, ...state.customProducts, ...INITIAL_CATALOG],
        favoriteBrands: state.favoriteBrands.includes(product.brandName)
          ? state.favoriteBrands
          : [product.brandName, ...state.favoriteBrands],
      })),

      addFavoriteBrand: (brand) => set((state) => ({
        favoriteBrands: state.favoriteBrands.includes(brand) ? state.favoriteBrands : [...state.favoriteBrands, brand],
      })),

      removeFavoriteBrand: (brand) => set((state) => ({
        favoriteBrands: state.favoriteBrands.filter((b) => b !== brand),
      })),

      setFavoriteBrands: (brands) => set({ favoriteBrands: Array.from(new Set(brands)) }),

      updateSettings: (partial) => {
        if (partial.hapticsEnabled !== undefined) {
          setHapticsEnabled(partial.hapticsEnabled);
        }
        set((state) => ({
          ...state,
          ...partial,
          ...(partial.themePreference ? { hasCustomizedTheme: true } : {}),
        }));
      },

      setProStatus: (isPro, proPlan = null) => set({ isPro, proPlan: isPro ? proPlan : null }),

      updateProfile: (partial) => {
        const cur = get().userProfile;
        const nextName = partial.displayName !== undefined
          ? sanitizeProfileText(partial.displayName, 28)
          : cur.displayName;
        const nextBio = partial.bio !== undefined
          ? sanitizeProfileText(partial.bio, 100)
          : cur.bio;
        if (!nextName) {
          return { ok: false, error: 'Introduce un nombre visible válido.' };
        }
        if (containsBlockedLanguage(nextName) || containsBlockedLanguage(nextBio)) {
          return { ok: false, error: 'El texto incluye palabras no permitidas.' };
        }
        const nextHandle = partial.handle !== undefined
          ? sanitizeHandle(partial.handle)
          : cur.handle;
        const nextEmail = partial.email !== undefined
          ? sanitizeProfileText(partial.email, 80) || undefined
          : cur.email;
        const nextAvatar =
          'avatarUri' in partial
            ? isSafeLocalImageUri(partial.avatarUri)
              ? partial.avatarUri
              : undefined
            : cur.avatarUri;
        const nextColor =
          partial.avatarColor && /^#[0-9a-fA-F]{6}$/.test(partial.avatarColor)
            ? partial.avatarColor
            : cur.avatarColor;
        const nextNameColor =
          'nameColor' in partial
            ? partial.nameColor && /^#[0-9a-fA-F]{6}$/.test(partial.nameColor)
              ? partial.nameColor
              : undefined
            : cur.nameColor;
        const VALID_FRAMES = new Set(['none', 'accent', 'gold', 'neon']);
        const nextFrame =
          partial.avatarFrame && VALID_FRAMES.has(partial.avatarFrame)
            ? partial.avatarFrame
            : cur.avatarFrame ?? 'none';
        const nextBadge =
          'badgeTitle' in partial
            ? partial.badgeTitle
              ? sanitizeProfileText(partial.badgeTitle, 18) || undefined
              : undefined
            : cur.badgeTitle;

        if (nextBadge && containsBlockedLanguage(nextBadge)) {
          return { ok: false, error: 'El título incluye palabras no permitidas.' };
        }

        set({
          userProfile: {
            ...cur,
            ...partial,
            displayName: nextName,
            handle: nextHandle,
            email: nextEmail,
            bio: nextBio,
            avatarUri: nextAvatar,
            avatarColor: nextColor,
            nameColor: nextNameColor,
            avatarFrame: nextFrame,
            badgeTitle: nextBadge,
          },
        });
        return { ok: true };
      },

      signInLocal: ({ displayName, handle, email }) => {
        const cleanName = sanitizeProfileText(displayName, 28);
        if (!cleanName) {
          return { ok: false, error: 'Escribe tu nombre para crear tu perfil.' };
        }
        if (containsBlockedLanguage(cleanName)) {
          return { ok: false, error: 'El nombre incluye palabras no permitidas.' };
        }
        const cur = get().userProfile;
        set({
          userProfile: {
            ...cur,
            signedIn: true,
            displayName: cleanName,
            handle: sanitizeHandle(handle || cleanName),
            email: email ? sanitizeProfileText(email, 80) || undefined : cur.email,
          },
        });
        return { ok: true };
      },

      signOutLocal: () =>
        set((state) => ({
          userProfile: {
            ...state.userProfile,
            signedIn: false,
          },
        })),

      deleteAccountAndData: () => {
        get().resetAll();
      },

      createCircle: (name) => {
        const cleanName = sanitizeProfileText(name, 32);
        if (!cleanName) {
          return { ok: false, error: 'Escribe un nombre para tu círculo.' };
        }
        if (containsBlockedLanguage(cleanName)) {
          return { ok: false, error: 'El nombre incluye palabras no permitidas.' };
        }
        const code = `CIR-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const circle: SupportCircle = {
          id: `cir_${Date.now().toString(36)}`,
          name: cleanName,
          inviteCode: code,
          createdAt: new Date().toISOString(),
          members: [],
        };
        set((state) => ({ circles: [circle, ...state.circles] }));
        return { ok: true, circle };
      },

      leaveOrDeleteCircle: (circleId) =>
        set((state) => ({
          circles: state.circles.filter((c) => c.id !== circleId),
        })),

      upsertCircleMember: (circleId, member, isExample = false) =>
        set((state) => {
          if (state.blockedMemberIds.includes(member.id)) return state;
          return {
            circles: state.circles.map((c) => {
              if (c.id !== circleId) return c;
              const existing = c.members.find((m) => m.id === member.id);
              const nextMember: CircleMember = {
                ...member,
                isExample: isExample || existing?.isExample,
                nudgesReceived: existing?.nudgesReceived ?? 0,
                lastNudgedAt: existing?.lastNudgedAt,
              };
              return {
                ...c,
                members: existing
                  ? c.members.map((m) => (m.id === member.id ? nextMember : m))
                  : [...c.members, nextMember],
              };
            }),
          };
        }),

      removeCircleMember: (circleId, memberId) =>
        set((state) => ({
          circles: state.circles.map((c) =>
            c.id === circleId
              ? { ...c, members: c.members.filter((m) => m.id !== memberId) }
              : c
          ),
        })),

      blockAndReportMember: (circleId, memberId) =>
        set((state) => ({
          blockedMemberIds: state.blockedMemberIds.includes(memberId)
            ? state.blockedMemberIds
            : [...state.blockedMemberIds, memberId],
          circles: state.circles.map((c) =>
            c.id === circleId
              ? { ...c, members: c.members.filter((m) => m.id !== memberId) }
              : c
          ),
        })),

      nudgeCircleMember: (circleId, memberId) =>
        set((state) => ({
          circles: state.circles.map((c) =>
            c.id === circleId
              ? {
                  ...c,
                  members: c.members.map((m) =>
                    m.id === memberId
                      ? { ...m, nudgesReceived: m.nudgesReceived + 1, lastNudgedAt: new Date().toISOString() }
                      : m
                  ),
                }
              : c
          ),
        })),

      recordPouchessPuzzleSolved: (puzzleId) => {
        get().logCravingResisted('Pouchess');
        set((state) => {
          const already = state.pouchessStats.solvedPuzzleIds.includes(puzzleId);
          return {
            pouchessStats: {
              ...state.pouchessStats,
              puzzlesSolved: state.pouchessStats.puzzlesSolved + 1,
              solvedPuzzleIds: already
                ? state.pouchessStats.solvedPuzzleIds
                : [...state.pouchessStats.solvedPuzzleIds, puzzleId],
            },
          };
        });
      },

      recordPouchessBotWin: () =>
        set((state) => ({
          pouchessStats: {
            ...state.pouchessStats,
            botWins: state.pouchessStats.botWins + 1,
          },
        })),

      resetAll: () => {
        setHapticsEnabled(true);
        set({
          hasCompletedOnboarding: false,
          customProducts: [],
          catalog: INITIAL_CATALOG,
          activeTins: [
            { id: 'tin_seed_1', product: INITIAL_CATALOG[0], purchasePrice: INITIAL_CATALOG[0].averagePriceEur, totalPouches: INITIAL_CATALOG[0].defaultPouchCount, remainingPouches: 16, openedAt: new Date(Date.now() - 86400000).toISOString(), accentHex: resolveBrandTheme(INITIAL_CATALOG[0]).accent },
            { id: 'tin_seed_2', product: INITIAL_CATALOG[5], purchasePrice: INITIAL_CATALOG[5].averagePriceEur, totalPouches: INITIAL_CATALOG[5].defaultPouchCount, remainingPouches: 19, openedAt: new Date().toISOString(), accentHex: resolveBrandTheme(INITIAL_CATALOG[5]).accent },
          ],
          finishedTins: [],
          selectedTinId: 'tin_seed_1',
          logs: [],
          activeSession: null,
          customTriggers: [],
          favoriteBrands: [],
          cravingsByDay: {},
          cravingLogs: [],
          taperPlan: null,
          cigarettePackPrice: 5.5,
          dailyMgLimit: 50,
          monthlyBudget: 60,
          defaultSessionMinutes: 30,
          currencyCode: 'EUR',
          currencySymbol: '€',
          language: 'es',
          themePreference: DEFAULT_THEME_PREFERENCE,
          hasCustomizedTheme: false,
          hapticsEnabled: true,
          autoStartTimer: true,
          lowStockThreshold: 3,
          showCostMetrics: true,
          confirmDestructive: true,
          discreetMode: false,
          unitDisplay: 'mgPouch',
          notificationsEnabled: true,
          limitAlertsEnabled: true,
          isPro: false,
          proPlan: null,
          userProfile: createDefaultProfile(),
          circles: [],
          blockedMemberIds: [],
          pouchessStats: INITIAL_POUCHESS_STATS,
        });
      },

      getAllTriggers: () => [...DEFAULT_TRIGGERS, ...get().customTriggers],

      getTodayLogs: () => {
        const todayKey = toLocalDayKey(new Date());
        return get().logs.filter((l) => toLocalDayKey(new Date(l.consumedAt)) === todayKey);
      },

      getTodayMg: () => Number(get().getTodayLogs().reduce((sum, l) => sum + l.mgConsumed, 0).toFixed(1)),

      getTodaySpend: () => Number(get().getTodayLogs().reduce((sum, l) => sum + l.costImputed, 0).toFixed(2)),

      getDailySegments: () => {
        const todayLogs = get().getTodayLogs();
        if (todayLogs.length === 0) return [];
        const map = new Map<string, DailySegment>();
        for (let i = todayLogs.length - 1; i >= 0; i--) {
          const log = todayLogs[i];
          const prev = map.get(log.tinId) ?? { tinId: log.tinId, label: `${log.brandName} ${log.productName}`, accentHex: log.accentHex, mg: 0, count: 0 };
          prev.mg = Number((prev.mg + log.mgConsumed).toFixed(1));
          prev.count += 1;
          map.set(log.tinId, prev);
        }
        return Array.from(map.values());
      },

      getWeeklyCompliance: () => {
        const { logs, dailyMgLimit } = get();
        const recentKeys = new Set<string>();
        for (let i = 0; i < 7; i++) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          recentKeys.add(toLocalDayKey(d));
        }

        const dayTotals = new Map<string, number>();
        for (const l of logs) {
          const key = toLocalDayKey(new Date(l.consumedAt));
          if (recentKeys.has(key)) {
            dayTotals.set(key, (dayTotals.get(key) ?? 0) + l.mgConsumed);
          }
        }

        let daysUnderLimit = 0;
        let sumMg = 0;
        dayTotals.forEach((dayMg) => {
          sumMg += dayMg;
          if (dailyMgLimit <= 0 || dayMg <= dailyMgLimit) daysUnderLimit += 1;
        });

        const totalActiveDays = dayTotals.size;
        return {
          daysUnderLimit,
          totalActiveDays,
          avgDailyMg: totalActiveDays > 0 ? Number((sumMg / totalActiveDays).toFixed(1)) : 0,
        };
      },
    }),
    {
      name: 'pouchable-v1-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        customProducts: state.customProducts,
        activeTins: state.activeTins,
        finishedTins: state.finishedTins,
        selectedTinId: state.selectedTinId,
        logs: state.logs,
        activeSession: state.activeSession,
        customTriggers: state.customTriggers,
        favoriteBrands: state.favoriteBrands,
        cravingsByDay: state.cravingsByDay,
        cravingLogs: state.cravingLogs,
        taperPlan: state.taperPlan,
        cigarettePackPrice: state.cigarettePackPrice,
        dailyMgLimit: state.dailyMgLimit,
        monthlyBudget: state.monthlyBudget,
        defaultSessionMinutes: state.defaultSessionMinutes,
        currencyCode: state.currencyCode,
        currencySymbol: state.currencySymbol,
        language: state.language,
        themePreference: state.themePreference,
        hasCustomizedTheme: state.hasCustomizedTheme,
        hapticsEnabled: state.hapticsEnabled,
        autoStartTimer: state.autoStartTimer,
        lowStockThreshold: state.lowStockThreshold,
        showCostMetrics: state.showCostMetrics,
        confirmDestructive: state.confirmDestructive,
        discreetMode: state.discreetMode,
        unitDisplay: state.unitDisplay,
        notificationsEnabled: state.notificationsEnabled,
        limitAlertsEnabled: state.limitAlertsEnabled,
        isPro: state.isPro,
        proPlan: state.proPlan,
        userProfile: state.userProfile,
        circles: state.circles,
        blockedMemberIds: state.blockedMemberIds,
        pouchessStats: state.pouchessStats,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<PouchState> | undefined) ?? {};
        const legacyCatalog = Array.isArray(persisted.catalog) ? persisted.catalog : [];
        const customProducts = Array.isArray(persisted.customProducts)
          ? persisted.customProducts
          : legacyCatalog.filter((p) => !INITIAL_CATALOG_IDS.has(p.id));
        return {
          ...currentState,
          ...persisted,
          cravingsByDay: persisted.cravingsByDay ?? {},
          cravingLogs: Array.isArray(persisted.cravingLogs) ? persisted.cravingLogs : [],
          taperPlan: persisted.taperPlan ?? null,
          cigarettePackPrice: persisted.cigarettePackPrice ?? 5.5,
          currencyCode: persisted.currencyCode ?? 'EUR',
          language: persisted.language ?? 'es',
          hasCustomizedTheme: persisted.hasCustomizedTheme ?? false,
          themePreference:
            persisted.hasCustomizedTheme && persisted.themePreference
              ? persisted.themePreference
              : DEFAULT_THEME_PREFERENCE,
          hapticsEnabled: persisted.hapticsEnabled ?? true,
          autoStartTimer: persisted.autoStartTimer ?? true,
          lowStockThreshold: persisted.lowStockThreshold ?? 3,
          showCostMetrics: persisted.showCostMetrics ?? true,
          confirmDestructive: persisted.confirmDestructive ?? true,
          notificationsEnabled: persisted.notificationsEnabled ?? true,
          limitAlertsEnabled: persisted.limitAlertsEnabled ?? true,
          isPro: persisted.isPro ?? false,
          proPlan: persisted.proPlan ?? null,
          userProfile: persisted.userProfile ?? createDefaultProfile(),
          circles: Array.isArray(persisted.circles) ? persisted.circles : [],
          blockedMemberIds: Array.isArray(persisted.blockedMemberIds) ? persisted.blockedMemberIds : [],
          pouchessStats: persisted.pouchessStats ?? INITIAL_POUCHESS_STATS,
          customProducts,
          catalog: customProducts.length > 0 ? [...customProducts, ...INITIAL_CATALOG] : INITIAL_CATALOG,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          setHapticsEnabled(state.hapticsEnabled);
          if (state.logs.length > 0 || state.finishedTins.length > 0) {
            state.hasCompletedOnboarding = true;
          }
          state.syncTaperLimitIfNeeded();
          publishWidgetSnapshot(state);
        }
      },
    }
  )
);
