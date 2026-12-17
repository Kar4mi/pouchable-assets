import { Product } from '../data/catalog';
import { getProductSubBrand } from '../data/subBrands';
import { Palette } from './tokens';

export type ThemeMode = 'dynamic' | 'brand' | 'preset';
export type ThemeAtmosphere = 'vivid' | 'subtle' | 'oled';
export type SimpleThemeId =
  | 'mint'
  | 'cyan'
  | 'crimson'
  | 'violet'
  | 'gold'
  | 'rose'
  | 'stealth';

export type CanShell = 'light' | 'dark' | 'crimson' | 'navy';

export interface ThemePreference {
  mode: ThemeMode;
  presetId: SimpleThemeId;
  brandName?: string;
  subBrand?: string;
  flavorAccent?: string;
  atmosphere: ThemeAtmosphere;
}

export interface BrandTheme {
  id: string;
  label: string;
  isLight: boolean;
  accent: string;
  secondaryAccent: string;
  accentSoft: string;
  accentBorder: string;
  glow: string;
  canvasTint: string;
  surfaceTint: string;
  surface2: string;
  surface3: string;
  dockBg: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnAccent: string;
  hairline: string;
  hairlineStrong: string;
  atmosphere: ThemeAtmosphere;
}

export const DEFAULT_THEME_PREFERENCE: ThemePreference = {
  mode: 'preset',
  presetId: 'mint',
  atmosphere: 'subtle',
};

export const SIMPLE_THEMES: {
  id: SimpleThemeId;
  name: string;
  accent: string;
  secondary: string;
}[] = [
  { id: 'mint', name: 'OLED Mint', accent: '#00E5A0', secondary: '#00B8FF' },
  { id: 'cyan', name: 'Arctic Cyan', accent: '#00B8FF', secondary: '#6366F1' },
  { id: 'crimson', name: 'Crimson Ember', accent: '#FF4D6D', secondary: '#F97316' },
  { id: 'violet', name: 'Royal Violet', accent: '#A855F7', secondary: '#EC4899' },
  { id: 'gold', name: 'Solar Gold', accent: '#F5B942', secondary: '#F97316' },
  { id: 'rose', name: 'Rose Pulse', accent: '#EC4899', secondary: '#8B5CF6' },
  { id: 'stealth', name: 'Stealth Mono', accent: '#E5E7EB', secondary: '#94A3B8' },
];

export const FLAVOR_SWATCHES: { id: string; name: string; hex?: string }[] = [
  { id: 'auto', name: 'Auto' },
  { id: 'ice', name: 'Hielo', hex: '#06B6D4' },
  { id: 'cherry', name: 'Cereza', hex: '#F43F5E' },
  { id: 'mango', name: 'Mango', hex: '#F97316' },
  { id: 'grape', name: 'Uva', hex: '#8B5CF6' },
  { id: 'lime', name: 'Lima', hex: '#10B981' },
  { id: 'banana', name: 'Banana', hex: '#EAB308' },
  { id: 'pink', name: 'Chicle', hex: '#EC4899' },
];

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 229, 160];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(baseHex: string, tintHex: string, ratio: number): string {
  const [r1, g1, b1] = parseHex(baseHex);
  const [r2, g2, b2] = parseHex(tintHex);
  const r = Math.round(r1 * (1 - ratio) + r2 * ratio);
  const g = Math.round(g1 * (1 - ratio) + g2 * ratio);
  const b = Math.round(b1 * (1 - ratio) + b2 * ratio);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function getContrastOnAccent(accentHex: string): string {
  const [r, g, b] = parseHex(accentHex);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum > 152 ? '#07100D' : '#FFFFFF';
}

export function resolveFlavorColor(product?: Product | null): string | null {
  if (!product) return null;
  const text = `${product.name} ${product.flavorFamily}`.toLowerCase();

  if (
    text.includes('grape') ||
    text.includes('blueberry') ||
    text.includes('blackberry') ||
    text.includes('violet') ||
    text.includes('blackcurrant') ||
    text.includes('acai') ||
    text.includes('cassis')
  ) {
    return '#8B5CF6';
  }
  if (
    text.includes('cherry') ||
    text.includes('strawberry') ||
    text.includes('raspberry') ||
    text.includes('watermelon') ||
    text.includes('berry') ||
    text.includes('pomegranate') ||
    text.includes('rose') ||
    text.includes('ruby')
  ) {
    return '#F43F5E';
  }
  if (
    text.includes('bubblegum') ||
    text.includes('pink') ||
    text.includes('cheesecake') ||
    text.includes('lychee') ||
    text.includes('lollipop')
  ) {
    return '#EC4899';
  }
  if (
    text.includes('mango') ||
    text.includes('peach') ||
    text.includes('orange') ||
    text.includes('tangerine') ||
    text.includes('passion') ||
    text.includes('tropical') ||
    text.includes('habanero') ||
    text.includes('chili') ||
    text.includes('jalapeño') ||
    text.includes('hot')
  ) {
    return '#F97316';
  }
  if (
    text.includes('lemon') ||
    text.includes('citrus') ||
    text.includes('banana') ||
    text.includes('pineapple') ||
    text.includes('honey') ||
    text.includes('ginger')
  ) {
    return '#EAB308';
  }
  if (
    text.includes('apple') ||
    text.includes('kiwi') ||
    text.includes('lime') ||
    text.includes('pear') ||
    text.includes('cactus') ||
    text.includes('spearmint') ||
    text.includes('emerald') ||
    text.includes('green')
  ) {
    return '#10B981';
  }
  if (
    text.includes('coffee') ||
    text.includes('cappuccino') ||
    text.includes('espresso') ||
    text.includes('cola') ||
    text.includes('cinnamon') ||
    text.includes('irish') ||
    text.includes('chai')
  ) {
    return '#D97706';
  }
  if (text.includes('liquorice') || text.includes('licorice')) {
    return '#64748B';
  }
  if (
    text.includes('ice') ||
    text.includes('frost') ||
    text.includes('freeze') ||
    text.includes('menthol') ||
    text.includes('cool') ||
    text.includes('polar') ||
    text.includes('peppermint') ||
    text.includes('mint') ||
    text.includes('arctic')
  ) {
    return '#06B6D4';
  }
  return null;
}

interface CanSpec {
  shell: CanShell;
  accent: string;
  secondary: string;
}

function resolveCanSpec(
  brandName: string,
  subBrand?: string,
  fallbackAccent?: string
): CanSpec {
  const b = brandName.trim().toLowerCase();
  const s = (subBrand ?? '').trim().toLowerCase();

  if (b === 'pablo') {
    if (s === 'exclusive') return { shell: 'light', accent: '#DC2626', secondary: '#06B6D4' };
    if (s === 'gold') return { shell: 'dark', accent: '#EAB308', secondary: '#F97316' };
    if (s === 'red') return { shell: 'crimson', accent: '#EF4444', secondary: '#FFFFFF' };
    return { shell: 'light', accent: '#DC2626', secondary: '#0284C7' };
  }

  if (b === 'cuba') {
    if (s === 'black') return { shell: 'dark', accent: '#F97316', secondary: '#EF4444' };
    if (s === 'white') return { shell: 'light', accent: '#0284C7', secondary: '#38BDF8' };
    if (s === 'ninja') return { shell: 'dark', accent: '#10B981', secondary: '#06B6D4' };
    if (s === 'exclusive') return { shell: 'dark', accent: '#EAB308', secondary: '#A855F7' };
    return { shell: 'dark', accent: '#F97316', secondary: '#38BDF8' };
  }

  if (b === 'killa') {
    if (s === 'exclusive') return { shell: 'dark', accent: '#C026D3', secondary: '#EC4899' };
    return { shell: 'light', accent: '#E11D48', secondary: '#2563EB' };
  }

  if (b === 'velo') {
    if (s === 'shift') return { shell: 'navy', accent: '#6366F1', secondary: '#00B8FF' };
    if (s === 'freezing') return { shell: 'navy', accent: '#0EA5E9', secondary: '#67E8F9' };
    if (s === 'flame') return { shell: 'dark', accent: '#FB7185', secondary: '#F97316' };
    return { shell: 'light', accent: '#0057D9', secondary: '#00B8FF' };
  }

  if (b === 'zyn') {
    if (s === 'mini dry') return { shell: 'light', accent: '#0D9488', secondary: '#0284C7' };
    return { shell: 'light', accent: '#009E73', secondary: '#00B8FF' };
  }

  if (b === 'iceberg') {
    if (s === 'arasaka') return { shell: 'dark', accent: '#FF2A6D', secondary: '#A855F7' };
    if (s === 'gum') return { shell: 'dark', accent: '#EC4899', secondary: '#A855F7' };
    if (s === 'black & emerald') return { shell: 'dark', accent: '#10B981', secondary: '#34D399' };
    return { shell: 'dark', accent: '#00D2FF', secondary: '#3B82F6' };
  }

  if (b === 'loop') {
    if (s === 'hot & spicy') return { shell: 'dark', accent: '#F97316', secondary: '#EF4444' };
    if (s === 'mint') return { shell: 'dark', accent: '#10B981', secondary: '#38BDF8' };
    if (s === 'mini') return { shell: 'dark', accent: '#EAB308', secondary: '#FB923C' };
    return { shell: 'dark', accent: '#FB923C', secondary: '#06B6D4' };
  }

  if (b === 'ace') {
    if (s === 'ace x') return { shell: 'dark', accent: '#818CF8', secondary: '#06B6D4' };
    return { shell: 'light', accent: '#2563EB', secondary: '#06B6D4' };
  }

  if (b === 'lucy') {
    if (s === 'breakers') return { shell: 'light', accent: '#E11D48', secondary: '#F59E0B' };
    return { shell: 'light', accent: '#F43F5E', secondary: '#F59E0B' };
  }

  if (b === 'fumi') {
    if (s === 'fiery') return { shell: 'dark', accent: '#F97316', secondary: '#EF4444' };
    if (s === 'salty') return { shell: 'dark', accent: '#EC4899', secondary: '#A855F7' };
    return { shell: 'light', accent: '#0284C7', secondary: '#10B981' };
  }

  if (b === 'siberia') return { shell: 'crimson', accent: '#EF4444', secondary: '#E2E8F0' };
  if (b === 'white fox') return { shell: 'light', accent: '#0891B2', secondary: '#0EA5E9' };
  if (b === 'klint') return { shell: 'light', accent: '#7C3AED', secondary: '#06B6D4' };
  if (b === 'helwit') return { shell: 'light', accent: '#059669', secondary: '#84CC16' };
  if (b === 'skruf') return { shell: 'light', accent: '#1D4ED8', secondary: '#38BDF8' };
  if (b === 'on!') return { shell: 'light', accent: '#0284C7', secondary: '#10B981' };
  if (b === 'xqs') return { shell: 'dark', accent: '#F43F5E', secondary: '#FB923C' };
  if (b === '77') return { shell: 'dark', accent: '#06B6D4', secondary: '#3B82F6' };
  if (b === 'dope') return { shell: 'dark', accent: '#22D3EE', secondary: '#8B5CF6' };
  if (b === 'garant') return { shell: 'dark', accent: '#38BDF8', secondary: '#6366F1' };
  if (b === 'après' || b === 'apres') return { shell: 'light', accent: '#D97706', secondary: '#10B981' };
  if (b === 'fix') return { shell: 'light', accent: '#DB2777', secondary: '#F97316' };
  if (b === 'rogue') return { shell: 'dark', accent: '#10B981', secondary: '#F59E0B' };
  if (b === 'alp') return { shell: 'light', accent: '#0284C7', secondary: '#10B981' };

  const accent = fallbackAccent || Palette.mint;
  return { shell: 'dark', accent, secondary: Palette.cyan };
}

export function resolveBrandPalette(
  brandName: string,
  subBrand?: string,
  fallbackAccent?: string
): { accent: string; secondary: string; shell: CanShell } {
  const spec = resolveCanSpec(brandName, subBrand, fallbackAccent);
  return { accent: spec.accent, secondary: spec.secondary, shell: spec.shell };
}

function buildTheme(
  id: string,
  label: string,
  accent: string,
  secondaryAccent: string,
  shell: CanShell,
  atmosphere: ThemeAtmosphere
): BrandTheme {
  const isLight = atmosphere === 'vivid' && shell === 'light';

  let canvasTint: string = Palette.canvas;
  let surfaceTint: string = Palette.surface1;
  let surface2: string = Palette.surface2;
  let surface3: string = Palette.surface3;
  let dockBg = '#12151D';
  let textPrimary: string = Palette.textPrimary;
  let textSecondary: string = Palette.textSecondary;
  let textMuted: string = Palette.textMuted;
  let hairline: string = Palette.hairline;
  let hairlineStrong: string = Palette.hairlineStrong;

  if (atmosphere === 'oled') {
    canvasTint = '#000000';
    surfaceTint = '#0B0C10';
    surface2 = '#13161E';
    surface3 = '#1D212B';
    dockBg = '#0B0C10';
  } else if (atmosphere === 'vivid') {
    if (isLight) {
      // Matte white/metallic Scandinavian can skin (e.g. PABLO Exclusive white + red + flavor)
      canvasTint = mixHex('#F4F5F8', secondaryAccent, 0.035);
      surfaceTint = '#FFFFFF';
      surface2 = '#ECEEF3';
      surface3 = '#DFE3EC';
      dockBg = '#FFFFFF';
      textPrimary = '#101319';
      textSecondary = '#50596B';
      textMuted = '#7D8699';
      hairline = 'rgba(16, 19, 25, 0.08)';
      hairlineStrong = 'rgba(16, 19, 25, 0.16)';
    } else if (shell === 'crimson') {
      canvasTint = '#150609';
      surfaceTint = '#200B10';
      surface2 = '#2C1018';
      surface3 = '#3A1620';
      dockBg = '#1D090E';
    } else if (shell === 'navy') {
      canvasTint = '#060D1A';
      surfaceTint = '#0D172B';
      surface2 = '#15223B';
      surface3 = '#1E2E4D';
      dockBg = '#0C1527';
    } else {
      canvasTint = mixHex('#07080B', accent, 0.06);
      surfaceTint = mixHex('#111319', accent, 0.045);
      surface2 = mixHex('#181B24', secondaryAccent, 0.03);
      surface3 = '#222633';
      dockBg = mixHex('#12151D', accent, 0.04);
    }
  }

  return {
    id,
    label,
    isLight,
    accent,
    secondaryAccent,
    accentSoft: hexToRgba(accent, isLight ? 0.11 : 0.15),
    accentBorder: hexToRgba(accent, isLight ? 0.34 : 0.38),
    glow: hexToRgba(accent, atmosphere === 'oled' ? 0.16 : isLight ? 0.2 : 0.26),
    canvasTint,
    surfaceTint,
    surface2,
    surface3,
    dockBg,
    textPrimary,
    textSecondary,
    textMuted,
    textOnAccent: getContrastOnAccent(accent),
    hairline,
    hairlineStrong,
    atmosphere,
  };
}

export function resolveBrandTheme(
  product?: Product | null,
  discreetMode = false,
  atmosphere: ThemeAtmosphere = 'subtle'
): BrandTheme {
  if (!product || discreetMode) {
    return buildTheme('default', 'OLED Mint', Palette.mint, Palette.cyan, 'dark', atmosphere);
  }
  const subBrand = getProductSubBrand(product) ?? undefined;
  const spec = resolveCanSpec(product.brandName, subBrand, product.accentHex);
  const flavorColor = resolveFlavorColor(product);
  const secondary = flavorColor ?? spec.secondary;
  const label = subBrand ? `${product.brandName} ${subBrand}` : product.brandName;

  return buildTheme(
    `${product.brandName.toLowerCase()}-${subBrand?.toLowerCase() ?? 'base'}-${secondary}`,
    label,
    spec.accent,
    secondary,
    spec.shell,
    atmosphere
  );
}

export function resolveAppTheme(
  preference: ThemePreference | undefined,
  activeProduct?: Product | null,
  discreetMode = false
): BrandTheme {
  const pref = preference ?? DEFAULT_THEME_PREFERENCE;
  const atmosphere = pref.atmosphere ?? 'vivid';

  if (discreetMode) {
    return buildTheme('discreet', 'Modo discreto', Palette.mint, Palette.cyan, 'dark', atmosphere);
  }

  if (pref.mode === 'preset') {
    const preset = SIMPLE_THEMES.find((p) => p.id === pref.presetId) ?? SIMPLE_THEMES[0];
    return buildTheme(`preset-${preset.id}`, preset.name, preset.accent, preset.secondary, 'dark', atmosphere);
  }

  if (pref.mode === 'brand' && pref.brandName) {
    const spec = resolveCanSpec(pref.brandName, pref.subBrand);
    const secondary = pref.flavorAccent || spec.secondary;
    const label = pref.subBrand ? `${pref.brandName} · ${pref.subBrand}` : pref.brandName;
    return buildTheme(
      `brand-${pref.brandName.toLowerCase()}-${pref.subBrand?.toLowerCase() ?? 'base'}-${secondary}`,
      label,
      spec.accent,
      secondary,
      spec.shell,
      atmosphere
    );
  }

  if (activeProduct) {
    return resolveBrandTheme(activeProduct, false, atmosphere);
  }

  const fallbackPreset = SIMPLE_THEMES.find((p) => p.id === pref.presetId) ?? SIMPLE_THEMES[0];
  return buildTheme(
    `dynamic-${fallbackPreset.id}`,
    `Dinámico · ${fallbackPreset.name}`,
    fallbackPreset.accent,
    fallbackPreset.secondary,
    'dark',
    atmosphere
  );
}
