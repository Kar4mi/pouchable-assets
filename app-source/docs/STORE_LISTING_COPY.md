# Pouchable · Textos listos para App Store y Google Play

Copia y pega estos textos en **App Store Connect** y **Google Play Console**. Todo el enfoque está redactado como herramienta de **control, registro personal y reducción de consumo** (sin promocionar ni facilitar la compra de nicotina).

---

## 1. Apple App Store (`es-ES` · Español)

- **Nombre (máx. 30 caracteres):**
  `Pouchable: Control de pouches` *(29 chars)*
- **Subtítulo (máx. 30 caracteres):**
  `Controla y reduce tu consumo` *(28 chars)*
- **Texto promocional (máx. 170 caracteres):**
  `Registra tus miligramos diarios, gestiona tus latas, mide cada sesión con temporizador y sigue un plan de reducción gradual. 100% privado en tu móvil.` *(154 chars)*
- **Palabras clave (máx. 100 caracteres):**
  `nicotina,pouches,snus,reducir,dejar,mg,contador,registro,hábito,límite,ahorro,sesión,salud` *(89 chars)*
- **URL de Privacidad:**
  `https://kar4mi.github.io/pouchable-assets/privacy.html`
- **URL de Soporte / Términos:**
  `https://kar4mi.github.io/pouchable-assets/`

### Descripción (`es-ES`)
```text
Pouchable te ayuda a tener conciencia real de cuánta nicotina consumes en pouches y a reducirla a tu ritmo, sin cuentas obligatorias ni rastreadores.

QUÉ PUEDES HACER EN POUCHABLE
• Control diario en miligramos (mg): visualiza tu consumo del día, marca tu límite personal o usa el modo libre sin tope.
• Temporizador de sesión: controla cuánto tiempo llevas cada pouch y recibe un aviso discreto al terminar.
• Gestión de latas y rotación: lleva la cuenta exacta de las bolsas que quedan, registra si compartiste alguna y controla tu gasto mensual.
• Antojos y disparadores: registra cada antojo superado y detecta qué momentos o franjas horarias disparan tu consumo.
• Ahorro frente al tabaco: compara automáticamente cuánto dinero estás ahorrando cada semana.
• 100% local-first: todos tus datos se guardan en tu dispositivo. Sin registros ni servidores externos.

POUCHABLE PRO (OPCIONAL)
• Latas activas y marcas descargadas ilimitadas.
• Plan de reducción guiado por semanas con ajuste automático de tu límite diario.
• Analítica de disparadores principales y horas pico.
• Temas visuales completos por lata/sabor y modo OLED puro.
• Modo discreto, exportación CSV y restauración de copias JSON.

AVISO DE SALUD (+18)
Aplicación informativa destinada exclusivamente a adultos mayores de 18 años. La nicotina es una sustancia adictiva. Pouchable no ofrece consejo médico ni sustituye la orientación de un profesional sanitario.
```

### Novedades versión `1.0.0` (`es-ES`)
```text
Lanzamiento inicial de Pouchable: registro diario de mg, gestión de latas, temporizador de sesión, registro de antojos, plan de reducción semanal, 16 idiomas, 50 monedas y almacenamiento 100% local.
```

---

## 2. Apple App Store (`en-US` · English)

- **Name (max 30 chars):**
  `Pouchable: Nicotine Tracker` *(27 chars)*
- **Subtitle (max 30 chars):**
  `Track & taper your pouches` *(26 chars)*
- **Promotional Text (max 170 chars):**
  `Track your daily milligrams, manage open tins, time every session and follow a gentle weekly taper plan. 100% private and stored on your device.` *(146 chars)*
- **Keywords (max 100 chars):**
  `nicotine,pouches,snus,taper,quit,mg,tracker,counter,habit,limit,savings,timer,moderation` *(86 chars)*

### Description (`en-US`)
```text
Pouchable gives you clear visibility into your daily nicotine pouch intake and helps you moderate or taper at your own pace—with zero accounts and zero tracking.

KEY FEATURES
• Daily mg tracking: see your exact milligram intake each day, set a custom daily cap or track freely without limits.
• Session timer: track how long each pouch is active and get a gentle notification when your session ends.
• Tin rotation & stock: keep an accurate count of remaining pouches, shared pouches and monthly spending.
• Cravings & triggers: log resisted cravings and spot the moments that trigger your habit.
• Savings vs. smoking: see how much money you save compared to traditional cigarettes.
• 100% local-first: your logs stay strictly on your phone. No accounts, no cloud profiling.

POUCHABLE PRO (OPTIONAL)
• Unlimited active tins and downloaded catalog brands.
• Guided weekly taper plans with automatic daily target step-downs.
• Top triggers and peak hours analytics.
• Custom can-inspired color themes and pure OLED mode.
• Discreet mode, CSV spreadsheet export and JSON backup restore.

HEALTH NOTICE (18+)
Strictly for adults aged 18+. Nicotine is an addictive substance. Pouchable is a personal tracking tool and does not provide medical advice.
```

### What's New `1.0.0` (`en-US`)
```text
Initial release of Pouchable: daily mg tracker, tin rotation, session timer, craving log, weekly tapering plan, 16 languages, 50 currencies and 100% local storage.
```

---

## 3. Notas para el revisor de Apple (App Review Notes)

```text
Pouchable is an adult (18+) personal harm-reduction and nicotine-intake tracking utility. It does NOT sell, promote, link to or facilitate purchasing any nicotine or tobacco products. All product names/artwork serve strictly for personal identification when logging intake.

No user account or sign-in is required; all user tracking data is stored locally on the device. Users can test the entire core tracking flow immediately after completing or skipping the initial onboarding.
```

- **Clasificación por edad recomendada (App Store & Google Play):** Solo adultos (`18+`), marcando frecuencia intensa/frecuente en referencias a tabaco/nicotina.

---

## 4. Google Play Console (`es-ES` y `en-US`)

- **Nombre de la app (`es-ES`, máx. 30):** `Pouchable: Control de pouches` *(29 chars)*
- **Descripción corta (`es-ES`, máx. 80):**
  `Registra tus pouches en mg, controla tus latas y reduce tu dosis sin cuentas.` *(77 chars)*
- **App Name (`en-US`, max 30):** `Pouchable: Nicotine Tracker` *(27 chars)*
- **Short Description (`en-US`, max 80):**
  `Track your pouches in mg, manage tins and taper your intake—100% private.` *(73 chars)*
- **Descripción completa:** usa los mismos bloques de descripción de App Store anteriores.
- **Seguridad de los datos (Google Play Data Safety):**
  - ¿Recopila o comparte datos de usuario la app? **No** (todos los datos de hábito permanecen en `AsyncStorage` del dispositivo).
  - Si activas RevenueCat con compras in-app: declarar únicamente **Historial de compras** (procesado cifrado en tránsito, necesario para verificar la suscripción Pro, no vinculado a cuentas propias ni compartido para publicidad).
