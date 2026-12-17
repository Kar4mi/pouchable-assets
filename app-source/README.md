# Pouchable

Aplicación móvil local-first para registrar, controlar y reducir el consumo de nicotine pouches, con temas dinámicos por lata y analítica personal.

## Stack

- **Framework:** Expo SDK 58 · Expo Router · React Native 0.88 · TypeScript
- **Estado:** Zustand con persistencia en `AsyncStorage`
- **Estética e imágenes:** `expo-image`, `react-native-reanimated`, `react-native-svg`, `expo-haptics`, carga de imágenes bajo demanda

## Estructura

- `app/`: pantallas y navegación (`index`, `two`, `progress`, `settings`)
- `src/components/`: modales (`OnboardingModal`, `PaywallModal`, `LegalModal`, `ThemeStudioModal`, `BrandCatalogModal`), reloj biométrico y dock flotante
- `src/store/`: estado global (`usePouchStore.ts`)
- `src/theme/`: tokens y paleta dinámica por marca/submarca/sabor (`brandThemes.ts`)
- `src/data/`: catálogo base, monedas, imágenes locales y descarga bajo demanda
- `src/i18n/`: traducción multi-idioma (`translations.ts`)
- `src/utils/`: sanitización de copias JSON/CSV, notificaciones, hápticos, compras y snapshot para widgets
- `docs/`: documentación de lanzamiento en App Store y Google Play ([STORE_LAUNCH_KIT.md](docs/STORE_LAUNCH_KIT.md))

## Comandos

```bash
npm install
npx expo start
npx tsc --noEmit
```
