import React, { useMemo, useState } from 'react';
import {
  Animated as RNAnimated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import { Check, Lock, Palette as PaletteIcon, Search, Sparkles, X } from 'lucide-react-native';
import { CATALOG_BRANDS, getIconicProductForBrand, Product } from '../data/catalog';
import { isFreeSimplePreset, ProFeatureKey } from '../config/entitlements';
import { getSubBrandsForBrand } from '../data/subBrands';
import { resolveTinImage } from '../data/tinImages';
import {
  FLAVOR_SWATCHES,
  resolveAppTheme,
  resolveBrandPalette,
  SIMPLE_THEMES,
  ThemeAtmosphere,
  ThemeMode,
  ThemePreference,
} from '../theme/brandThemes';
import { Radii, Space } from '../theme/tokens';
import { hapticSelection } from '../utils/haptics';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';

interface Props {
  visible: boolean;
  preference: ThemePreference;
  activeProduct?: Product | null;
  catalog: Product[];
  favoriteBrands: string[];
  isPro?: boolean;
  onRequirePro?: (feature: ProFeatureKey) => void;
  onChange: (next: ThemePreference) => void;
  onClose: () => void;
}

const ATMOSPHERES: { id: ThemeAtmosphere; label: string }[] = [
  { id: 'vivid', label: 'Fiel a la lata' },
  { id: 'subtle', label: 'Oscuro' },
  { id: 'oled', label: 'OLED' },
];

export const ThemeStudioModal: React.FC<Props> = ({
  visible,
  preference,
  activeProduct,
  catalog,
  favoriteBrands,
  isPro = true,
  onRequirePro,
  onChange,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [brandQuery, setBrandQuery] = useState('');
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(visible, onClose);

  const previewTheme = useMemo(
    () => resolveAppTheme(preference, activeProduct, false),
    [preference, activeProduct]
  );

  const brandList = useMemo(() => {
    const q = brandQuery.trim().toLowerCase();
    const favSet = new Set(favoriteBrands);
    const ordered = [
      ...favoriteBrands,
      ...CATALOG_BRANDS.filter((b) => !favSet.has(b)),
    ];
    const filtered = q ? ordered.filter((b) => b.toLowerCase().includes(q)) : ordered;
    return filtered.map((brand) => ({
      brand,
      iconic: getIconicProductForBrand(catalog, brand),
      subBrands: getSubBrandsForBrand(catalog, brand),
      palette: resolveBrandPalette(brand),
      isFavorite: favSet.has(brand),
    }));
  }, [catalog, favoriteBrands, brandQuery]);

  const setMode = (mode: ThemeMode) => {
    hapticSelection();
    if (mode === 'brand' && !isPro) {
      onRequirePro?.('can_themes');
      return;
    }
    if (mode === 'brand' && !preference.brandName) {
      const defaultBrand = activeProduct?.brandName ?? favoriteBrands[0] ?? 'PABLO';
      onChange({ ...preference, mode, brandName: defaultBrand, subBrand: undefined });
      return;
    }
    onChange({ ...preference, mode });
  };

  const setAtmosphere = (atmosphere: ThemeAtmosphere) => {
    hapticSelection();
    if (atmosphere === 'oled' && !isPro) {
      onRequirePro?.('can_themes');
      return;
    }
    onChange({ ...preference, atmosphere });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <RNAnimated.View
          style={[
            s.sheet,
            {
              backgroundColor: previewTheme.surfaceTint,
              borderColor: previewTheme.hairlineStrong,
              paddingBottom: Math.max(insets.bottom, Space.lg),
            },
            sheetAnimatedStyle,
          ]}
        >
          <Svg style={s.ambientSvg} width="100%" height={200} pointerEvents="none">
            <Defs>
              <RadialGradient id="themeStudioGlow" cx="30%" cy="0%" r="75%">
                <Stop offset="0%" stopColor={previewTheme.accent} stopOpacity={previewTheme.isLight ? '0.16' : '0.24'} />
                <Stop offset="100%" stopColor={previewTheme.accent} stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="themeStudioGlow2" cx="85%" cy="10%" r="60%">
                <Stop offset="0%" stopColor={previewTheme.secondaryAccent} stopOpacity={previewTheme.isLight ? '0.14' : '0.16'} />
                <Stop offset="100%" stopColor={previewTheme.secondaryAccent} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="200" fill="url(#themeStudioGlow)" />
            <Rect x="0" y="0" width="100%" height="200" fill="url(#themeStudioGlow2)" />
          </Svg>

          <View {...dragHandlers}>
            <View style={[s.grabber, { backgroundColor: previewTheme.hairlineStrong }]} />

            <View style={s.head}>
              <View>
                <Text style={[s.eyebrow, { color: previewTheme.accent }]}>ESTUDIO VISUAL</Text>
                <Text style={[s.title, { color: previewTheme.textPrimary }]}>Temas de la app</Text>
              </View>
              <Pressable
                onPress={onClose}
                style={[s.closeBtn, { backgroundColor: previewTheme.surface2 }]}
                hitSlop={8}
              >
                <X size={18} color={previewTheme.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* Live 3-Color Can Preview Banner */}
          <View
            style={[
              s.previewCard,
              {
                backgroundColor: previewTheme.canvasTint,
                borderColor: previewTheme.accentBorder,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <View style={s.swatchPair}>
                <View
                  style={[
                    s.swatchBase,
                    { backgroundColor: previewTheme.surfaceTint, borderColor: previewTheme.hairlineStrong },
                  ]}
                />
                <View style={[s.swatchPrimary, { backgroundColor: previewTheme.accent, borderColor: previewTheme.surfaceTint }]} />
                <View style={[s.swatchSecondary, { backgroundColor: previewTheme.secondaryAccent, borderColor: previewTheme.surfaceTint }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.previewTitle, { color: previewTheme.textPrimary }]}>{previewTheme.label}</Text>
                <Text style={[s.previewSub, { color: previewTheme.textSecondary }]} numberOfLines={1}>
                  {previewTheme.isLight ? 'Lata clara · Marca + Sabor' : 'Lata oscura · Marca + Sabor'}
                </Text>
              </View>
              <View style={[s.previewPill, { backgroundColor: previewTheme.accent }]}>
                <Text style={[s.previewPillTxt, { color: previewTheme.textOnAccent }]}>Activo</Text>
              </View>
            </View>
          </View>

          {/* Mode Segmented Bar */}
          <View style={[s.modeBar, { backgroundColor: previewTheme.surface2 }]}>
            {([
              ['dynamic', 'Dinámico'],
              ['brand', 'Por marca'],
              ['preset', 'Simples'],
            ] as const).map(([m, lbl]) => {
              const active = preference.mode === m;
              const locked = m === 'brand' && !isPro;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
                  style={[
                    s.modeBtn,
                    active && { backgroundColor: previewTheme.accent },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text
                      style={[
                        s.modeTxt,
                        { color: active ? previewTheme.textOnAccent : previewTheme.textSecondary },
                        active && { fontWeight: '700' },
                      ]}
                    >
                      {lbl}
                    </Text>
                    {locked && <Lock size={11} color={previewTheme.accent} />}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScrollEndDrag={handleScrollEndDrag}
          >
            {preference.mode === 'dynamic' && (
              <Animated.View
                entering={FadeInDown.duration(180)}
                style={[
                  s.dynamicBox,
                  { backgroundColor: previewTheme.surface2, borderColor: previewTheme.hairline },
                ]}
              >
                <View style={[s.dynamicIcon, { backgroundColor: previewTheme.accentSoft }]}>
                  <Sparkles size={22} color={previewTheme.accent} />
                </View>
                <Text style={[s.dynamicTitle, { color: previewTheme.textPrimary }]}>Modo fiel a tu lata activa</Text>
                <Text style={[s.dynamicSub, { color: previewTheme.textSecondary }]}>
                  Al cambiar entre latas (por ejemplo PABLO Exclusive en blanco y rojo con su color de sabor, PABLO Gold en negro y oro, o VELO en blanco y azul), toda la app se transforma como la propia lata.
                </Text>
                {activeProduct && (
                  <View style={[s.activeHintRow, { backgroundColor: previewTheme.surfaceTint }]}>
                    <View style={[s.dot, { backgroundColor: previewTheme.accent }]} />
                    <Text style={[s.activeHintTxt, { color: previewTheme.textPrimary }]}>
                      Activa ahora: {activeProduct.brandName} · {activeProduct.name}
                    </Text>
                  </View>
                )}
              </Animated.View>
            )}

            {preference.mode === 'preset' && (
              <Animated.View entering={FadeInDown.duration(180)} style={s.presetGrid}>
                {SIMPLE_THEMES.map((item) => {
                  const active = preference.presetId === item.id;
                  const locked = !isPro && !isFreeSimplePreset(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        hapticSelection();
                        if (locked) {
                          onRequirePro?.('can_themes');
                          return;
                        }
                        onChange({ ...preference, mode: 'preset', presetId: item.id });
                      }}
                      style={[
                        s.presetCard,
                        { backgroundColor: previewTheme.surface2, borderColor: previewTheme.hairline },
                        active && { borderColor: item.accent, backgroundColor: `${item.accent}1A` },
                      ]}
                    >
                      <View style={s.presetTop}>
                        <View style={s.swatchPair}>
                          <View style={[s.swatchPrimary, { backgroundColor: item.accent, marginLeft: 0, borderColor: previewTheme.surface2 }]} />
                          <View style={[s.swatchSecondary, { backgroundColor: item.secondary, borderColor: previewTheme.surface2 }]} />
                        </View>
                        {locked ? (
                          <View style={[s.proTag, { backgroundColor: previewTheme.accentSoft }]}>
                            <Text style={[s.proTagTxt, { color: previewTheme.accent }]}>PRO</Text>
                          </View>
                        ) : active ? (
                          <View style={[s.checkDot, { backgroundColor: item.accent }]}>
                            <Check size={11} color="#06100C" strokeWidth={3} />
                          </View>
                        ) : null}
                      </View>
                      <Text style={[s.presetName, { color: previewTheme.textPrimary }]}>{item.name}</Text>
                    </Pressable>
                  );
                })}
              </Animated.View>
            )}

            {preference.mode === 'brand' && (
              <Animated.View entering={FadeInDown.duration(180)}>
                <View style={[s.searchBox, { backgroundColor: previewTheme.surface2, borderColor: previewTheme.hairline }]}>
                  <Search size={15} color={previewTheme.textMuted} />
                  <TextInput
                    value={brandQuery}
                    onChangeText={setBrandQuery}
                    placeholder="Buscar marca (PABLO, CUBA, VELO...)"
                    placeholderTextColor={previewTheme.textMuted}
                    style={[s.searchInput, { color: previewTheme.textPrimary }]}
                    autoCorrect={false}
                  />
                  {brandQuery.length > 0 && (
                    <Pressable onPress={() => setBrandQuery('')} hitSlop={8}>
                      <X size={15} color={previewTheme.textSecondary} />
                    </Pressable>
                  )}
                </View>

                <View style={{ gap: 8 }}>
                  {brandList.map((item) => {
                    const isSelectedBrand = preference.brandName === item.brand;
                    const img = item.iconic ? resolveTinImage(item.iconic, { allowRemote: false }) : null;
                    const currentPalette = isSelectedBrand
                      ? resolveBrandPalette(item.brand, preference.subBrand)
                      : item.palette;
                    const shellPreviewBg = currentPalette.shell === 'light' ? '#F4F5F8' : '#111319';
                    const activeSecondary = isSelectedBrand
                      ? preference.flavorAccent || currentPalette.secondary
                      : currentPalette.secondary;

                    return (
                      <View
                        key={item.brand}
                        style={[
                          s.brandItem,
                          { backgroundColor: previewTheme.surface2, borderColor: previewTheme.hairline },
                          isSelectedBrand && {
                            borderColor: currentPalette.accent,
                            backgroundColor: `${currentPalette.accent}14`,
                          },
                        ]}
                      >
                        <Pressable
                          onPress={() => {
                            hapticSelection();
                            onChange({
                              ...preference,
                              mode: 'brand',
                              brandName: item.brand,
                              subBrand: undefined,
                            });
                          }}
                          style={s.brandItemRow}
                        >
                          {img ? (
                            <Image source={img} style={s.brandThumb} contentFit="contain" cachePolicy="memory-disk" />
                          ) : (
                            <View style={[s.brandFallback, { backgroundColor: previewTheme.surface3, borderColor: item.palette.accent }]}>
                              <PaletteIcon size={14} color={item.palette.accent} />
                            </View>
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={[s.brandName, { color: previewTheme.textPrimary }]}>{item.brand}</Text>
                            <Text style={[s.brandMeta, { color: previewTheme.textSecondary }]}>
                              {currentPalette.shell === 'light' ? 'Lata clara · ' : 'Lata oscura · '}
                              {item.subBrands.length >= 2
                                ? `${item.subBrands.length} submarcas`
                                : item.isFavorite
                                  ? 'En tus marcas'
                                  : 'Tema oficial'}
                            </Text>
                          </View>
                          <View style={s.swatchPair}>
                            <View style={[s.swatchBase, { backgroundColor: shellPreviewBg, borderColor: previewTheme.hairlineStrong }]} />
                            <View style={[s.swatchPrimary, { backgroundColor: currentPalette.accent, borderColor: previewTheme.surface2 }]} />
                            <View style={[s.swatchSecondary, { backgroundColor: activeSecondary, borderColor: previewTheme.surface2 }]} />
                          </View>
                        </Pressable>

                        {isSelectedBrand && (
                          <View style={{ paddingBottom: 12 }}>
                            {item.subBrands.length >= 2 && (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={s.subRow}
                              >
                                <Pressable
                                  onPress={() => {
                                    hapticSelection();
                                    onChange({
                                      ...preference,
                                      mode: 'brand',
                                      brandName: item.brand,
                                      subBrand: undefined,
                                    });
                                  }}
                                  style={[
                                    s.subPill,
                                    { backgroundColor: previewTheme.surfaceTint, borderColor: previewTheme.hairline },
                                    !preference.subBrand && {
                                      borderColor: item.palette.accent,
                                      backgroundColor: `${item.palette.accent}24`,
                                    },
                                  ]}
                                >
                                  <View style={[s.dot, { backgroundColor: item.palette.accent }]} />
                                  <Text style={[s.subPillTxt, { color: previewTheme.textPrimary }]}>Base</Text>
                                </Pressable>
                                {item.subBrands.map((sub) => {
                                  const subActive = preference.subBrand === sub.name;
                                  const subPal = resolveBrandPalette(item.brand, sub.name);
                                  return (
                                    <Pressable
                                      key={sub.name}
                                      onPress={() => {
                                        hapticSelection();
                                        onChange({
                                          ...preference,
                                          mode: 'brand',
                                          brandName: item.brand,
                                          subBrand: sub.name,
                                        });
                                      }}
                                      style={[
                                        s.subPill,
                                        { backgroundColor: previewTheme.surfaceTint, borderColor: previewTheme.hairline },
                                        subActive && {
                                          borderColor: subPal.accent,
                                          backgroundColor: `${subPal.accent}26`,
                                        },
                                      ]}
                                    >
                                      <View style={[s.dot, { backgroundColor: subPal.accent }]} />
                                      <Text style={[s.subPillTxt, { color: subActive ? subPal.accent : previewTheme.textPrimary }, subActive && { fontWeight: '700' }]}>
                                        {sub.name}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            )}

                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={[s.subRow, { marginTop: item.subBrands.length >= 2 ? 6 : 0, paddingBottom: 0 }]}
                            >
                              {FLAVOR_SWATCHES.map((fl) => {
                                const isSelFlavor = (!preference.flavorAccent && !fl.hex) || preference.flavorAccent === fl.hex;
                                return (
                                  <Pressable
                                    key={fl.id}
                                    onPress={() => {
                                      hapticSelection();
                                      onChange({ ...preference, flavorAccent: fl.hex });
                                    }}
                                    style={[
                                      s.flavorChip,
                                      { backgroundColor: previewTheme.surfaceTint, borderColor: previewTheme.hairline },
                                      isSelFlavor && { borderColor: fl.hex ?? currentPalette.accent },
                                    ]}
                                  >
                                    {fl.hex ? <View style={[s.dot, { backgroundColor: fl.hex }]} /> : null}
                                    <Text style={[s.flavorChipTxt, { color: previewTheme.textSecondary }, isSelFlavor && { color: previewTheme.textPrimary, fontWeight: '700' }]}>
                                      {fl.name}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </ScrollView>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </Animated.View>
            )}
          </ScrollView>

          {/* Atmosphere Footer */}
          <View style={[s.atmoBox, { borderTopColor: previewTheme.hairline }]}>
            <Text style={[s.atmoLbl, { color: previewTheme.textSecondary }]}>Estilo de fondo</Text>
            <View style={s.atmoRow}>
              {ATMOSPHERES.map((a) => {
                const active = preference.atmosphere === a.id;
                const locked = a.id === 'oled' && !isPro;
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => setAtmosphere(a.id)}
                    style={[
                      s.atmoBtn,
                      { backgroundColor: previewTheme.surface2, borderColor: previewTheme.hairline },
                      active && { backgroundColor: previewTheme.accentSoft, borderColor: previewTheme.accent },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text
                        style={[
                          s.atmoTxt,
                          { color: active ? previewTheme.accent : previewTheme.textSecondary },
                        ]}
                      >
                        {a.label}
                      </Text>
                      {locked && <Lock size={10} color={previewTheme.accent} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </RNAnimated.View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5, 6, 9, 0.78)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    height: '92%',
    overflow: 'hidden',
  },
  ambientSvg: { position: 'absolute', top: 0, left: 0, right: 0 },
  grabber: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Space.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Space.md },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.1 },
  title: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCard: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    marginBottom: Space.md,
  },
  swatchPair: { flexDirection: 'row', alignItems: 'center' },
  swatchBase: { width: 18, height: 18, borderRadius: 9, borderWidth: 1 },
  swatchPrimary: { width: 18, height: 18, borderRadius: 9, marginLeft: -5, borderWidth: 1.5 },
  swatchSecondary: { width: 16, height: 16, borderRadius: 8, marginLeft: -5, borderWidth: 1.5 },
  previewTitle: { fontSize: 15, fontWeight: '700' },
  previewSub: { fontSize: 12, marginTop: 1 },
  previewPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radii.pill },
  previewPillTxt: { fontSize: 11, fontWeight: '800' },
  modeBar: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: Space.md,
  },
  modeBtn: { flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modeTxt: { fontSize: 13, fontWeight: '600' },
  dynamicBox: {
    borderRadius: 20,
    padding: Space.lg,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  dynamicIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  dynamicTitle: { fontSize: 17, fontWeight: '700' },
  dynamicSub: { fontSize: 13, lineHeight: 19, marginTop: 6 },
  activeHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Space.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  activeHintTxt: { fontSize: 12, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  presetCard: {
    width: '48.4%',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
  },
  presetTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  checkDot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  presetName: { fontSize: 14, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: Radii.inner,
    paddingHorizontal: 13,
    height: 44,
    borderWidth: 1,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14 },
  brandItem: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  brandItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
  },
  brandThumb: { width: 38, height: 38 },
  brandFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 15, fontWeight: '700' },
  brandMeta: { fontSize: 11, marginTop: 1 },
  subRow: { gap: 7, paddingHorizontal: 12, paddingBottom: 4 },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  subPillTxt: { fontSize: 12, fontWeight: '600' },
  flavorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  flavorChipTxt: { fontSize: 11, fontWeight: '600' },
  atmoBox: {
    borderTopWidth: 1,
    paddingTop: Space.md,
    marginTop: 6,
  },
  atmoLbl: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  atmoRow: { flexDirection: 'row', gap: 8 },
  atmoBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  atmoTxt: { fontSize: 12, fontWeight: '700' },
  proTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  proTagTxt: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
});
