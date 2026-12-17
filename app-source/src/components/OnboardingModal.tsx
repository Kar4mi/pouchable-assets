import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated as RNAnimated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  SlideInDown,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { useShallow } from 'zustand/react/shallow';
import {
  CATALOG_BRANDS,
  getIconicProductForBrand,
  INITIAL_CATALOG,
  Product,
} from '../data/catalog';
import { downloadTinImage, resolveTinImage } from '../data/tinImages';
import { usePouchStore } from '../store/usePouchStore';
import { resolveBrandTheme } from '../theme/brandThemes';
import { Palette, Radii, Space } from '../theme/tokens';
import { useT } from '../i18n/translations';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_SIZE = 66;
const RING_STROKE = 3;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

const ROW_RING_SIZE = 50;
const ROW_RING_STROKE = 2.8;
const ROW_RING_RADIUS = (ROW_RING_SIZE - ROW_RING_STROKE) / 2;
const ROW_RING_CIRC = 2 * Math.PI * ROW_RING_RADIUS;

interface ShowcaseTinProps {
  product?: Product;
  size: number;
  offsetX: number;
  offsetY: number;
  rotateDeg: number;
  phaseDelay: number;
  zIndex: number;
}

const ShowcaseTin: React.FC<ShowcaseTinProps> = ({
  product,
  size,
  offsetX,
  offsetY,
  rotateDeg,
  phaseDelay,
  zIndex,
}) => {
  const floatY = useSharedValue(0);
  const theme = resolveBrandTheme(product);
  const src = product ? resolveTinImage(product, { allowRemote: false }) : null;

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1900 + phaseDelay, easing: Easing.inOut(Easing.sin) }),
        withTiming(4, { duration: 1900 + phaseDelay, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [floatY, phaseDelay]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: offsetX },
      { translateY: offsetY + floatY.value },
      { rotate: `${rotateDeg}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        s.showcaseTin,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          zIndex,
          borderColor: theme.accentBorder,
        },
        animStyle,
      ]}
    >
      {src ? (
        <Image
          source={src}
          style={{ width: size - 4, height: size - 4 }}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={150}
        />
      ) : (
        <Text style={[s.showcaseFallback, { color: theme.accent }]}>
          {product?.brandName.slice(0, 4).toUpperCase() ?? 'TIN'}
        </Text>
      )}
    </Animated.View>
  );
};

interface BrandTileProps {
  brand: string;
  count: number;
  product?: Product;
  selected: boolean;
  onToggle: (brand: string, product?: Product) => void;
}

const BrandTile = React.memo<BrandTileProps>(({ brand, count, product, selected, onToggle }) => {
  const theme = resolveBrandTheme(product);
  const imgSrc = product ? resolveTinImage(product, { allowRemote: false }) : null;
  const animLen = useSharedValue(selected ? RING_CIRC : 0);
  const scale = useSharedValue(1);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (selected) {
      setAnimating(true);
      animLen.value = 0;
      animLen.value = withTiming(RING_CIRC, {
        duration: 460,
        easing: Easing.out(Easing.cubic),
      });
      scale.value = withSequence(
        withTiming(0.975, { duration: 75, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) })
      );
      const t = setTimeout(() => setAnimating(false), 480);
      return () => clearTimeout(t);
    } else {
      setAnimating(false);
      animLen.value = withTiming(0, { duration: 180 });
    }
  }, [selected, animLen, scale]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDasharray: `${animLen.value} ${RING_CIRC}`,
  }));

  const tileStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[{ flex: 1 }, tileStyle]}>
      <Pressable
        onPress={() => onToggle(brand, product)}
        style={[
          s.brandTile,
          selected && { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
        ]}
      >
        <View style={s.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={Palette.surface3}
              strokeWidth={RING_STROKE}
              fill={Palette.canvas}
            />
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={theme.accent}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              fill="transparent"
              animatedProps={animatedProps}
            />
          </Svg>

          <View style={s.ringCenter}>
            {imgSrc ? (
              <Image
                source={imgSrc}
                style={s.brandTinImg}
                contentFit="contain"
                cachePolicy="memory-disk"
                transition={120}
              />
            ) : (
              <Text style={[s.brandFallbackTxt, { color: theme.accent }]} numberOfLines={1}>
                {brand.slice(0, 4).toUpperCase()}
              </Text>
            )}
          </View>

          {selected && !animating && (
            <View style={[s.doneBadge, { backgroundColor: theme.accent }]}>
              <Check size={10} color={Palette.textOnAccent} strokeWidth={3.2} />
            </View>
          )}
        </View>

        <Text style={[s.brandTileName, selected && { color: Palette.textPrimary }]} numberOfLines={1}>
          {brand}
        </Text>
        <Text style={[s.brandTileSub, selected && { color: theme.accent }]} numberOfLines={1}>
          {animating ? 'Cargando...' : `${count} sabores`}
        </Text>
      </Pressable>
    </Animated.View>
  );
});

interface TinPickerRowProps {
  product: Product;
  picked: boolean;
  onToggle: (product: Product) => void;
}

const TinPickerRow = React.memo<TinPickerRowProps>(({ product, picked, onToggle }) => {
  const theme = resolveBrandTheme(product);
  const imgSrc = resolveTinImage(product, { allowRemote: picked });
  const animLen = useSharedValue(picked ? ROW_RING_CIRC : 0);

  useEffect(() => {
    animLen.value = withTiming(picked ? ROW_RING_CIRC : 0, {
      duration: picked ? 380 : 160,
      easing: Easing.out(Easing.cubic),
    });
  }, [picked, animLen]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDasharray: `${animLen.value} ${ROW_RING_CIRC}`,
  }));

  return (
    <Pressable
      onPress={() => onToggle(product)}
      style={({ pressed }) => [
        s.prodRow,
        picked && { borderColor: theme.accentBorder, backgroundColor: theme.accentSoft },
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={s.rowRingWrap}>
        <Svg width={ROW_RING_SIZE} height={ROW_RING_SIZE} style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle
            cx={ROW_RING_SIZE / 2}
            cy={ROW_RING_SIZE / 2}
            r={ROW_RING_RADIUS}
            stroke={Palette.surface3}
            strokeWidth={ROW_RING_STROKE}
            fill={Palette.canvas}
          />
          <AnimatedCircle
            cx={ROW_RING_SIZE / 2}
            cy={ROW_RING_SIZE / 2}
            r={ROW_RING_RADIUS}
            stroke={theme.accent}
            strokeWidth={ROW_RING_STROKE}
            strokeLinecap="round"
            fill="transparent"
            animatedProps={animatedProps}
          />
        </Svg>
        <View style={s.rowRingCenter}>
          {imgSrc ? (
            <Image
              source={imgSrc}
              style={{ width: 38, height: 38 }}
              contentFit="contain"
              cachePolicy="memory-disk"
              transition={120}
            />
          ) : (
            <Text style={[s.brandFallbackTxt, { color: theme.accent }]}>
              {product.brandName.slice(0, 4)}
            </Text>
          )}
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <Text style={[s.prodBrand, { color: theme.accent }]}>{product.brandName}</Text>
        <Text style={s.prodName} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={s.prodMeta}>
          {product.mgPerPouch} mg · {product.format}
        </Text>
      </View>

      <View style={[s.checkCircle, picked && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
        {picked && <Check size={13} color={Palette.textOnAccent} strokeWidth={3} />}
      </View>
    </Pressable>
  );
});

export const OnboardingModal: React.FC = () => {
  const hasCompletedOnboarding = usePouchStore((st) => st.hasCompletedOnboarding);
  if (hasCompletedOnboarding) return null;
  return <OnboardingContent />;
};

const OnboardingContent: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const { catalog, completeOnboarding } = usePouchStore(
    useShallow((st) => ({ catalog: st.catalog, completeOnboarding: st.completeOnboarding }))
  );

  // Step 1 state: Limit & optional secondary config
  const [noLimit, setNoLimit] = useState(true);
  const [dailyMgNum, setDailyMgNum] = useState(50);
  const [editingMg, setEditingMg] = useState(false);
  const [mgDraft, setMgDraft] = useState('50');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [budget, setBudget] = useState('60');
  const [sessionMins, setSessionMins] = useState(30);
  const [currency, setCurrency] = useState('€');

  // Step 2 popup state: Brands first -> optional Open Tins
  const [popupPhase, setPopupPhase] = useState<'closed' | 'brands' | 'tins'>('closed');
  const [brandQuery, setBrandQuery] = useState('');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [tinSearch, setTinSearch] = useState('');
  const [activeTinBrand, setActiveTinBrand] = useState<string>('ALL');
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([]);
  const onboardingSheet = useSwipeDownSheet(popupPhase !== 'closed', () => setPopupPhase('closed'));

  // Animated segmented toggle pill
  const [segWidth, setSegWidth] = useState(0);
  const segX = useSharedValue(0);

  useEffect(() => {
    if (segWidth > 0) {
      segX.value = withSpring(noLimit ? 0 : segWidth / 2, { damping: 20, stiffness: 260 });
    }
  }, [noLimit, segWidth, segX]);

  const segPillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: segX.value }],
  }));

  const sourceCatalog = catalog.length >= INITIAL_CATALOG.length ? catalog : INITIAL_CATALOG;
  const selectedProductIds = useMemo(() => new Set(selectedProducts.map((p) => p.id)), [selectedProducts]);

  const brandMeta = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of sourceCatalog) {
      counts[p.brandName] = (counts[p.brandName] ?? 0) + 1;
    }
    return CATALOG_BRANDS.map((brand) => ({
      brand,
      count: counts[brand] ?? 0,
      product: getIconicProductForBrand(sourceCatalog, brand),
    }));
  }, [sourceCatalog]);

  const showcaseProducts = useMemo(() => {
    if (selectedBrands.length > 0) {
      const picks = selectedBrands
        .slice(-3)
        .map((b) => getIconicProductForBrand(sourceCatalog, b))
        .filter((x): x is Product => Boolean(x));
      if (picks.length >= 3) return picks;
    }
    const defaults = ['ZYN', 'VELO', 'PABLO']
      .map((b) => getIconicProductForBrand(sourceCatalog, b))
      .filter((x): x is Product => Boolean(x));
    return defaults;
  }, [selectedBrands, sourceCatalog]);

  const heroTheme = useMemo(() => {
    if (selectedProducts.length > 0) {
      return resolveBrandTheme(selectedProducts[selectedProducts.length - 1]);
    }
    if (selectedBrands.length > 0) {
      const last = selectedBrands[selectedBrands.length - 1];
      return resolveBrandTheme(getIconicProductForBrand(sourceCatalog, last));
    }
    return resolveBrandTheme(undefined);
  }, [selectedProducts, selectedBrands, sourceCatalog]);

  const filteredBrands = useMemo(() => {
    const q = brandQuery.trim().toLowerCase();
    if (!q) return brandMeta;
    return brandMeta.filter((b) => b.brand.toLowerCase().includes(q));
  }, [brandMeta, brandQuery]);

  const tinBrandTabs = useMemo(
    () => (selectedBrands.length > 0 ? ['ALL', ...selectedBrands] : ['ALL', ...CATALOG_BRANDS]),
    [selectedBrands]
  );

  const filteredTins = useMemo(() => {
    const q = tinSearch.trim().toLowerCase();
    const favSet = new Set(selectedBrands);
    return sourceCatalog.filter((p) => {
      if (activeTinBrand !== 'ALL' && p.brandName !== activeTinBrand) return false;
      if (activeTinBrand === 'ALL' && favSet.size > 0 && !q && !favSet.has(p.brandName)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.flavorFamily.toLowerCase().includes(q)
      );
    });
  }, [sourceCatalog, selectedBrands, activeTinBrand, tinSearch]);

  const handleToggleBrand = useCallback(
    (brand: string, iconicProduct?: Product) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setSelectedBrands((prev) => {
        if (prev.includes(brand)) {
          return prev.filter((b) => b !== brand);
        }
        if (iconicProduct) {
          downloadTinImage(iconicProduct.id, iconicProduct.imageUrl);
        }
        return [...prev, brand];
      });
    },
    []
  );

  const handleToggleProduct = useCallback(
    (product: Product) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setSelectedProducts((prev) => {
        if (prev.some((p) => p.id === product.id)) {
          return prev.filter((p) => p.id !== product.id);
        }
        downloadTinImage(product.id, product.imageUrl);
        return [...prev, product];
      });
    },
    []
  );

  const adjustDailyMg = (delta: number) => {
    Haptics.selectionAsync();
    setDailyMgNum((prev) => {
      const next = Math.max(5, Math.min(400, prev + delta));
      setMgDraft(String(next));
      return next;
    });
  };

  const commitMgDraft = () => {
    const parsed = parseInt(mgDraft, 10);
    const clean = Number.isFinite(parsed) ? Math.max(5, Math.min(400, parsed)) : 50;
    setDailyMgNum(clean);
    setMgDraft(String(clean));
    setEditingMg(false);
  };

  const handleSkip = () => {
    Haptics.selectionAsync();
    completeOnboarding({
      dailyMgLimit: 0,
      monthlyBudget: 60,
      defaultSessionMinutes: 30,
      currencySymbol: '€',
      starterProducts: [],
      favoriteBrands: [],
    });
  };

  const handleFinish = (withOpenTins: boolean) => {
    const mg = noLimit ? 0 : Math.max(5, Math.min(400, dailyMgNum));
    const bud = Math.max(0, parseFloat(budget.replace(',', '.')) || 60);
    const starters = withOpenTins ? selectedProducts : [];
    const brands = Array.from(new Set([...selectedBrands, ...starters.map((p) => p.brandName)]));

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    completeOnboarding({
      dailyMgLimit: mg,
      monthlyBudget: bud,
      defaultSessionMinutes: sessionMins,
      currencySymbol: currency,
      starterProducts: starters,
      favoriteBrands: brands,
    });
  };

  const renderBrandItem = useCallback(
    ({ item }: { item: { brand: string; count: number; product?: Product } }) => (
      <BrandTile
        brand={item.brand}
        count={item.count}
        product={item.product}
        selected={selectedBrands.includes(item.brand)}
        onToggle={handleToggleBrand}
      />
    ),
    [selectedBrands, handleToggleBrand]
  );

  const renderTinItem = useCallback(
    ({ item }: { item: Product }) => (
      <TinPickerRow
        product={item}
        picked={selectedProductIds.has(item.id)}
        onToggle={handleToggleProduct}
      />
    ),
    [selectedProductIds, handleToggleProduct]
  );

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen">
      <View style={s.root}>
        {/* Subtle live ambient top glow */}
        <View style={s.ambientWrap} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id="topGlow" cx="50%" cy="14%" rx="65%" ry="45%">
                <Stop offset="0%" stopColor={heroTheme.accent} stopOpacity="0.16" />
                <Stop offset="100%" stopColor={Palette.canvas} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#topGlow)" />
          </Svg>
        </View>

        <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
          {/* Minimalist top header: step indicator + Saltar */}
          <View style={s.topBar}>
            <View style={s.progressTrack}>
              <View style={[s.progressPill, { backgroundColor: heroTheme.accent }]} />
              <View
                style={[
                  s.progressPill,
                  {
                    backgroundColor:
                      popupPhase !== 'closed' || selectedBrands.length > 0
                        ? heroTheme.accent
                        : Palette.surface3,
                  },
                ]}
              />
            </View>
            <Pressable onPress={handleSkip} hitSlop={12} style={s.skipBtn}>
              <Text style={s.skipTxt}>{t('onboarding.skip')}</Text>
            </Pressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={s.scrollBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Animated Tin Showcase */}
            <View style={s.showcaseStage}>
              <ShowcaseTin
                product={showcaseProducts[1]}
                size={84}
                offsetX={-72}
                offsetY={14}
                rotateDeg={-11}
                phaseDelay={250}
                zIndex={1}
              />
              <ShowcaseTin
                product={showcaseProducts[0]}
                size={104}
                offsetX={0}
                offsetY={-4}
                rotateDeg={0}
                phaseDelay={0}
                zIndex={3}
              />
              <ShowcaseTin
                product={showcaseProducts[2]}
                size={84}
                offsetX={72}
                offsetY={14}
                rotateDeg={11}
                phaseDelay={500}
                zIndex={2}
              />
            </View>

            <Text style={s.title}>{t('onboarding.title')}</Text>
            <Text style={s.sub}>
              {t('onboarding.subtitle')}
            </Text>

            {/* Native Segmented Control */}
            <View
              style={s.segmentWrap}
              onLayout={(e) => setSegWidth(e.nativeEvent.layout.width - 8)}
            >
              {segWidth > 0 && (
                <Animated.View
                  style={[
                    s.segmentPill,
                    { width: segWidth / 2, backgroundColor: Palette.surface3 },
                    segPillStyle,
                  ]}
                />
              )}
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  setNoLimit(true);
                  setEditingMg(false);
                }}
                style={s.segmentBtn}
              >
                <Text style={[s.segmentTxt, noLimit && s.segmentTxtActive]}>{t('onboarding.freeMode')}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  setNoLimit(false);
                }}
                style={s.segmentBtn}
              >
                <Text style={[s.segmentTxt, !noLimit && s.segmentTxtActive]}>Con tope diario</Text>
              </Pressable>
            </View>

            {/* Interactive Limit Control */}
            {noLimit ? (
              <Animated.View entering={FadeIn.duration(200)} style={s.freePanel}>
                <Text style={s.freeTitle}>Modo registro libre</Text>
                <Text style={s.freeSub}>
                  Verás tus mg diarios, consumo y gasto mensual sin alertas ni topes restrictivos.
                </Text>
              </Animated.View>
            ) : (
              <Animated.View entering={FadeInDown.duration(220)} style={s.stepperPanel}>
                <View style={s.stepperRow}>
                  <Pressable
                    onPress={() => adjustDailyMg(-5)}
                    style={({ pressed }) => [s.stepCircle, pressed && s.stepPressed]}
                  >
                    <Minus size={20} color={Palette.textPrimary} strokeWidth={2.2} />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setMgDraft(String(dailyMgNum));
                      setEditingMg(true);
                    }}
                    style={s.mgDisplayWrap}
                  >
                    {editingMg ? (
                      <TextInput
                        value={mgDraft}
                        onChangeText={setMgDraft}
                        onBlur={commitMgDraft}
                        onSubmitEditing={commitMgDraft}
                        keyboardType="number-pad"
                        autoFocus
                        selectTextOnFocus
                        style={[s.mgInput, { color: heroTheme.accent }]}
                      />
                    ) : (
                      <Text style={[s.mgHeroNum, { color: heroTheme.accent }]}>
                        {dailyMgNum}
                        <Text style={s.mgHeroUnit}> mg</Text>
                      </Text>
                    )}
                    <Text style={s.mgTapHint}>Toca el número para editar</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => adjustDailyMg(5)}
                    style={({ pressed }) => [s.stepCircle, pressed && s.stepPressed]}
                  >
                    <Plus size={20} color={Palette.textPrimary} strokeWidth={2.2} />
                  </Pressable>
                </View>

                <View style={s.presetsRow}>
                  {[30, 50, 80, 120].map((val) => {
                    const active = dailyMgNum === val;
                    return (
                      <Pressable
                        key={val}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setDailyMgNum(val);
                          setMgDraft(String(val));
                          setEditingMg(false);
                        }}
                        style={[
                          s.presetChip,
                          active && { backgroundColor: heroTheme.accentSoft, borderColor: heroTheme.accentBorder },
                        ]}
                      >
                        <Text style={[s.presetTxt, active && { color: heroTheme.accent }]}>{val} mg</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Animated.View>
            )}

            {/* Collapsible Secondary Preferences */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setShowAdvanced((v) => !v);
              }}
              style={s.advancedToggle}
            >
              <Text style={s.advancedLabel}>
                Presupuesto y sesión · {currency}
                {budget || '60'} · {sessionMins} min
              </Text>
              {showAdvanced ? (
                <ChevronUp size={16} color={Palette.textSecondary} />
              ) : (
                <ChevronDown size={16} color={Palette.textSecondary} />
              )}
            </Pressable>

            {showAdvanced && (
              <Animated.View entering={FadeInDown.duration(180)} style={s.advancedBox}>
                <View style={s.splitRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.fieldLbl}>Presupuesto mensual</Text>
                    <TextInput
                      value={budget}
                      onChangeText={setBudget}
                      keyboardType="decimal-pad"
                      style={s.input}
                      placeholder="60"
                      placeholderTextColor={Palette.textMuted}
                    />
                  </View>
                  <View style={{ width: 126 }}>
                    <Text style={s.fieldLbl}>Moneda</Text>
                    <View style={s.currRow}>
                      {['€', '$', '£'].map((sym) => {
                        const active = currency === sym;
                        return (
                          <Pressable
                            key={sym}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setCurrency(sym);
                            }}
                            style={[
                              s.currBtn,
                              active && { backgroundColor: heroTheme.accent, borderColor: heroTheme.accent },
                            ]}
                          >
                            <Text style={[s.currTxt, active && { color: Palette.textOnAccent }]}>{sym}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>

                <Text style={[s.fieldLbl, { marginTop: Space.md }]}>Temporizador en boca</Text>
                <View style={s.presetsRow}>
                  {[15, 20, 30, 45].map((mins) => {
                    const active = sessionMins === mins;
                    return (
                      <Pressable
                        key={mins}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setSessionMins(mins);
                        }}
                        style={[
                          s.presetChip,
                          active && { backgroundColor: heroTheme.accentSoft, borderColor: heroTheme.accentBorder },
                        ]}
                      >
                        <Text style={[s.presetTxt, active && { color: heroTheme.accent }]}>{mins} min</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Animated.View>
            )}
          </ScrollView>

          {/* Bottom Sticky CTA */}
          <View style={s.bottomBar}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setPopupPhase('brands');
              }}
              style={({ pressed }) => [
                s.primaryBtn,
                { backgroundColor: heroTheme.accent },
                pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
              ]}
            >
              <Text style={s.primaryBtnTxt}>{t('onboarding.chooseBrands')}</Text>
              <ArrowRight size={18} color={Palette.textOnAccent} strokeWidth={2.4} />
            </Pressable>
            <Text style={s.ageDisclaimer}>{t('legal.ageNotice')}</Text>
          </View>
        </SafeAreaView>

        {/* Brands & Optional Open Tins Popup */}
        {popupPhase !== 'closed' && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(150)}
            style={s.popupBackdrop}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setPopupPhase('closed')} />
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={s.popupKAV}
              pointerEvents="box-none"
            >
              <Animated.View
                entering={SlideInDown.duration(260).easing(Easing.out(Easing.cubic))}
                style={{ width: '100%', height: '86%' }}
              >
                <RNAnimated.View
                  style={[s.popupSheet, { flex: 1, height: '100%', paddingBottom: Math.max(insets.bottom, 16) }, onboardingSheet.sheetAnimatedStyle]}
                >

                {popupPhase === 'brands' ? (
                  <>
                    <View {...onboardingSheet.dragHandlers}>
                      <View style={s.grabber} />
                      <View style={s.popupHead}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.popupTitle}>Elige tus marcas</Text>
                          <Text style={s.popupSub}>
                            Toca las que usas para preparar tu catálogo al instante.
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => setPopupPhase('closed')}
                          style={s.closeBtn}
                          hitSlop={8}
                        >
                          <X size={18} color={Palette.textSecondary} />
                        </Pressable>
                      </View>
                    </View>

                    <View style={s.searchBox}>
                      <Search size={15} color={Palette.textMuted} />
                      <TextInput
                        value={brandQuery}
                        onChangeText={setBrandQuery}
                        placeholder="Buscar marca (ZYN, VELO, PABLO...)"
                        placeholderTextColor={Palette.textMuted}
                        style={s.searchInput}
                        autoCorrect={false}
                      />
                      {brandQuery.length > 0 && (
                        <Pressable onPress={() => setBrandQuery('')} hitSlop={8}>
                          <X size={15} color={Palette.textSecondary} />
                        </Pressable>
                      )}
                    </View>

                    <FlatList
                      data={filteredBrands}
                      keyExtractor={(item) => item.brand}
                      numColumns={3}
                      columnWrapperStyle={{ gap: 8 }}
                      contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      onScrollEndDrag={onboardingSheet.handleScrollEndDrag}
                      initialNumToRender={15}
                      maxToRenderPerBatch={18}
                      windowSize={7}
                      renderItem={renderBrandItem}
                    />

                    <View style={s.popupFooter}>
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync();
                          setActiveTinBrand('ALL');
                          setPopupPhase('tins');
                        }}
                        style={s.secondaryPopupBtn}
                      >
                        <Text style={s.secondaryPopupTxt}>Añadir latas abiertas</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleFinish(false)}
                        style={[s.primaryPopupBtn, { backgroundColor: heroTheme.accent }]}
                      >
                        <Text style={s.primaryPopupTxt}>
                          {selectedBrands.length > 0
                            ? `Empezar (${selectedBrands.length})`
                            : 'Empezar sin latas'}
                        </Text>
                      </Pressable>
                    </View>
                  </>
                ) : (
                  <>
                    <View {...onboardingSheet.dragHandlers}>
                      <View style={s.grabber} />
                      <View style={s.popupHead}>
                        <Pressable
                          onPress={() => {
                            Haptics.selectionAsync();
                            setPopupPhase('brands');
                          }}
                          style={s.backBtn}
                          hitSlop={8}
                        >
                          <ArrowLeft size={17} color={Palette.textPrimary} />
                        </Pressable>
                        <View style={{ flex: 1 }}>
                          <Text style={s.popupTitle}>Latas abiertas ahora</Text>
                          <Text style={s.popupSub}>
                            Opcional: añade las que ya llevas encima.
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => setPopupPhase('closed')}
                          style={s.closeBtn}
                          hitSlop={8}
                        >
                          <X size={18} color={Palette.textSecondary} />
                        </Pressable>
                      </View>
                    </View>

                    <View style={s.searchBox}>
                      <Search size={15} color={Palette.textMuted} />
                      <TextInput
                        value={tinSearch}
                        onChangeText={setTinSearch}
                        placeholder="Buscar sabor o marca..."
                        placeholderTextColor={Palette.textMuted}
                        style={s.searchInput}
                        autoCorrect={false}
                      />
                      {tinSearch.length > 0 && (
                        <Pressable onPress={() => setTinSearch('')} hitSlop={8}>
                          <X size={15} color={Palette.textSecondary} />
                        </Pressable>
                      )}
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={{ flexGrow: 0, marginBottom: 10 }}
                      contentContainerStyle={{ gap: 6 }}
                    >
                      {tinBrandTabs.map((b) => {
                        const active = activeTinBrand === b;
                        return (
                          <Pressable
                            key={b}
                            onPress={() => {
                              Haptics.selectionAsync();
                              setActiveTinBrand(b);
                            }}
                            style={[
                              s.filterChip,
                              active && {
                                backgroundColor: heroTheme.accentSoft,
                                borderColor: heroTheme.accentBorder,
                              },
                            ]}
                          >
                            <Text style={[s.filterChipTxt, active && { color: heroTheme.accent }]}>
                              {b === 'ALL'
                                ? selectedBrands.length > 0
                                  ? 'Tus marcas'
                                  : 'Todas'
                                : b}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>

                    <FlatList
                      data={filteredTins}
                      keyExtractor={(item) => item.id}
                      contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      onScrollEndDrag={onboardingSheet.handleScrollEndDrag}
                      initialNumToRender={12}
                      maxToRenderPerBatch={16}
                      renderItem={renderTinItem}
                    />

                    <View style={s.popupFooter}>
                      <Pressable
                        onPress={() => handleFinish(false)}
                        style={s.secondaryPopupBtn}
                      >
                        <Text style={s.secondaryPopupTxt}>Sin latas</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleFinish(true)}
                        style={[s.primaryPopupBtn, { backgroundColor: heroTheme.accent }]}
                      >
                        <Text style={s.primaryPopupTxt}>
                          {selectedProducts.length > 0
                            ? `Empezar (${selectedProducts.length})`
                            : 'Empezar'}
                        </Text>
                      </Pressable>
                    </View>
                  </>
                )}
                </RNAnimated.View>
              </Animated.View>
            </KeyboardAvoidingView>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  ambientWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '58%',
  },
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    paddingBottom: Space.sm,
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
  },
  progressPill: {
    width: 28,
    height: 4,
    borderRadius: 99,
  },
  skipBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  skipTxt: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  scrollBody: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    paddingBottom: Space.xl,
  },
  showcaseStage: {
    height: 126,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.lg,
  },
  showcaseTin: {
    position: 'absolute',
    backgroundColor: Palette.surface1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  showcaseFallback: {
    fontSize: 13,
    fontWeight: '800',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.9,
    textAlign: 'center',
  },
  sub: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: Palette.textSecondary,
    textAlign: 'center',
    paddingHorizontal: Space.sm,
    marginBottom: Space.xl,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Palette.surface1,
    borderRadius: 14,
    padding: 4,
    position: 'relative',
    marginBottom: Space.lg,
  },
  segmentPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 11,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTxt: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  segmentTxtActive: {
    color: Palette.textPrimary,
  },
  freePanel: {
    backgroundColor: Palette.surface1,
    borderRadius: Radii.card,
    padding: Space.lg,
    alignItems: 'center',
  },
  freeTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.textPrimary,
  },
  freeSub: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: Palette.textSecondary,
    textAlign: 'center',
  },
  stepperPanel: {
    backgroundColor: Palette.surface1,
    borderRadius: Radii.card,
    padding: Space.lg,
    gap: Space.md,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xs,
  },
  stepCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: {
    backgroundColor: Palette.surface3,
    transform: [{ scale: 0.94 }],
  },
  mgDisplayWrap: {
    alignItems: 'center',
    minWidth: 130,
  },
  mgHeroNum: {
    fontSize: 44,
    fontWeight: '700',
    letterSpacing: -1.4,
    fontVariant: ['tabular-nums'],
  },
  mgHeroUnit: {
    fontSize: 18,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  mgInput: {
    fontSize: 40,
    fontWeight: '700',
    textAlign: 'center',
    minWidth: 100,
    borderBottomWidth: 1,
    borderBottomColor: Palette.hairlineStrong,
    paddingVertical: 2,
  },
  mgTapHint: {
    marginTop: 2,
    fontSize: 11,
    color: Palette.textMuted,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetChip: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetTxt: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  advancedToggle: {
    marginTop: Space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  advancedLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  advancedBox: {
    marginTop: Space.xs,
    backgroundColor: Palette.surface1,
    borderRadius: Radii.card,
    padding: Space.lg,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 12,
  },
  fieldLbl: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textSecondary,
    marginBottom: 8,
  },
  input: {
    height: 44,
    backgroundColor: Palette.surface2,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: Palette.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  currRow: {
    flexDirection: 'row',
    gap: 6,
  },
  currBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currTxt: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.textSecondary,
  },
  bottomBar: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    paddingBottom: Space.sm,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnTxt: {
    fontSize: 16,
    fontWeight: '700',
    color: Palette.textOnAccent,
  },
  ageDisclaimer: {
    fontSize: 11,
    color: Palette.textMuted,
    textAlign: 'center',
    marginTop: 8,
  },
  popupBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  popupKAV: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  popupSheet: {
    height: '86%',
    backgroundColor: Palette.surface1,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Space.lg,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.surface3,
    marginBottom: 14,
  },
  popupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Space.md,
  },
  popupTitle: {
    fontSize: 21,
    fontWeight: '700',
    color: Palette.textPrimary,
    letterSpacing: -0.4,
  },
  popupSub: {
    marginTop: 2,
    fontSize: 13,
    color: Palette.textSecondary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    height: 42,
    backgroundColor: Palette.surface2,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: Space.md,
  },
  searchInput: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  brandTile: {
    backgroundColor: Palette.surface2,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  ringCenter: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandTinImg: {
    width: 52,
    height: 52,
  },
  brandFallbackTxt: {
    fontSize: 10,
    fontWeight: '800',
  },
  doneBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.surface2,
  },
  brandTileName: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textPrimary,
  },
  brandTileSub: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '500',
    color: Palette.textMuted,
  },
  popupFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: Space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.hairline,
  },
  secondaryPopupBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: Palette.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryPopupTxt: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.textPrimary,
  },
  primaryPopupBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  primaryPopupTxt: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.textOnAccent,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipTxt: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  prodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowRingWrap: {
    width: ROW_RING_SIZE,
    height: ROW_RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowRingCenter: {
    position: 'absolute',
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prodBrand: {
    fontSize: 11,
    fontWeight: '700',
  },
  prodName: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.textPrimary,
  },
  prodMeta: {
    fontSize: 11,
    color: Palette.textSecondary,
    marginTop: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Palette.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
