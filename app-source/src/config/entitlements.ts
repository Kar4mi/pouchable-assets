export const FREE_LIMITS = {
  maxActiveTins: 2,
  maxDownloadedBrands: 3,
  maxGroups: 1,
  maxMembersPerGroup: 3,
  freePresets: ['mint', 'stealth'] as const,
} as const;

export type ProPlanId = 'annual' | 'monthly' | 'lifetime';

export type ProFeatureKey =
  | 'unlimited_tins'
  | 'unlimited_brands'
  | 'can_themes'
  | 'taper_plan'
  | 'advanced_analytics'
  | 'discreet_mode'
  | 'csv_and_restore'
  | 'unlimited_circles'
  | 'pro_profile'
  | 'pouchess_pro';

export interface ProPlanSpec {
  id: ProPlanId;
  titleKey: 'paywall.annual' | 'paywall.monthly' | 'paywall.lifetime';
  priceUsdEquiv: string;
  periodLabelEs: string;
  periodLabelEn: string;
  badgeEs?: string;
  badgeEn?: string;
  hasTrial: boolean;
}

export const PRO_PLANS: ProPlanSpec[] = [
  {
    id: 'annual',
    titleKey: 'paywall.annual',
    priceUsdEquiv: '19.99',
    periodLabelEs: '/ año · 7 días gratis',
    periodLabelEn: '/ year · 7 days free',
    badgeEs: 'Ahorra 44%',
    badgeEn: 'Save 44%',
    hasTrial: true,
  },
  {
    id: 'monthly',
    titleKey: 'paywall.monthly',
    priceUsdEquiv: '2.99',
    periodLabelEs: '/ mes · Sin permanencia',
    periodLabelEn: '/ month · Cancel anytime',
    hasTrial: false,
  },
  {
    id: 'lifetime',
    titleKey: 'paywall.lifetime',
    priceUsdEquiv: '39.99',
    periodLabelEs: 'Pago único · Para siempre',
    periodLabelEn: 'One-time · Forever',
    hasTrial: false,
  },
];

export const FEATURE_CONTEXT_COPY: Record<
  ProFeatureKey,
  { es: string; en: string }
> = {
  unlimited_tins: {
    es: 'La versión gratuita incluye hasta 2 latas abiertas simultáneas.',
    en: 'The free plan includes up to 2 open tins at the same time.',
  },
  unlimited_brands: {
    es: 'La versión gratuita permite descargar hasta 3 marcas en tu catálogo.',
    en: 'The free plan lets you download up to 3 brands in your catalog.',
  },
  can_themes: {
    es: 'Desbloquea temas reales inspirados en cada marca, submarca y sabor, más modo OLED.',
    en: 'Unlock authentic themes inspired by every brand, sub-brand, and flavor, plus pure OLED.',
  },
  taper_plan: {
    es: 'Crea un plan guiado de reducción semanal automático con Pouchable Pro.',
    en: 'Build a guided weekly step-down tapering plan with Pouchable Pro.',
  },
  advanced_analytics: {
    es: 'Descubre tus disparadores principales y horas pico de consumo con Pouchable Pro.',
    en: 'Discover your top triggers and peak consumption hours with Pouchable Pro.',
  },
  discreet_mode: {
    es: 'Oculta marcas, sabores y notificaciones comprometedoras con el Modo Discreto Pro.',
    en: 'Hide brand names, flavors, and sensitive notification text with Pro Discreet Mode.',
  },
  csv_and_restore: {
    es: 'Exporta hojas CSV completas y restaura copias JSON entre dispositivos con Pro.',
    en: 'Export full CSV spreadsheets and restore JSON backups across devices with Pro.',
  },
  unlimited_circles: {
    es: 'Gratis incluye 1 círculo con hasta 3 amigos. Pro desbloquea círculos ilimitados y hasta 12 miembros.',
    en: 'Free includes 1 circle with up to 3 friends. Pro unlocks unlimited circles and up to 12 members.',
  },
  pro_profile: {
    es: 'Personaliza el color de tu nombre, marco dorado/neón e insignia exclusiva con Pouchable Pro.',
    en: 'Customize your display name color, gold/neon avatar frame, and custom badge with Pouchable Pro.',
  },
  pouchess_pro: {
    es: 'Desbloquea el modo Imposible con Stockfish real y tableros premium de Madera y Obsidiana con Pro.',
    en: 'Unlock Impossible mode powered by Stockfish plus Wood & Obsidian boards with Pouchable Pro.',
  },
};

export function isFreeSimplePreset(presetId: string): boolean {
  return (FREE_LIMITS.freePresets as readonly string[]).includes(presetId);
}
