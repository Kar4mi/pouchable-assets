import { Platform } from 'react-native';
import { ProPlanId } from '../config/entitlements';

export interface PurchaseResult {
  ok: boolean;
  isPro: boolean;
  planId?: ProPlanId;
  simulated?: boolean;
  error?: string;
}

export interface RestoreResult {
  ok: boolean;
  isPro: boolean;
  planId?: ProPlanId | null;
  message: string;
}

export interface NativePurchasesAdapter {
  configure: (apiKey: string) => Promise<void>;
  purchasePlan: (planId: ProPlanId) => Promise<PurchaseResult>;
  restore: () => Promise<RestoreResult>;
  getEntitlement: () => Promise<{ active: boolean; planId: ProPlanId | null } | null>;
}

let nativeAdapter: NativePurchasesAdapter | null = null;
let configured = false;

/**
 * In an EAS Development / Production build (once `react-native-purchases` is installed),
 * call `registerNativePurchases(adapter)` before app mount to route billing through StoreKit/Billing.
 * Keeping this dynamic avoids breaking Metro in Expo Go where `react-native-purchases` is absent.
 */
export function registerNativePurchases(adapter: NativePurchasesAdapter): void {
  nativeAdapter = adapter;
}

function getPlatformApiKey(): string | undefined {
  return Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
}

export async function initPurchases(): Promise<void> {
  if (configured || !nativeAdapter) return;
  const apiKey = getPlatformApiKey()?.trim();
  if (!apiKey) return;
  try {
    await nativeAdapter.configure(apiKey);
    configured = true;
  } catch {
    configured = false;
  }
}

export async function syncProEntitlement(): Promise<{ active: boolean; planId: ProPlanId | null } | null> {
  if (!nativeAdapter || !configured) return null;
  try {
    return await nativeAdapter.getEntitlement();
  } catch {
    return null;
  }
}

export async function purchaseProPlan(planId: ProPlanId): Promise<PurchaseResult> {
  if (nativeAdapter && configured) {
    return nativeAdapter.purchasePlan(planId);
  }

  await new Promise((resolve) => setTimeout(resolve, 350));
  return { ok: true, isPro: true, planId, simulated: true };
}

export async function restoreProPurchases(): Promise<RestoreResult> {
  if (nativeAdapter && configured) {
    return nativeAdapter.restore();
  }

  await new Promise((resolve) => setTimeout(resolve, 300));
  return {
    ok: false,
    isPro: false,
    message: 'No se encontraron compras previas vinculadas en este entorno.',
  };
}
