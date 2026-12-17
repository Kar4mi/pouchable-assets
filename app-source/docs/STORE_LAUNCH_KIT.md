# Pouchable · Kit de lanzamiento en tiendas

Documento de referencia para llevar Pouchable de Expo Go a App Store y Google Play.

---

## 1. Free vs. Pro

| Función | Gratis | Pro |
|---|---|---|
| Registro diario en mg, temporizador de sesión, límite diario o modo libre | ✅ | ✅ |
| Latas activas a la vez | 2 | Ilimitadas |
| Marcas descargadas en el catálogo | 3 | Ilimitadas |
| Círculos de apoyo con amigos | 1 círculo (hasta 3 amigos) | Ilimitados (hasta 12 por círculo) |
| Pouchess (ajedrez anti-antojos) | ✅ | ✅ |
| Latas personalizadas | ✅ (cuentan para el límite de activas) | ✅ |
| Temas simples (`mint`, `stealth`) + claro/oscuro | ✅ | ✅ |
| Temas por marca / submarca, presets extra, atmósfera OLED | 🔒 | ✅ |
| Plan de reducción guiado (taper) | 🔒 | ✅ |
| Analítica avanzada (disparadores, horas pico) | 🔒 | ✅ |
| Modo discreto | 🔒 | ✅ |
| Exportar CSV / restaurar copia JSON | 🔒 (exportar JSON sí es gratis) | ✅ |
| 16 idiomas, 50 monedas, antojos, ahorro vs. tabaco | ✅ | ✅ |

La fuente de verdad está en `src/config/entitlements.ts` (`FREE_LIMITS`, `ProFeatureKey`, `PRO_PLANS`).

> Regla de oro: **nunca bloquear el registro básico**. El usuario gratis tiene que poder usar la app a diario sin fricción; Pro mejora, no desbloquea lo esencial.

Guías complementarias listas para usar:
- [Textos finales de App Store y Google Play](STORE_LISTING_COPY.md)
- [Integración exacta de RevenueCat y EAS Build](REVENUECAT_SETUP.md)

### Precios recomendados

| Plan | Precio | Notas |
|---|---|---|
| Mensual | 2,99 € / mes | Sin permanencia |
| Anual | 19,99 € / año | 7 días de prueba gratis · plan destacado ("Ahorra 44%") |
| De por vida | 39,99 € | Pago único |

Usa la tabla de precios automática de cada tienda para el resto de monedas.

---

## 2. Compras in-app (RevenueCat)

Ahora mismo `src/utils/purchases.ts` es un adaptador simulado para que **Expo Go siga funcionando**. `react-native-purchases` necesita un Dev Client, así que solo se instala al pasar a builds de EAS.

1. Crear los productos en App Store Connect y Google Play Console:
   - `pouchable_pro_monthly`, `pouchable_pro_annual` (suscripciones, mismo grupo)
   - `pouchable_pro_lifetime` (no consumible)
2. En RevenueCat: entitlement `pro`, offering `default` con los 3 paquetes.
3. Instalar y compilar:
   ```bash
   npx expo install react-native-purchases
   eas build --profile development --platform ios
   ```
4. Sustituir el cuerpo de `purchaseProPlan` / `restoreProPurchases` por `Purchases.purchasePackage(...)` / `Purchases.restorePurchases()` y llamar a `setProStatus(customerInfo.entitlements.active.pro != null, planId)`.
5. Al arrancar la app, sincronizar con `Purchases.getCustomerInfo()` para que `isPro` no dependa solo del almacenamiento local.
6. El interruptor **Modo prueba Pro** de Ajustes solo aparece con `__DEV__`, así que desaparece solo en producción.

---

## 3. Cumplimiento y textos legales

### Posicionamiento (importante)
Las dos tiendas restringen las apps que **fomentan** el consumo de nicotina. Pouchable tiene que presentarse siempre como una **herramienta de control y reducción**:
- Sin enlaces de compra, tiendas ni afiliados de marcas.
- Las fichas y capturas tienen que hablar de "controlar", "reducir", "conocer tu consumo" y nunca de "descubrir sabores" ni "comprar".
- Las imágenes de las 805 latas se generan con arte vectorial propio (`src/components/CanArtwork.tsx` + `src/data/canDesigns.ts`), sin logos ni fotos comerciales de terceros, con renderizado instantáneo offline y seguro frente a las normas 5.2.1 y 1.4.3 de App Store.

### App Store
- **Clasificación por edad:** la más alta disponible (18+), marcando "Alcohol, tabaco o drogas: frecuente/intenso".
- `ITSAppUsesNonExemptEncryption: false` ✅ (ya está en `app.json`).
- `NSUserNotificationsUsageDescription` ✅.
- `NSPhotoLibraryUsageDescription` ✅ (solo para foto de perfil opcional).
- Botón **"Eliminar cuenta y datos"** (Norma 5.1.1(v)) ✅ en `ProfileModal`.
- Moderación de texto + botones **Reportar / Bloquear** (Norma 1.2 UGC) ✅ en `CirclesModal`.
- **Etiqueta de privacidad:** "Datos no recopilados" (todo se queda en el dispositivo). Si se añade RevenueCat, declarar "Compras · No vinculado a la identidad".
- Pantalla de suscripción: precio, periodo, aviso de renovación automática y enlaces directos a Términos y Privacidad visibles ✅ (`PaywallModal`). **Pendiente:** publicar esos textos en una URL pública para los formularios de App Store Connect / Google Play.

### Google Play
- **Público objetivo:** solo 18+.
- **Seguridad de los datos:** no se recopilan ni se comparten datos; las copias se exportan solo cuando el usuario lo pide.
- **Cuestionario de clasificación de contenido:** responder "sí" a referencias a tabaco/nicotina.

### Dentro de la app (ya hecho)
- Aviso +18 y "no es consejo médico" en el onboarding (`legal.ageNotice`).
- `LegalModal` con Privacidad, Términos y Aviso de salud, accesible desde Ajustes → Información legal y salud y desde `PaywallModal`, con enlace web (`src/config/legal.ts`).
- **Páginas HTML públicas listas en `docs/legal/`** (`index.html`, `privacy.html`, `terms.html`, `health.html`), sincronizadas en `Kar4mi/pouchable-assets/docs/`:
  - Privacidad: `https://kar4mi.github.io/pouchable-assets/privacy.html`
  - Términos: `https://kar4mi.github.io/pouchable-assets/terms.html`
  - Salud: `https://kar4mi.github.io/pouchable-assets/health.html`
  - **GitHub Pages activado** por el usuario en `Kar4mi/pouchable-assets` (`main` → `/docs`).

---

## 4. Builds con EAS

`eas.json` ya tiene los perfiles `development`, `preview` y `production` (`autoIncrement`). Identificador: `com.pouchable.app`.

```bash
npm i -g eas-cli
eas login
eas build:configure
eas build --profile preview --platform android      # APK interno para probar
eas build --profile production --platform all
eas submit --profile production --platform ios
eas submit --profile production --platform android
```

Checklist antes de producción:
- [x] Icono 1024×1024 sin transparencia y splash definitivo
- [x] `version` en `app.json` (1.0.0)
- [ ] Productos de compra creados y aprobados
- [x] GitHub Pages activado en `/docs` (URLs públicas de privacidad y términos listas)
- [x] `npx tsc --noEmit` sin errores
- [x] `npx expo-doctor` 20/20 checks

---

## 5. Widgets y Live Activities (hoja de ruta)

La app ya escribe un snapshot en cada cambio relevante (`src/utils/widgetSnapshot.ts` → clave `@pouchable_widget_snapshot` en AsyncStorage) con mg de hoy, límite, lata activa, bolsas restantes y fin de sesión.

1. **iOS WidgetKit:** pasar el snapshot a un App Group (`group.com.pouchable.app`) con un módulo nativo pequeño o `react-native-shared-group-preferences`, y leerlo desde un widget SwiftUI (`@bacons/apple-targets` para generar el target con Expo).
2. **Live Activity:** cuenta atrás de la sesión en boca en la Dynamic Island usando `activeSessionEndAt`.
3. **Android:** `react-native-android-widget` leyendo el mismo JSON.

Todo esto necesita un Dev Client; no funciona en Expo Go.

---

## 6. ASO y capturas

**Nombre:** Pouchable: Control de nicotina
**Subtítulo (30):** Controla y reduce tus pouches
**Palabras clave (100):** nicotina,pouches,snus,reducir,dejar,mg,contador,registro,hábito,límite,zyn,velo,salud

### Guion de 6 capturas
1. **Hoy:** anillo de mg con la lata activa tematizada → "Sabe exactamente cuánta nicotina tomas"
2. **Latas:** rotación activa con stock → "Tus latas, bolsa a bolsa"
3. **Temas por lata:** la app entera con los colores de una lata → "Tu app, con los colores de tu lata"
4. **Progreso:** semana + plan de reducción → "Reduce poco a poco, sin saltos bruscos"
5. **Antojos y disparadores:** → "Entiende qué te hace consumir"
6. **Privacidad:** → "Sin cuentas. Tus datos se quedan en tu móvil"
