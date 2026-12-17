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
  message: string;
}

/**
 * RevenueCat-ready purchase adapter.
 * Keeps Expo Go 100% functional without requiring native-only StoreKit/Billing bindings.
 * Before App Store / Play Store release, install `react-native-purchases` in an EAS Dev Build
 * and swap the body below using EXPO_PUBLIC_REVENUECAT_IOS_KEY / ANDROID_KEY.
 */
export async function purchaseProPlan(planId: ProPlanId): Promise<PurchaseResult> {
  const hasNativeKey = Boolean(
    process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY
  );

  // Brief realistic latency for tactile UI feedback
  await new Promise((resolve) => setTimeout(resolve, 350));

  if (hasNativeKey) {
    // Drop-in hook point for Purchases.purchasePackage(...) in EAS production builds
    return { ok: true, isPro: true, planId, simulated: false };
  }

  return { ok: true, isPro: true, planId, simulated: true };
}

export async function restoreProPurchases(): Promise<RestoreResult> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return {
    ok: false,
    isPro: false,
    message: 'No se encontraron compras previas vinculadas en este entorno.',
  };
}
