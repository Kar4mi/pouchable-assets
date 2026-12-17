# Pouchable · Guía rápida de RevenueCat y EAS Build

La app funciona hoy al 100% en Expo Go gracias al puente `NativePurchasesAdapter` de [purchases.ts](../src/utils/purchases.ts). Cuando quieras generar builds nativas para App Store y Google Play con pagos reales, sigue estos pasos.

---

## 1. Productos en App Store Connect y Google Play Console

Crea estos 3 productos con los mismos identificadores en ambas tiendas:

| Tipo | ID sugerido | Precio ref. |
|---|---|---|
| Suscripción mensual | `pouchable_pro_monthly` | 2,99 € / mes |
| Suscripción anual | `pouchable_pro_annual` | 19,99 € / año (7 días gratis) |
| Pago único (Lifetime) | `pouchable_pro_lifetime` | 39,99 € |

En **RevenueCat**:
1. Crea el entitlement **`pro`** y asígnale los 3 productos.
2. En el Offering **`default`**, configura los paquetes estándar `$rc_annual`, `$rc_monthly` y `$rc_lifetime` (o mapea por ID).
3. Copia tus 2 claves públicas en `.env` (partiendo de `.env.example`):
   ```env
   EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_xxxxxxxx
   EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_xxxxxxxx
   ```

---

## 2. Instalar `react-native-purchases` y conectar el adaptador

> ⚠️ Una vez instalado este paquete nativo, **Expo Go ya no sirve**; necesitarás una build de desarrollo (`eas build --profile development`).

1. Instala el SDK:
   ```bash
   npx expo install react-native-purchases
   ```
2. Crea `src/utils/revenueCatAdapter.ts`:
   ```ts
   import Purchases, { LOG_LEVEL } from 'react-native-purchases';
   import type { ProPlanId } from '../config/entitlements';
   import type { NativePurchasesAdapter } from './purchases';

   const ENTITLEMENT_ID = 'pro';

   const PLAN_PRODUCT_HINTS: Record<ProPlanId, string[]> = {
     annual: ['$rc_annual', 'annual', 'pouchable_pro_annual'],
     monthly: ['$rc_monthly', 'monthly', 'pouchable_pro_monthly'],
     lifetime: ['$rc_lifetime', 'lifetime', 'pouchable_pro_lifetime'],
   };

   function resolvePlanFromCustomerInfo(productId?: string | null): ProPlanId | null {
     if (!productId) return 'annual';
     const lower = productId.toLowerCase();
     if (lower.includes('lifetime')) return 'lifetime';
     if (lower.includes('month')) return 'monthly';
     return 'annual';
   }

   export const revenueCatAdapter: NativePurchasesAdapter = {
     configure: async (apiKey: string) => {
       if (__DEV__) {
         await Purchases.setLogLevel(LOG_LEVEL.WARN);
       }
       Purchases.configure({ apiKey });
     },

     getEntitlement: async () => {
       const info = await Purchases.getCustomerInfo();
       const active = info.entitlements.active[ENTITLEMENT_ID];
       if (!active) return { active: false, planId: null };
       return {
         active: true,
         planId: resolvePlanFromCustomerInfo(active.productIdentifier),
       };
     },

     purchasePlan: async (planId: ProPlanId) => {
       try {
         const offerings = await Purchases.getOfferings();
         const packages = offerings.current?.availablePackages ?? [];
         const hints = PLAN_PRODUCT_HINTS[planId];
         const pkg = packages.find(
           (p) =>
             hints.includes(p.identifier) ||
             hints.some((h) => p.product.identifier.toLowerCase().includes(h))
         );
         if (!pkg) {
           return { ok: false, isPro: false, error: 'Plan no disponible en la tienda.' };
         }
         const { customerInfo } = await Purchases.purchasePackage(pkg);
         const active = Boolean(customerInfo.entitlements.active[ENTITLEMENT_ID]);
         return { ok: active, isPro: active, planId, simulated: false };
       } catch (err: unknown) {
         const e = err as { userCancelled?: boolean; message?: string };
         if (e?.userCancelled) {
           return { ok: false, isPro: false, error: 'Compra cancelada.' };
         }
         return { ok: false, isPro: false, error: e?.message ?? 'Error al procesar la compra.' };
       }
     },

     restore: async () => {
       try {
         const info = await Purchases.restorePurchases();
         const active = info.entitlements.active[ENTITLEMENT_ID];
         if (active) {
           return {
             ok: true,
             isPro: true,
             planId: resolvePlanFromCustomerInfo(active.productIdentifier),
             message: 'Suscripción restaurada.',
           };
         }
         return { ok: false, isPro: false, planId: null, message: 'No hay compras activas.' };
       } catch {
         return { ok: false, isPro: false, planId: null, message: 'Error al restaurar compras.' };
       }
     },
   };
   ```
3. En `app/_layout.tsx`, justo antes de llamar a `initPurchases()` dentro del `useEffect`:
   ```ts
   import { registerNativePurchases, initPurchases, syncProEntitlement } from '../src/utils/purchases';
   import { revenueCatAdapter } from '../src/utils/revenueCatAdapter';

   // Dentro de useEffect:
   registerNativePurchases(revenueCatAdapter);
   ```

---

## 3. Comandos de EAS Build

```bash
# 1. Iniciar sesión en Expo (solo la primera vez)
npx --yes eas-cli@latest login

# 2. Vincular proyecto EAS
npx --yes eas-cli@latest build:configure

# 3. Development build para probar compras reales / widgets en móvil físico
npx --yes eas-cli@latest build --profile development --platform all

# 4. Preview APK para instalar rápido en Android sin Play Store
npx --yes eas-cli@latest build --profile preview --platform android

# 5. Builds finales de producción para tiendas
npx --yes eas-cli@latest build --profile production --platform all
```
