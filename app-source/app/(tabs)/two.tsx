import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useShallow } from 'zustand/react/shallow';
import {
  Archive,
  Check,
  Download,
  History,
  Layers,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react-native';
import { BrandCatalogModal } from '../../src/components/BrandCatalogModal';
import {
  FlavorFamily,
  getIconicProductForBrand,
  INITIAL_CATALOG,
  PouchFormat,
  Product,
} from '../../src/data/catalog';
import { getProductSubBrand, getSubBrandsForBrand } from '../../src/data/subBrands';
import { downloadTinImage, resolveTinImage } from '../../src/data/tinImages';
import { ActiveTin, usePouchStore } from '../../src/store/usePouchStore';
import { BrandTheme, resolveBrandPalette, resolveBrandTheme } from '../../src/theme/brandThemes';
import { Palette, Radii, Space } from '../../src/theme/tokens';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { ThemeBackdrop } from '../../src/components/ThemeBackdrop';
import { useT } from '../../src/i18n/translations';
import { hapticImpact, hapticNotify, hapticSelection } from '../../src/utils/haptics';
import { FREE_LIMITS, ProFeatureKey } from '../../src/config/entitlements';
import { PaywallModal } from '../../src/components/PaywallModal';
import { useSwipeDownSheet } from '../../src/hooks/useSwipeDownSheet';

const FLAVOR_FAMILIES: FlavorFamily[] = ['Menta', 'Frutal', 'Cítrico', 'Café/Cola', 'Picante', 'Tabaco'];
const FORMAT_OPTIONS: { format: PouchFormat; weight: number }[] = [
  { format: 'Slim', weight: 0.7 },
  { format: 'Mini', weight: 0.4 },
  { format: 'Large', weight: 0.8 },
];

type StrengthFilter = 'all' | 'low' | 'mid' | 'high';
type ActiveSheet = 'none' | 'catalog' | 'brands' | 'openTin' | 'editTin' | 'custom' | 'finished';

const CatalogTile = React.memo<{
  item: Product;
  currencySymbol: string;
  appTheme: BrandTheme;
  onPress: (product: Product) => void;
}>(({ item: p, currencySymbol, appTheme, onPress }) => {
  const imgSrc = resolveTinImage(p, { allowRemote: false });
  const theme = resolveBrandTheme(p, false, appTheme.atmosphere);
  const scale = useSharedValue(1);
  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[s.catTileWrap, cardAnimStyle]}>
      <Pressable
        onPress={() => onPress(p)}
        onPressIn={() => {
          scale.value = withSpring(0.96, { damping: 16, stiffness: 320 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 14, stiffness: 280 });
        }}
        style={[s.catTile, { backgroundColor: appTheme.surface2, borderColor: appTheme.hairline }]}
      >
        <View style={s.catTileTop}>
          <Text style={[s.catTileBrand, { color: appTheme.textSecondary }]} numberOfLines={1}>{p.brandName}</Text>
          <View style={[s.catMgBadge, { backgroundColor: theme.accentSoft }]}>
            <Text style={[s.catMgBadgeTxt, { color: theme.accent }]}>{p.mgPerPouch} mg</Text>
          </View>
        </View>

        <View style={s.catStage}>
          <View style={[s.catStageHalo, { backgroundColor: theme.accentSoft }]} />
          {imgSrc ? (
            <Image
              source={imgSrc}
              style={s.catTileImg}
              contentFit="contain"
              cachePolicy="memory-disk"
              transition={120}
            />
          ) : (
            <View style={[s.catDisk, { backgroundColor: appTheme.surface3, borderColor: theme.accent, marginRight: 0 }]}>
              <Text style={[s.catDiskTxt, { color: theme.accent }]}>{p.brandName.slice(0, 4)}</Text>
            </View>
          )}
        </View>

        <Text style={[s.catTileName, { color: appTheme.textPrimary }]} numberOfLines={2}>
          {p.name}
        </Text>
        <Text style={[s.catTileSpecs, { color: appTheme.textMuted }]} numberOfLines={1}>
          {p.format} · {p.defaultPouchCount} uds · {p.averagePriceEur.toFixed(2)} {currencySymbol}
        </Text>
      </Pressable>
    </Animated.View>
  );
});

export default function TinsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { openCatalog } = useLocalSearchParams<{ openCatalog?: string }>();

  const { t } = useT();
  const screenTheme = useAppTheme();
  const {
    catalog,
    customProducts,
    activeTins,
    finishedTins,
    selectedTinId,
    activeSession,
    favoriteBrands,
    currencySymbol,
    lowStockThreshold,
    showCostMetrics,
    confirmDestructive,
    isPro,
    openTin,
    selectTin,
    adjustTinStock,
    updateActiveTin,
    archiveEmptyTin,
    deleteFinishedTin,
    deleteActiveTin,
    restoreActiveTin,
    addCustomProduct,
    addFavoriteBrand,
    removeFavoriteBrand,
  } = usePouchStore(
    useShallow((st) => ({
      catalog: st.catalog,
      customProducts: st.customProducts,
      activeTins: st.activeTins,
      finishedTins: st.finishedTins,
      selectedTinId: st.selectedTinId,
      activeSession: st.activeSession,
      favoriteBrands: st.favoriteBrands,
      currencySymbol: st.currencySymbol,
      lowStockThreshold: st.lowStockThreshold,
      showCostMetrics: st.showCostMetrics,
      confirmDestructive: st.confirmDestructive,
      isPro: st.isPro,
      openTin: st.openTin,
      selectTin: st.selectTin,
      adjustTinStock: st.adjustTinStock,
      updateActiveTin: st.updateActiveTin,
      archiveEmptyTin: st.archiveEmptyTin,
      deleteFinishedTin: st.deleteFinishedTin,
      deleteActiveTin: st.deleteActiveTin,
      restoreActiveTin: st.restoreActiveTin,
      addCustomProduct: st.addCustomProduct,
      addFavoriteBrand: st.addFavoriteBrand,
      removeFavoriteBrand: st.removeFavoriteBrand,
    }))
  );

  const [activeSheet, setActiveSheet] = useState<ActiveSheet>('none');
  const [paywallFeature, setPaywallFeature] = useState<ProFeatureKey | null>(null);
  const requirePro = (feature: ProFeatureKey) => {
    setActiveSheet('none');
    setPaywallFeature(feature);
  };
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StrengthFilter>('all');
  const [flavorFilter, setFlavorFilter] = useState<FlavorFamily | 'ALL'>('ALL');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [selectedSubBrand, setSelectedSubBrand] = useState<string>('ALL');
  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const [editingTin, setEditingTin] = useState<ActiveTin | null>(null);
  const [editRemInput, setEditRemInput] = useState('');
  const [editTotalInput, setEditTotalInput] = useState('');
  const [editPriceInput, setEditPriceInput] = useState('');
  const [openMode, setOpenMode] = useState<'new' | 'opened'>('new');
  const [priceInput, setPriceInput] = useState('');
  const [remainingInput, setRemainingInput] = useState('');
  const [deletedTin, setDeletedTin] = useState<{ tin: ActiveTin; wasSelected: boolean } | null>(null);

  const catalogSheet = useSwipeDownSheet(activeSheet === 'catalog', () => setActiveSheet('none'));
  const finishedSheet = useSwipeDownSheet(activeSheet === 'finished', () => setActiveSheet('none'));
  const openTinSheet = useSwipeDownSheet(activeSheet === 'openTin' && !!modalProduct, () => {
    setModalProduct(null);
    setActiveSheet('catalog');
  });
  const customSheet = useSwipeDownSheet(activeSheet === 'custom', () => setActiveSheet('catalog'));
  const editTinSheet = useSwipeDownSheet(activeSheet === 'editTin' && !!editingTin, () => {
    setEditingTin(null);
    setActiveSheet('none');
  });

  const [customBrand, setCustomBrand] = useState('');
  const [customName, setCustomName] = useState('');
  const [customFlavor, setCustomFlavor] = useState<FlavorFamily>('Menta');
  const [customFormat, setCustomFormat] = useState<PouchFormat>('Slim');
  const [customMg, setCustomMg] = useState('10');
  const [customCount, setCustomCount] = useState('20');
  const [customPrice, setCustomPrice] = useState('5.00');

  useEffect(() => {
    if (openCatalog === '1') {
      setActiveSheet('catalog');
      router.setParams({ openCatalog: undefined });
    }
  }, [openCatalog, router]);

  const sourceCatalog = catalog.length >= INITIAL_CATALOG.length ? catalog : INITIAL_CATALOG;

  const downloadedBrands = useMemo(() => {
    const customBrands = customProducts.map((p) => p.brandName);
    return Array.from(new Set([...favoriteBrands, ...customBrands]));
  }, [favoriteBrands, customProducts]);

  const downloadedCatalog = useMemo(() => {
    if (downloadedBrands.length === 0) return [];
    const allowed = new Set(downloadedBrands);
    return sourceCatalog.filter((p) => allowed.has(p.brandName));
  }, [sourceCatalog, downloadedBrands]);

  const availableSubBrands = useMemo(() => {
    if (selectedBrand === 'ALL') return [];
    return getSubBrandsForBrand(downloadedCatalog, selectedBrand);
  }, [downloadedCatalog, selectedBrand]);

  const brandChipsData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of downloadedCatalog) {
      counts[p.brandName] = (counts[p.brandName] ?? 0) + 1;
    }
    return downloadedBrands.map((brand) => ({
      brand,
      count: counts[brand] ?? 0,
      iconicProduct: getIconicProductForBrand(sourceCatalog, brand),
    }));
  }, [downloadedBrands, downloadedCatalog, sourceCatalog]);

  const activeCatalogTheme = useMemo(() => {
    if (selectedBrand !== 'ALL') {
      const pal = resolveBrandPalette(
        selectedBrand,
        selectedSubBrand !== 'ALL' ? selectedSubBrand : undefined
      );
      return {
        ...screenTheme,
        accent: pal.accent,
        accentSoft: `${pal.accent}24`,
        accentBorder: `${pal.accent}59`,
      };
    }
    return screenTheme;
  }, [selectedBrand, selectedSubBrand, screenTheme]);

  const activeFilterCount = (filter !== 'all' ? 1 : 0) + (flavorFilter !== 'ALL' ? 1 : 0);

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return downloadedCatalog.filter((p) => {
      if (selectedBrand !== 'ALL' && p.brandName !== selectedBrand) return false;
      if (selectedSubBrand !== 'ALL' && getProductSubBrand(p) !== selectedSubBrand) return false;
      if (flavorFilter !== 'ALL' && p.flavorFamily !== flavorFilter) return false;
      if (filter === 'low' && p.mgPerPouch > 6) return false;
      if (filter === 'mid' && (p.mgPerPouch <= 6 || p.mgPerPouch > 14)) return false;
      if (filter === 'high' && p.mgPerPouch <= 14) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.flavorFamily.toLowerCase().includes(q)
      );
    });
  }, [downloadedCatalog, query, filter, flavorFilter, selectedBrand, selectedSubBrand]);

  const clearCatalogFilters = useCallback(() => {
    hapticSelection();
    setFilter('all');
    setFlavorFilter('ALL');
    setSelectedSubBrand('ALL');
    setQuery('');
  }, []);

  const handleRemoveBrand = useCallback(
    (brand: string) => {
      removeFavoriteBrand(brand);
      if (selectedBrand === brand) {
        setSelectedBrand('ALL');
        setSelectedSubBrand('ALL');
      }
    },
    [removeFavoriteBrand, selectedBrand]
  );

  const openTinPrompt = useCallback((p: Product) => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Light);
    setModalProduct(p);
    setOpenMode('new');
    setPriceInput(p.averagePriceEur.toFixed(2));
    setRemainingInput(String(p.defaultPouchCount));
    setActiveSheet('openTin');
  }, []);

  const openEditTinPrompt = useCallback((tin: ActiveTin) => {
    hapticSelection();
    setEditingTin(tin);
    setEditRemInput(String(tin.remainingPouches));
    setEditTotalInput(String(tin.totalPouches));
    setEditPriceInput(tin.purchasePrice.toFixed(2));
    setActiveSheet('editTin');
  }, []);

  const confirmEditTin = () => {
    if (!editingTin) return;
    const total = Math.max(1, Math.min(100, parseInt(editTotalInput, 10) || editingTin.totalPouches));
    const rem = Math.max(1, Math.min(total, parseInt(editRemInput, 10) || editingTin.remainingPouches));
    const price = Math.max(0, parseFloat(editPriceInput.replace(',', '.')) || 0);
    updateActiveTin(editingTin.id, {
      totalPouches: total,
      remainingPouches: rem,
      purchasePrice: price,
    });
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    setEditingTin(null);
    setActiveSheet('none');
  };

  const confirmOpen = () => {
    if (!modalProduct) return;
    if (!isPro && activeTins.length >= FREE_LIMITS.maxActiveTins) {
      setModalProduct(null);
      requirePro('unlimited_tins');
      return;
    }
    const price = Math.max(0, parseFloat(priceInput.replace(',', '.')) || modalProduct.averagePriceEur);
    const rem = openMode === 'new'
      ? modalProduct.defaultPouchCount
      : Math.min(
          modalProduct.defaultPouchCount,
          Math.max(1, parseInt(remainingInput, 10) || modalProduct.defaultPouchCount)
        );
    downloadTinImage(modalProduct.id, modalProduct.imageUrl);
    openTin({ product: modalProduct, price, initialRemaining: rem });
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    setModalProduct(null);
    setActiveSheet('none');
  };

  const confirmCustomProduct = () => {
    const brand = customBrand.trim();
    const name = customName.trim();
    if (!brand || !name) {
      Alert.alert('Faltan datos', 'Introduce al menos la marca y el nombre o sabor de la lata.');
      return;
    }
    const mg = Math.max(0.5, Math.min(100, parseFloat(customMg.replace(',', '.')) || 10));
    const count = Math.max(1, Math.min(50, parseInt(customCount, 10) || 20));
    const price = Math.max(0, parseFloat(customPrice.replace(',', '.')) || 5);
    const weight = FORMAT_OPTIONS.find((f) => f.format === customFormat)?.weight ?? 0.7;
    const slug = `${brand}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const product: Product = {
      id: `custom-${slug}-${Date.now().toString(36)}`,
      brandName: brand,
      name,
      flavorFamily: customFlavor,
      format: customFormat,
      mgPerPouch: Number(mg.toFixed(1)),
      mgPerGram: Number((mg / weight).toFixed(2)),
      pouchWeightGrams: weight,
      defaultPouchCount: count,
      averagePriceEur: Number(price.toFixed(2)),
      accentHex: Palette.mint,
    };
    addCustomProduct(product);
    if (!isPro && activeTins.length >= FREE_LIMITS.maxActiveTins) {
      hapticNotify(Haptics.NotificationFeedbackType.Success);
      setCustomBrand('');
      setCustomName('');
      requirePro('unlimited_tins');
      return;
    }
    openTin({ product, price, totalPouches: count, initialRemaining: count });
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    setCustomBrand('');
    setCustomName('');
    setActiveSheet('none');
  };

  const renderProduct = useCallback(
    ({ item }: { item: Product }) => (
      <CatalogTile item={item} currencySymbol={currencySymbol} appTheme={screenTheme} onPress={openTinPrompt} />
    ),
    [currencySymbol, screenTheme, openTinPrompt]
  );

  const catalogListHeader = useMemo(() => {
    if (downloadedBrands.length === 0) return undefined;
    const strengthLabel = filter === 'low' ? '≤ 6 mg' : filter === 'mid' ? '7–14 mg' : filter === 'high' ? '15+ mg' : null;
    return (
      <View style={{ marginBottom: 4 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.brandCarousel}
        >
          <Pressable
            onPress={() => {
              hapticSelection();
              setSelectedBrand('ALL');
              setSelectedSubBrand('ALL');
            }}
            style={[
              s.brandCard,
              { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
              selectedBrand === 'ALL' && {
                borderColor: activeCatalogTheme.accent,
                backgroundColor: activeCatalogTheme.accentSoft,
              },
            ]}
          >
            <View style={[s.brandAllIcon, { backgroundColor: screenTheme.surface3 }, selectedBrand === 'ALL' && { backgroundColor: activeCatalogTheme.accent }]}>
              <Layers size={15} color={selectedBrand === 'ALL' ? activeCatalogTheme.textOnAccent : screenTheme.textSecondary} />
            </View>
            <View>
              <Text style={[s.brandCardName, { color: selectedBrand === 'ALL' ? activeCatalogTheme.accent : screenTheme.textPrimary }]}>
                {t('common.all')}
              </Text>
              <Text style={[s.brandCardCount, { color: screenTheme.textMuted }]}>{downloadedCatalog.length} uds</Text>
            </View>
          </Pressable>

          {brandChipsData.map(({ brand, count, iconicProduct }) => {
            const active = selectedBrand === brand;
            const bTheme = resolveBrandTheme(iconicProduct, false, screenTheme.atmosphere);
            const bImg = iconicProduct ? resolveTinImage(iconicProduct, { allowRemote: false }) : null;
            return (
              <Pressable
                key={brand}
                onPress={() => {
                  hapticSelection();
                  setSelectedBrand(brand);
                  setSelectedSubBrand('ALL');
                }}
                style={[
                  s.brandCard,
                  { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                  active && {
                    borderColor: bTheme.accent,
                    backgroundColor: bTheme.accentSoft,
                  },
                ]}
              >
                {bImg ? (
                  <Image
                    source={bImg}
                    style={s.brandCardImg}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                    transition={100}
                  />
                ) : (
                  <View style={[s.brandAllIcon, { backgroundColor: screenTheme.surface3, borderWidth: 1, borderColor: bTheme.accentBorder }]}>
                    <Text style={[s.brandCardFallback, { color: bTheme.accent }]}>
                      {brand.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View>
                  <Text style={[s.brandCardName, { color: active ? bTheme.accent : screenTheme.textPrimary }]}>{brand}</Text>
                  <Text style={[s.brandCardCount, { color: screenTheme.textMuted }]}>{count} sabores</Text>
                </View>
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => {
              hapticSelection();
              setActiveSheet('brands');
            }}
            style={[s.brandAddCard, { borderColor: screenTheme.hairlineStrong }]}
          >
            <Plus size={15} color={activeCatalogTheme.accent} strokeWidth={2.5} />
            <Text style={[s.brandAddTxt, { color: activeCatalogTheme.accent }]}>Más marcas</Text>
          </Pressable>
        </ScrollView>

        {availableSubBrands.length >= 2 && (
          <Animated.View entering={FadeInDown.duration(160)} style={{ marginTop: 4 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.subBrandRow}
            >
              <Pressable
                onPress={() => {
                  hapticSelection();
                  setSelectedSubBrand('ALL');
                }}
                style={[
                  s.subBrandPill,
                  { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                  selectedSubBrand === 'ALL' && {
                    borderColor: activeCatalogTheme.accent,
                    backgroundColor: activeCatalogTheme.accentSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    s.subBrandTxt,
                    { color: selectedSubBrand === 'ALL' ? activeCatalogTheme.accent : screenTheme.textSecondary },
                    selectedSubBrand === 'ALL' && { fontWeight: '700' },
                  ]}
                >
                  {t('common.all')} ({brandChipsData.find((b) => b.brand === selectedBrand)?.count ?? 0})
                </Text>
              </Pressable>

              {availableSubBrands.map((sub) => {
                const subActive = selectedSubBrand === sub.name;
                const subPal = resolveBrandPalette(selectedBrand, sub.name);
                return (
                  <Pressable
                    key={sub.name}
                    onPress={() => {
                      hapticSelection();
                      setSelectedSubBrand(sub.name);
                    }}
                    style={[
                      s.subBrandPill,
                      { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                      subActive && {
                        borderColor: subPal.accent,
                        backgroundColor: `${subPal.accent}24`,
                      },
                    ]}
                  >
                    <View style={[s.subBrandDot, { backgroundColor: subPal.accent }]} />
                    <Text
                      style={[
                        s.subBrandTxt,
                        { color: subActive ? subPal.accent : screenTheme.textSecondary },
                        subActive && { fontWeight: '700' },
                      ]}
                    >
                      {sub.name} · {sub.count}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}

        {!filtersExpanded && activeFilterCount > 0 && (
          <View style={[s.activeFiltersBar, { backgroundColor: screenTheme.surface2 }]}>
            <Text style={[s.activeFiltersTxt, { color: screenTheme.textSecondary }]}>
              Filtros: {[strengthLabel, flavorFilter !== 'ALL' ? flavorFilter : null].filter(Boolean).join(' · ')}
            </Text>
            <Pressable onPress={clearCatalogFilters} hitSlop={8}>
              <Text style={[s.clearFiltersTxt, { color: activeCatalogTheme.accent }]}>{t('common.clear')}</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }, [
    downloadedBrands.length,
    downloadedCatalog.length,
    brandChipsData,
    availableSubBrands,
    selectedBrand,
    selectedSubBrand,
    activeCatalogTheme.accent,
    activeCatalogTheme.accentSoft,
    activeCatalogTheme.textOnAccent,
    screenTheme.atmosphere,
    screenTheme.surface2,
    screenTheme.surface3,
    screenTheme.hairline,
    screenTheme.hairlineStrong,
    screenTheme.textPrimary,
    screenTheme.textSecondary,
    screenTheme.textMuted,
    filtersExpanded,
    activeFilterCount,
    filter,
    flavorFilter,
    clearCatalogFilters,
    t,
  ]);

  const dockTopOffset = Math.max(insets.bottom, 10) + 66 + (activeSession ? 44 : 0) + 12;
  const modalTheme = resolveBrandTheme(modalProduct);
  const modalImg = modalProduct ? resolveTinImage(modalProduct, { allowRemote: true }) : null;

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: screenTheme.canvasTint }]} edges={['top']}>
      <ThemeBackdrop theme={screenTheme} />
      <ScrollView
        contentContainerStyle={[s.mainScroll, { paddingBottom: dockTopOffset + 48 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.header}>
          <Text style={[s.title, { color: screenTheme.textPrimary }]}>{t('tins.title')}</Text>
          {finishedTins.length > 0 && (
            <Pressable
              onPress={() => {
                hapticSelection();
                setActiveSheet('finished');
              }}
              style={[s.historyPill, { backgroundColor: screenTheme.surfaceTint, borderWidth: 1, borderColor: screenTheme.hairline }]}
            >
              <History size={14} color={screenTheme.textSecondary} />
              <Text style={[s.historyPillTxt, { color: screenTheme.textSecondary }]}>{t('tins.finished')} ({finishedTins.length})</Text>
            </Pressable>
          )}
        </View>

        {activeTins.length === 0 ? (
          <View style={[s.emptyBox, { backgroundColor: screenTheme.surfaceTint, borderWidth: 1, borderColor: screenTheme.hairline }]}>
            <Text style={[s.emptyTitle, { color: screenTheme.textPrimary }]}>{t('tins.noOpenTins')}</Text>
            <Text style={[s.emptySub, { color: screenTheme.textSecondary }]}>
              Abre una lata de tus marcas descargadas para controlar las bolsas restantes y tu consumo diario.
            </Text>
            <Pressable
              onPress={() => {
                hapticSelection();
                setActiveSheet('catalog');
              }}
              style={[s.primaryCta, { backgroundColor: screenTheme.accent, marginTop: Space.lg }]}
            >
              <Plus size={18} color={screenTheme.textOnAccent} strokeWidth={2.6} />
              <Text style={[s.primaryCtaTxt, { color: screenTheme.textOnAccent }]}>{t('tins.openTin')}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={{ gap: 10 }}>
              {activeTins.map((tin) => {
                const isSelected = tin.id === selectedTinId;
                const isLowStock = lowStockThreshold > 0 && tin.remainingPouches <= lowStockThreshold;
                const ratio = Math.max(0, Math.min(1, tin.remainingPouches / Math.max(1, tin.totalPouches)));
                const tinImg = resolveTinImage(tin.product, { allowRemote: true });
                const tinTheme = resolveBrandTheme(tin.product, false, screenTheme.atmosphere);
                return (
                  <Pressable
                    key={tin.id}
                    onPress={() => {
                      hapticSelection();
                      selectTin(tin.id);
                    }}
                    style={[
                      s.tinCard,
                      { backgroundColor: screenTheme.surfaceTint, borderColor: screenTheme.hairline },
                      isSelected && { borderColor: tinTheme.accent, backgroundColor: screenTheme.surface2 },
                    ]}
                  >
                    <View style={s.tinTop}>
                      {tinImg ? (
                        <Image source={tinImg} style={s.tinThumb} contentFit="contain" cachePolicy="memory-disk" transition={120} />
                      ) : (
                        <View style={[s.tinDisk, { backgroundColor: screenTheme.surface2, borderColor: tinTheme.accent }]}>
                          <Text style={[s.catDiskTxt, { color: tinTheme.accent }]}>
                            {tin.product.brandName.slice(0, 4)}
                          </Text>
                        </View>
                      )}
                      <View style={{ flex: 1, paddingRight: 12 }}>
                        <View style={s.tinBrandRow}>
                          <View style={[s.dot, { backgroundColor: tinTheme.accent }]} />
                          <Text style={[s.tinBrand, { color: screenTheme.textSecondary }]}>{tin.product.brandName}</Text>
                          {isSelected && (
                            <View style={[s.activePill, { backgroundColor: tinTheme.accentSoft }]}>
                              <Text style={[s.activePillTxt, { color: tinTheme.accent }]}>{t('tins.active')}</Text>
                            </View>
                          )}
                          {isLowStock && (
                            <View style={s.lowStockPill}>
                              <Text style={s.lowStockTxt}>{t('tins.lowStock')}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[s.tinName, { color: screenTheme.textPrimary }]} numberOfLines={1}>
                          {tin.product.name}
                        </Text>
                      </View>

                      <View style={s.stockCol}>
                        <Text style={[s.stockNum, { color: screenTheme.textPrimary }]}>
                          {tin.remainingPouches}
                          <Text style={[s.stockDen, { color: screenTheme.textMuted }]}>/{tin.totalPouches}</Text>
                        </Text>
                        <Text style={[s.stockSub, { color: screenTheme.textMuted }]}>{t('tins.pouches')}</Text>
                      </View>
                    </View>

                    <View style={[s.progressTrack, { backgroundColor: screenTheme.surface3 }]}>
                      <View
                        style={[
                          s.progressFill,
                          { width: `${ratio * 100}%`, backgroundColor: tinTheme.accent },
                        ]}
                      />
                    </View>

                    <View style={s.tinBottom}>
                      <Text style={[s.tinSpecs, { color: screenTheme.textSecondary }]} numberOfLines={1}>
                        {tin.product.mgPerPouch} mg/bolsa
                        {showCostMetrics ? ` · ${tin.purchasePrice.toFixed(2)} ${currencySymbol}` : ''}
                      </Text>

                      <View style={s.tinControls}>
                        <Pressable
                          onPress={() => {
                            hapticSelection();
                            adjustTinStock(tin.id, -1);
                          }}
                          style={[s.ctrlBtn, { backgroundColor: screenTheme.surface3 }]}
                          hitSlop={6}
                        >
                          <Minus size={15} color={screenTheme.textPrimary} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            hapticSelection();
                            adjustTinStock(tin.id, 1);
                          }}
                          style={[s.ctrlBtn, { backgroundColor: screenTheme.surface3 }]}
                          hitSlop={6}
                        >
                          <Plus size={15} color={screenTheme.textPrimary} />
                        </Pressable>
                        <View style={[s.ctrlDivider, { backgroundColor: screenTheme.hairline }]} />
                        <Pressable
                          onPress={() => openEditTinPrompt(tin)}
                          style={[s.ctrlBtn, { backgroundColor: screenTheme.surface3 }]}
                          hitSlop={6}
                        >
                          <Pencil size={14} color={screenTheme.textSecondary} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            if (!confirmDestructive) {
                              hapticSelection();
                              archiveEmptyTin(tin.id);
                              return;
                            }
                            Alert.alert('Archivar lata', '¿Mover esta lata al historial de terminadas?', [
                              { text: 'Cancelar', style: 'cancel' },
                              { text: 'Archivar', onPress: () => archiveEmptyTin(tin.id) },
                            ]);
                          }}
                          style={[s.ctrlBtn, { backgroundColor: screenTheme.surface3 }]}
                          hitSlop={6}
                        >
                          <Archive size={15} color={screenTheme.textSecondary} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            const wasSel = tin.id === selectedTinId;
                            const rem = deleteActiveTin(tin.id);
                            if (rem) {
                              hapticNotify(Haptics.NotificationFeedbackType.Warning);
                              setDeletedTin({ tin: rem, wasSelected: wasSel });
                            }
                          }}
                          style={[s.ctrlBtn, s.ctrlBtnDanger]}
                          hitSlop={6}
                        >
                          <Trash2 size={15} color={Palette.crimson} />
                        </Pressable>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                hapticSelection();
                setActiveSheet('catalog');
              }}
              style={[s.primaryCta, { backgroundColor: screenTheme.accent, marginTop: Space.lg }]}
            >
              <Plus size={18} color={screenTheme.textOnAccent} strokeWidth={2.6} />
              <Text style={[s.primaryCtaTxt, { color: screenTheme.textOnAccent }]}>{t('tins.openTin')}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      {deletedTin && (
        <View style={[s.undoBar, { bottom: dockTopOffset, backgroundColor: screenTheme.surfaceTint, borderColor: screenTheme.hairlineStrong }]}>
          <Text style={[s.undoTxt, { color: screenTheme.textPrimary }]} numberOfLines={1}>
            Eliminada: {deletedTin.tin.product.brandName} {deletedTin.tin.product.name}
          </Text>
          <Pressable
            onPress={() => {
              hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
              restoreActiveTin(deletedTin.tin, deletedTin.wasSelected);
              setDeletedTin(null);
            }}
            style={[s.undoBtn, { backgroundColor: screenTheme.accent }]}
          >
            <RotateCcw size={13} color={screenTheme.textOnAccent} strokeWidth={2.5} />
            <Text style={[s.undoBtnTxt, { color: screenTheme.textOnAccent }]}>{t('today.undo')}</Text>
          </Pressable>
          <Pressable onPress={() => setDeletedTin(null)} hitSlop={8}>
            <X size={16} color={screenTheme.textSecondary} />
          </Pressable>
        </View>
      )}

      {/* Abrir Lata Catalog Sheet */}
      <Modal
        visible={activeSheet === 'catalog'}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveSheet('none')}
      >
        <View style={s.sheetBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setActiveSheet('none')} />
          <RNAnimated.View
            style={[
              s.fullSheet,
              {
                backgroundColor: screenTheme.surfaceTint,
                borderColor: screenTheme.hairlineStrong,
                paddingBottom: Math.max(insets.bottom, Space.md),
              },
              catalogSheet.sheetAnimatedStyle,
            ]}
          >
            <Svg style={s.sheetAmbientSvg} width="100%" height={180} pointerEvents="none">
              <Defs>
                <RadialGradient id="catalogGlow" cx="50%" cy="0%" r="75%">
                  <Stop offset="0%" stopColor={activeCatalogTheme.accent} stopOpacity={screenTheme.isLight ? '0.14' : '0.18'} />
                  <Stop offset="100%" stopColor={activeCatalogTheme.accent} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="180" fill="url(#catalogGlow)" />
            </Svg>

            <View {...catalogSheet.dragHandlers}>
              <View style={[s.grabber, { backgroundColor: screenTheme.hairlineStrong }]} />
              <View style={s.fullSheetHead}>
                <View>
                  <Text style={[s.fullSheetTitle, { color: screenTheme.textPrimary }]}>{t('tins.openTin')}</Text>
                  <Text style={[s.fullSheetSub, { color: screenTheme.textSecondary }]}>
                    {downloadedBrands.length === 0
                      ? 'Elige tus marcas para empezar'
                      : `${filteredCatalog.length} ${filteredCatalog.length === 1 ? 'producto disponible' : 'productos disponibles'}`}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      setActiveSheet('brands');
                    }}
                    style={[s.manageBrandsBtn, { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline }]}
                  >
                    <Layers size={15} color={activeCatalogTheme.accent} />
                    <Text style={[s.manageBrandsTxt, { color: screenTheme.textPrimary }]}>{t('tins.brands')}</Text>
                  </Pressable>
                  <Pressable onPress={() => setActiveSheet('none')} style={[s.closeBtn, { backgroundColor: screenTheme.surface2 }]} hitSlop={8}>
                    <X size={18} color={screenTheme.textSecondary} />
                  </Pressable>
                </View>
              </View>
            </View>

            {downloadedBrands.length === 0 ? (
              <View style={s.emptySheet}>
                <Text style={[s.emptyTitle, { color: screenTheme.textPrimary }]}>Sin marcas descargadas</Text>
                <Text style={[s.emptySub, { color: screenTheme.textSecondary }]}>
                  Elige tus marcas en el catálogo global para ver aquí sus sabores y abrir una lata.
                </Text>
                <Pressable
                  onPress={() => {
                    hapticSelection();
                    setActiveSheet('brands');
                  }}
                  style={[s.primaryCta, { backgroundColor: screenTheme.accent, marginTop: Space.lg, width: '100%' }]}
                >
                  <Download size={17} color={screenTheme.textOnAccent} strokeWidth={2.5} />
                  <Text style={[s.primaryCtaTxt, { color: screenTheme.textOnAccent }]}>Descargar marcas</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={s.searchFilterRow}>
                  <View style={[s.searchBox, { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline }]}>
                    <Search size={16} color={screenTheme.textMuted} />
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder={t('tins.searchPlaceholder')}
                      placeholderTextColor={screenTheme.textMuted}
                      style={[s.searchInput, { color: screenTheme.textPrimary }]}
                      autoCorrect={false}
                    />
                    {query.length > 0 && (
                      <Pressable onPress={() => setQuery('')} hitSlop={8}>
                        <X size={16} color={screenTheme.textSecondary} />
                      </Pressable>
                    )}
                  </View>

                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      setFiltersExpanded((v) => !v);
                    }}
                    style={[
                      s.filterToggleBtn,
                      { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                      (filtersExpanded || activeFilterCount > 0) && {
                        borderColor: activeCatalogTheme.accent,
                        backgroundColor: activeCatalogTheme.accentSoft,
                      },
                    ]}
                  >
                    <SlidersHorizontal
                      size={18}
                      color={filtersExpanded || activeFilterCount > 0 ? activeCatalogTheme.accent : screenTheme.textPrimary}
                    />
                    {activeFilterCount > 0 && (
                      <View style={[s.filterBadgeDot, { backgroundColor: activeCatalogTheme.accent, borderColor: screenTheme.surfaceTint }]}>
                        <Text style={[s.filterBadgeNum, { color: activeCatalogTheme.textOnAccent }]}>{activeFilterCount}</Text>
                      </View>
                    )}
                  </Pressable>
                </View>

                {filtersExpanded && (
                  <Animated.View
                    entering={FadeInDown.duration(180)}
                    exiting={FadeOutUp.duration(140)}
                    style={[s.filterDrawer, { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline }]}
                  >
                    <View style={s.filterDrawerHead}>
                      <Text style={[s.filterDrawerLbl, { color: screenTheme.textSecondary }]}>Potencia</Text>
                      {activeFilterCount > 0 && (
                        <Pressable onPress={clearCatalogFilters} hitSlop={8}>
                          <Text style={[s.clearFiltersTxt, { color: activeCatalogTheme.accent }]}>
                            Limpiar filtros
                          </Text>
                        </Pressable>
                      )}
                    </View>
                    <View style={s.strengthDrawerRow}>
                      {(['all', 'low', 'mid', 'high'] as StrengthFilter[]).map((f) => {
                        const active = filter === f;
                        const label =
                          f === 'all' ? 'Todas' : f === 'low' ? '≤ 6 mg' : f === 'mid' ? '7–14 mg' : '15+ mg';
                        return (
                          <Pressable
                            key={f}
                            onPress={() => {
                              hapticSelection();
                              setFilter(f);
                            }}
                            style={[
                              s.drawerChip,
                              { flex: 1, backgroundColor: screenTheme.surfaceTint, borderColor: screenTheme.hairline },
                              active && {
                                backgroundColor: activeCatalogTheme.accentSoft,
                                borderColor: activeCatalogTheme.accent,
                              },
                            ]}
                          >
                            <Text style={[s.drawerChipTxt, { color: active ? activeCatalogTheme.accent : screenTheme.textSecondary }]}>
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text style={[s.filterDrawerLbl, { color: screenTheme.textSecondary, marginTop: 12, marginBottom: 8 }]}>Sabor</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 7 }}
                    >
                      {(['ALL', ...FLAVOR_FAMILIES] as (FlavorFamily | 'ALL')[]).map((fam) => {
                        const active = flavorFilter === fam;
                        return (
                          <Pressable
                            key={fam}
                            onPress={() => {
                              hapticSelection();
                              setFlavorFilter(fam);
                            }}
                            style={[
                              s.drawerChip,
                              { backgroundColor: screenTheme.surfaceTint, borderColor: screenTheme.hairline },
                              active && {
                                backgroundColor: activeCatalogTheme.accentSoft,
                                borderColor: activeCatalogTheme.accent,
                              },
                            ]}
                          >
                            <Text style={[s.drawerChipTxt, { color: active ? activeCatalogTheme.accent : screenTheme.textSecondary }]}>
                              {fam === 'ALL' ? 'Todos' : fam}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </Animated.View>
                )}

                <FlatList
                  data={filteredCatalog}
                  keyExtractor={(item) => item.id}
                  renderItem={renderProduct}
                  numColumns={2}
                  columnWrapperStyle={{ gap: 10 }}
                  contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
                  ListHeaderComponent={catalogListHeader}
                  ListEmptyComponent={
                    <View style={s.emptyFiltered}>
                      <Text style={[s.emptyTitle, { color: screenTheme.textPrimary }]}>Sin coincidencias</Text>
                      <Text style={[s.emptySub, { color: screenTheme.textSecondary, textAlign: 'center', marginTop: 4 }]}>
                        Prueba con otra búsqueda o limpia los filtros activos.
                      </Text>
                      <Pressable
                        onPress={clearCatalogFilters}
                        style={[s.clearBtn, { borderColor: activeCatalogTheme.accent }]}
                      >
                        <Text style={[s.clearBtnTxt, { color: activeCatalogTheme.accent }]}>Limpiar filtros</Text>
                      </Pressable>
                    </View>
                  }
                  ListFooterComponent={
                    <Pressable
                      onPress={() => {
                        hapticSelection();
                        setActiveSheet('custom');
                      }}
                      style={[s.customFooterBtn, { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline }]}
                    >
                      <Plus size={16} color={activeCatalogTheme.accent} strokeWidth={2.5} />
                      <Text style={[s.customFooterTxt, { color: screenTheme.textPrimary }]}>{t('tins.createCustom')}</Text>
                    </Pressable>
                  }
                  showsVerticalScrollIndicator={false}
                  initialNumToRender={12}
                  maxToRenderPerBatch={12}
                  windowSize={5}
                  removeClippedSubviews
                  keyboardShouldPersistTaps="handled"
                  onScrollEndDrag={catalogSheet.handleScrollEndDrag}
                />
              </>
            )}
          </RNAnimated.View>
        </View>
      </Modal>

      {/* Global Brand Catalog Downloader / Remover */}
      <BrandCatalogModal
        visible={activeSheet === 'brands'}
        catalog={sourceCatalog}
        downloadedBrands={downloadedBrands}
        accentColor={screenTheme.accent}
        onAddBrand={addFavoriteBrand}
        onRemoveBrand={handleRemoveBrand}
        isPro={isPro}
        onRequirePro={requirePro}
        onClose={() => setActiveSheet('catalog')}
      />

      {/* Finished Tins History Modal */}
      <Modal
        visible={activeSheet === 'finished'}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveSheet('none')}
      >
        <View style={s.sheetBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setActiveSheet('none')} />
          <RNAnimated.View
            style={[
              s.finishedSheet,
              { backgroundColor: screenTheme.surfaceTint, borderColor: screenTheme.hairlineStrong, paddingBottom: Math.max(insets.bottom, Space.lg) },
              finishedSheet.sheetAnimatedStyle,
            ]}
          >
            <View {...finishedSheet.dragHandlers}>
              <View style={[s.grabber, { backgroundColor: screenTheme.hairlineStrong }]} />
              <View style={s.fullSheetHead}>
                <Text style={[s.fullSheetTitle, { color: screenTheme.textPrimary }]}>Latas terminadas ({finishedTins.length})</Text>
                <Pressable onPress={() => setActiveSheet('none')} style={[s.closeBtn, { backgroundColor: screenTheme.surface2 }]} hitSlop={8}>
                  <X size={18} color={screenTheme.textSecondary} />
                </Pressable>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
              onScrollEndDrag={finishedSheet.handleScrollEndDrag}
            >
              {finishedTins.map((item) => {
                const theme = resolveBrandTheme(item.product);
                const tinImg = resolveTinImage(item.product, { allowRemote: false });
                const finDate = new Date(item.finishedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
                return (
                  <View key={item.id} style={[s.tinCard, { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline }]}>
                    <View style={s.tinTop}>
                      {tinImg ? (
                        <Image source={tinImg} style={s.tinThumb} contentFit="contain" cachePolicy="memory-disk" transition={120} />
                      ) : (
                        <View style={[s.tinDisk, { borderColor: theme.accent }]}>
                          <Text style={[s.catDiskTxt, { color: theme.accent }]}>{item.product.brandName.slice(0, 4)}</Text>
                        </View>
                      )}
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <View style={s.tinBrandRow}>
                          <View style={[s.dot, { backgroundColor: theme.accent }]} />
                          <Text style={[s.tinBrand, { color: screenTheme.textSecondary }]}>{item.product.brandName}</Text>
                          <Text style={[s.catMeta, { color: screenTheme.textMuted }]}>· {finDate}</Text>
                        </View>
                        <Text style={[s.tinName, { color: screenTheme.textPrimary }]} numberOfLines={1}>{item.product.name}</Text>
                        <Text style={[s.tinSpecs, { color: screenTheme.textSecondary, marginTop: 4 }]}>
                          {item.pouchesConsumedByUser} tuyas{item.pouchesSharedOrLost > 0 ? ` · ${item.pouchesSharedOrLost} compartidas` : ''} · {item.purchasePrice.toFixed(2)} {currencySymbol}
                        </Text>
                      </View>
                      <View style={s.tinControls}>
                        <Pressable
                          onPress={() => {
                            if (!isPro && activeTins.length >= FREE_LIMITS.maxActiveTins) {
                              requirePro('unlimited_tins');
                              return;
                            }
                            hapticNotify(Haptics.NotificationFeedbackType.Success);
                            openTin({ product: item.product, price: item.purchasePrice });
                            setActiveSheet('none');
                          }}
                          style={[s.repeatBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
                        >
                          <RotateCcw size={14} color={theme.accent} />
                          <Text style={[s.repeatTxt, { color: theme.accent }]}>Repetir</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            hapticImpact(Haptics.ImpactFeedbackStyle.Light);
                            deleteFinishedTin(item.id);
                          }}
                          style={[s.ctrlBtn, s.ctrlBtnDanger]}
                          hitSlop={6}
                        >
                          <Trash2 size={15} color={Palette.crimson} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </RNAnimated.View>
        </View>
      </Modal>

      {/* Open Tin Confirm Bottom Sheet */}
      <Modal
        visible={activeSheet === 'openTin' && !!modalProduct}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setModalProduct(null);
          setActiveSheet('catalog');
        }}
      >
        <KeyboardAvoidingView style={s.sheetBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              setModalProduct(null);
              setActiveSheet('catalog');
            }}
          />
          <RNAnimated.View
            {...openTinSheet.dragHandlers}
            style={[
              s.openConfirmSheet,
              {
                backgroundColor: screenTheme.surfaceTint,
                borderColor: screenTheme.hairlineStrong,
                paddingBottom: Math.max(insets.bottom, Space.lg),
              },
              openTinSheet.sheetAnimatedStyle,
            ]}
          >
            <Svg style={s.sheetAmbientSvg} width="100%" height={180} pointerEvents="none">
              <Defs>
                <RadialGradient id="openConfirmGlow" cx="50%" cy="0%" r="80%">
                  <Stop offset="0%" stopColor={modalTheme.accent} stopOpacity="0.22" />
                  <Stop offset="100%" stopColor={modalTheme.accent} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="180" fill="url(#openConfirmGlow)" />
            </Svg>

            <View style={[s.grabber, { backgroundColor: screenTheme.hairlineStrong }]} />

            <Pressable
              onPress={() => {
                setModalProduct(null);
                setActiveSheet('catalog');
              }}
              style={[s.openCloseFloating, { backgroundColor: screenTheme.surface2 }]}
              hitSlop={8}
            >
              <X size={18} color={screenTheme.textSecondary} />
            </Pressable>

            <View style={s.openHero}>
              <View style={[s.openHeroHalo, { backgroundColor: modalTheme.accentSoft, borderColor: modalTheme.accentBorder }]}>
                {modalImg ? (
                  <Image source={modalImg} style={s.openHeroImg} contentFit="contain" cachePolicy="memory-disk" transition={120} />
                ) : (
                  <Text style={[s.catDiskTxt, { color: modalTheme.accent, fontSize: 14 }]}>
                    {modalProduct?.brandName.slice(0, 4)}
                  </Text>
                )}
              </View>
              <Text style={[s.sheetEyebrow, { color: modalTheme.accent, marginTop: 12 }]}>
                {modalProduct?.brandName}
              </Text>
              <Text style={[s.openHeroTitle, { color: screenTheme.textPrimary }]}>{modalProduct?.name}</Text>
              <View style={[s.openSpecsPill, { backgroundColor: screenTheme.surface2 }]}>
                <Text style={[s.openSpecsTxt, { color: screenTheme.textSecondary }]}>
                  {modalProduct?.mgPerPouch} mg/bolsa · {modalProduct?.format} · {modalProduct?.flavorFamily}
                </Text>
              </View>
            </View>

            <View style={s.openModeSeg}>
              <Pressable
                onPress={() => {
                  hapticSelection();
                  setOpenMode('new');
                  if (modalProduct) setRemainingInput(String(modalProduct.defaultPouchCount));
                }}
                style={[
                  s.openModeSegBtn,
                  { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                  openMode === 'new' && { backgroundColor: modalTheme.accentSoft, borderColor: modalTheme.accent },
                ]}
              >
                <Text style={[s.openModeSegTxt, { color: openMode === 'new' ? modalTheme.accent : screenTheme.textSecondary }]}>
                  Lata nueva ({modalProduct?.defaultPouchCount ?? 20} uds)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticSelection();
                  setOpenMode('opened');
                }}
                style={[
                  s.openModeSegBtn,
                  { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                  openMode === 'opened' && { backgroundColor: modalTheme.accentSoft, borderColor: modalTheme.accent },
                ]}
              >
                <Text style={[s.openModeSegTxt, { color: openMode === 'opened' ? modalTheme.accent : screenTheme.textSecondary }]}>
                  Ya empezada
                </Text>
              </Pressable>
            </View>

            <View style={s.openConfigRow}>
              <View style={{ flex: 1 }}>
                <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Precio pagado ({currencySymbol})</Text>
                <TextInput
                  value={priceInput}
                  onChangeText={setPriceInput}
                  keyboardType="decimal-pad"
                  style={[s.openBigInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]}
                />
              </View>

              {openMode === 'opened' && modalProduct && (
                <View style={{ flex: 1.2 }}>
                  <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Bolsas restantes</Text>
                  <View style={[s.openStepper, { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline }]}>
                    <Pressable
                      onPress={() => {
                        hapticSelection();
                        const cur = parseInt(remainingInput, 10) || modalProduct.defaultPouchCount;
                        setRemainingInput(String(Math.max(1, cur - 1)));
                      }}
                      style={[s.openStepBtn, { backgroundColor: screenTheme.surface3 }]}
                    >
                      <Minus size={16} color={screenTheme.textPrimary} />
                    </Pressable>
                    <Text style={[s.openStepVal, { color: screenTheme.textPrimary }]}>
                      {Math.min(modalProduct.defaultPouchCount, Math.max(1, parseInt(remainingInput, 10) || modalProduct.defaultPouchCount))}
                    </Text>
                    <Pressable
                      onPress={() => {
                        hapticSelection();
                        const cur = parseInt(remainingInput, 10) || modalProduct.defaultPouchCount;
                        setRemainingInput(String(Math.min(modalProduct.defaultPouchCount, cur + 1)));
                      }}
                      style={[s.openStepBtn, { backgroundColor: screenTheme.surface3 }]}
                    >
                      <Plus size={16} color={screenTheme.textPrimary} />
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            <Pressable onPress={confirmOpen} style={[s.openConfirmCta, { backgroundColor: modalTheme.accent }]}>
              <Check size={18} color={modalTheme.textOnAccent} strokeWidth={2.7} />
              <Text style={[s.confirmTxt, { color: modalTheme.textOnAccent }]}>Añadir a rotación</Text>
            </Pressable>
          </RNAnimated.View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Custom Tin Modal */}
      <Modal
        visible={activeSheet === 'custom'}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveSheet('catalog')}
      >
        <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setActiveSheet('catalog')} />
          <RNAnimated.View
            {...customSheet.dragHandlers}
            style={[
              s.sheet,
              { backgroundColor: screenTheme.surfaceTint, borderColor: screenTheme.hairlineStrong },
              customSheet.sheetAnimatedStyle,
            ]}
          >
            <View style={s.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={[s.sheetEyebrow, { color: screenTheme.accent }]}>Catálogo personal</Text>
                <Text style={[s.sheetTitle, { color: screenTheme.textPrimary }]}>Nueva lata personalizada</Text>
              </View>
              <Pressable onPress={() => setActiveSheet('catalog')} style={[s.closeBtn, { backgroundColor: screenTheme.surface2 }]}>
                <X size={18} color={screenTheme.textSecondary} />
              </Pressable>
            </View>

            <View style={s.inputGrid}>
              <View style={{ flex: 1 }}>
                <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Marca</Text>
                <TextInput
                  value={customBrand}
                  onChangeText={setCustomBrand}
                  placeholder="Ej. ZYN"
                  placeholderTextColor={screenTheme.textMuted}
                  style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Nombre / sabor</Text>
                <TextInput
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="Ej. Mango Ice"
                  placeholderTextColor={screenTheme.textMuted}
                  style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]}
                />
              </View>
            </View>

            <Text style={[s.inputLbl, { color: screenTheme.textSecondary, marginTop: Space.md }]}>Familia de sabor</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {FLAVOR_FAMILIES.map((fam) => {
                const active = customFlavor === fam;
                return (
                  <Pressable
                    key={fam}
                    onPress={() => { hapticSelection(); setCustomFlavor(fam); }}
                    style={[
                      s.strengthChip,
                      { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                      active && { backgroundColor: screenTheme.accentSoft, borderColor: screenTheme.accent },
                    ]}
                  >
                    <Text style={[s.strengthChipTxt, { color: active ? screenTheme.accent : screenTheme.textSecondary }]}>{fam}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[s.inputLbl, { color: screenTheme.textSecondary, marginTop: Space.md }]}>Formato</Text>
            <View style={s.openModeRow}>
              {FORMAT_OPTIONS.map((opt) => {
                const active = customFormat === opt.format;
                return (
                  <Pressable
                    key={opt.format}
                    onPress={() => { hapticSelection(); setCustomFormat(opt.format); }}
                    style={[
                      s.openModeBtn,
                      { backgroundColor: screenTheme.surface2, borderColor: screenTheme.hairline },
                      active && { backgroundColor: screenTheme.accentSoft, borderColor: screenTheme.accent },
                    ]}
                  >
                    <Text style={[s.openModeTxt, { color: active ? screenTheme.accent : screenTheme.textSecondary }]}>{opt.format}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={s.inputGrid}>
              <View style={{ flex: 1 }}>
                <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>mg / bolsa</Text>
                <TextInput value={customMg} onChangeText={setCustomMg} keyboardType="decimal-pad" style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Bolsas</Text>
                <TextInput value={customCount} onChangeText={setCustomCount} keyboardType="number-pad" style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Precio ({currencySymbol})</Text>
                <TextInput value={customPrice} onChangeText={setCustomPrice} keyboardType="decimal-pad" style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]} />
              </View>
            </View>

            <Pressable onPress={confirmCustomProduct} style={[s.confirmBtn, { backgroundColor: screenTheme.accent }]}>
              <Plus size={18} color={screenTheme.textOnAccent} strokeWidth={2.5} />
              <Text style={[s.confirmTxt, { color: screenTheme.textOnAccent }]}>Guardar y abrir lata</Text>
            </Pressable>
          </RNAnimated.View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit Active Tin Modal */}
      <Modal
        visible={activeSheet === 'editTin' && !!editingTin}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setEditingTin(null);
          setActiveSheet('none');
        }}
      >
        <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              setEditingTin(null);
              setActiveSheet('none');
            }}
          />
          {editingTin && (() => {
            const editTheme = resolveBrandTheme(editingTin.product);
            const editImg = resolveTinImage(editingTin.product, { allowRemote: true });
            return (
              <RNAnimated.View
                {...editTinSheet.dragHandlers}
                style={[
                  s.sheet,
                  { backgroundColor: screenTheme.surfaceTint, borderColor: screenTheme.hairlineStrong },
                  editTinSheet.sheetAnimatedStyle,
                ]}
              >
                <View style={s.sheetHead}>
                  {editImg && <Image source={editImg} style={s.modalThumb} contentFit="contain" cachePolicy="memory-disk" transition={120} />}
                  <View style={{ flex: 1 }}>
                    <Text style={[s.sheetEyebrow, { color: editTheme.accent }]}>{editingTin.product.brandName}</Text>
                    <Text style={[s.sheetTitle, { color: screenTheme.textPrimary }]}>{editingTin.product.name}</Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setEditingTin(null);
                      setActiveSheet('none');
                    }}
                    style={[s.closeBtn, { backgroundColor: screenTheme.surface2 }]}
                  >
                    <X size={18} color={screenTheme.textSecondary} />
                  </Pressable>
                </View>

                <View style={s.inputGrid}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Bolsas restantes</Text>
                    <TextInput
                      value={editRemInput}
                      onChangeText={setEditRemInput}
                      keyboardType="number-pad"
                      style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Capacidad total</Text>
                    <TextInput
                      value={editTotalInput}
                      onChangeText={setEditTotalInput}
                      keyboardType="number-pad"
                      style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.inputLbl, { color: screenTheme.textSecondary }]}>Precio ({currencySymbol})</Text>
                    <TextInput
                      value={editPriceInput}
                      onChangeText={setEditPriceInput}
                      keyboardType="decimal-pad"
                      style={[s.modalInput, { backgroundColor: screenTheme.surface2, color: screenTheme.textPrimary, borderColor: screenTheme.hairline }]}
                    />
                  </View>
                </View>

                <Pressable onPress={confirmEditTin} style={[s.confirmBtn, { backgroundColor: editTheme.accent }]}>
                  <Check size={18} color={editTheme.textOnAccent} strokeWidth={2.5} />
                  <Text style={[s.confirmTxt, { color: editTheme.textOnAccent }]}>Guardar cambios</Text>
                </Pressable>
              </RNAnimated.View>
            );
          })()}
        </KeyboardAvoidingView>
      </Modal>
      <PaywallModal
        visible={!!paywallFeature}
        featureContext={paywallFeature}
        onClose={() => setPaywallFeature(null)}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.canvas },
  mainScroll: { paddingHorizontal: Space.lg, paddingTop: Space.sm },
  header: {
    paddingTop: Space.xs,
    paddingBottom: Space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 28, fontWeight: '700', color: Palette.textPrimary, letterSpacing: -0.6 },
  historyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Palette.surface1,
  },
  historyPillTxt: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
  emptyBox: { backgroundColor: Palette.surface1, borderRadius: Radii.card, padding: Space.lg },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary },
  emptySub: { fontSize: 13, color: Palette.textSecondary, marginTop: 6, lineHeight: 19 },
  primaryCta: {
    height: 52,
    borderRadius: Radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryCtaTxt: { fontSize: 15, fontWeight: '700', color: Palette.textOnAccent },
  tinCard: { backgroundColor: Palette.surface1, borderRadius: Radii.card, padding: 14, borderWidth: 1, borderColor: 'transparent' },
  tinTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  tinDisk: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.surface2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  tinBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tinBrand: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  activePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  activePillTxt: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  lowStockPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(245,158,11,0.16)' },
  lowStockTxt: { fontSize: 9, fontWeight: '800', letterSpacing: 0.6, color: Palette.amber, textTransform: 'uppercase' },
  subBrandRow: { gap: 7, paddingBottom: 4, paddingTop: 2 },
  subBrandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    height: 34,
    borderRadius: Radii.pill,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  subBrandDot: { width: 7, height: 7, borderRadius: 4 },
  subBrandTxt: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  tinName: { fontSize: 16, fontWeight: '700', color: Palette.textPrimary, letterSpacing: -0.2 },
  stockCol: { alignItems: 'flex-end' },
  stockNum: { fontSize: 20, fontWeight: '700', color: Palette.textPrimary, fontVariant: ['tabular-nums'] },
  stockDen: { fontSize: 13, fontWeight: '600', color: Palette.textMuted },
  stockSub: { fontSize: 10, fontWeight: '500', color: Palette.textMuted, marginTop: -2 },
  progressTrack: { height: 3, backgroundColor: Palette.surface3, borderRadius: 2, marginTop: 12, marginBottom: 12, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  tinBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tinSpecs: { flex: 1, paddingRight: 8, fontSize: 12, fontWeight: '500', color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
  tinControls: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ctrlBtn: { width: 35, height: 35, borderRadius: 10, backgroundColor: Palette.surface3, alignItems: 'center', justifyContent: 'center' },
  ctrlBtnDanger: { backgroundColor: 'rgba(255,77,109,0.12)' },
  ctrlDivider: { width: 1, height: 22, backgroundColor: Palette.hairline, marginHorizontal: 2 },
  undoBar: { position: 'absolute', left: Space.lg, right: Space.lg, backgroundColor: Palette.surface3, borderRadius: Radii.card, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: Palette.hairlineStrong },
  undoTxt: { flex: 1, fontSize: 13, fontWeight: '600', color: Palette.textPrimary },
  undoBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: Palette.mint, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  undoBtnTxt: { fontSize: 12, fontWeight: '700', color: Palette.textOnAccent },

  // Sheet modals
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 6, 9, 0.78)',
    justifyContent: 'flex-end',
  },
  fullSheet: {
    backgroundColor: Palette.surface1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    height: '93%',
    borderTopWidth: 1,
    borderColor: Palette.hairlineStrong,
    overflow: 'hidden',
  },
  sheetAmbientSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  finishedSheet: {
    backgroundColor: Palette.surface1,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    maxHeight: '78%',
    borderTopWidth: 1,
    borderColor: Palette.hairlineStrong,
  },
  grabber: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.hairlineStrong,
    alignSelf: 'center',
    marginBottom: Space.md,
  },
  fullSheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Space.md,
  },
  fullSheetTitle: { fontSize: 24, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.5 },
  fullSheetSub: { fontSize: 12, color: Palette.textSecondary, marginTop: 2, fontVariant: ['tabular-nums'] },
  manageBrandsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  manageBrandsTxt: { fontSize: 13, fontWeight: '600', color: Palette.textPrimary },
  emptySheet: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.md,
  },
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.surface2,
    borderRadius: Radii.inner,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  searchInput: { flex: 1, fontSize: 14, color: Palette.textPrimary },
  filterToggleBtn: {
    width: 46,
    height: 46,
    borderRadius: Radii.inner,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: Palette.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.surface1,
  },
  filterBadgeNum: { fontSize: 10, fontWeight: '800', color: Palette.textOnAccent },
  filterDrawer: {
    backgroundColor: Palette.surface2,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  filterDrawerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  filterDrawerLbl: { fontSize: 12, fontWeight: '700', color: Palette.textSecondary },
  strengthDrawerRow: {
    flexDirection: 'row',
    gap: 7,
  },
  drawerChip: {
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: Palette.surface1,
    borderWidth: 1,
    borderColor: Palette.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerChipTxt: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  brandCarousel: {
    gap: 8,
    paddingBottom: 6,
  },
  brandCard: {
    height: 52,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: Palette.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandAllIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCardImg: { width: 32, height: 32, borderRadius: 16 },
  brandCardFallback: { fontSize: 11, fontWeight: '800' },
  brandCardName: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary },
  brandCardCount: { fontSize: 10, fontWeight: '500', color: Palette.textMuted, marginTop: 1 },
  brandAddCard: {
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 15,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandAddTxt: { fontSize: 13, fontWeight: '700' },
  activeFiltersBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surface2,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 6,
  },
  activeFiltersTxt: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  clearFiltersTxt: { fontSize: 12, fontWeight: '700' },
  catTileWrap: {
    flex: 1,
    maxWidth: '48.8%',
  },
  catTile: {
    backgroundColor: Palette.surface2,
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  catTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  catTileBrand: { flex: 1, fontSize: 11, fontWeight: '700', color: Palette.textSecondary, letterSpacing: 0.2 },
  catMgBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  catMgBadgeTxt: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  catStage: {
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  catStageHalo: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  catTileImg: { width: 76, height: 76 },
  catTileName: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.textPrimary,
    lineHeight: 18,
    minHeight: 36,
  },
  catTileSpecs: {
    fontSize: 11,
    color: Palette.textMuted,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  emptyFiltered: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 42,
    paddingHorizontal: Space.lg,
  },
  clearBtn: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  clearBtnTxt: { fontSize: 13, fontWeight: '700' },
  strengthChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  strengthChipTxt: { fontSize: 12, fontWeight: '600', color: Palette.textMuted },
  catDisk: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.surface3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  catDiskTxt: { fontSize: 9, fontWeight: '700', letterSpacing: 0.4 },
  tinThumb: { width: 48, height: 48, marginRight: 12 },
  modalThumb: { width: 56, height: 56, marginRight: 12 },
  catMeta: { fontSize: 11, color: Palette.textMuted },
  customFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: 16,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: Palette.hairline,
    marginTop: 4,
  },
  customFooterTxt: { fontSize: 13, fontWeight: '600', color: Palette.textPrimary },
  repeatBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 34, borderRadius: 9, borderWidth: 1 },
  repeatTxt: { fontSize: 12, fontWeight: '700' },

  // Open tin bottom sheet
  openConfirmSheet: {
    backgroundColor: Palette.surface1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    borderTopWidth: 1,
    borderColor: Palette.hairlineStrong,
    overflow: 'hidden',
  },
  openCloseFloating: {
    position: 'absolute',
    top: Space.md,
    right: Space.lg,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  openHero: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: Space.lg,
  },
  openHeroHalo: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openHeroImg: { width: 88, height: 88 },
  openHeroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.textPrimary,
    letterSpacing: -0.4,
    marginTop: 4,
    textAlign: 'center',
  },
  openSpecsPill: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: Palette.surface2,
  },
  openSpecsTxt: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  openModeSeg: {
    flexDirection: 'row',
    gap: 10,
  },
  openModeSegBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: Palette.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openModeSegTxt: { fontSize: 13, fontWeight: '700', color: Palette.textSecondary },
  openConfigRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: Space.md,
  },
  openBigInput: {
    backgroundColor: Palette.surface2,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    fontSize: 17,
    fontWeight: '700',
    color: Palette.textPrimary,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  openStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 50,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: Palette.surface2,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  openStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openStepVal: {
    fontSize: 18,
    fontWeight: '800',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  openConfirmCta: {
    marginTop: Space.lg,
    borderRadius: Radii.button,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  // Confirm & Custom centered modals
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: Space.lg },
  sheet: { backgroundColor: Palette.surface2, borderRadius: Radii.card, padding: Space.lg, borderWidth: 1, borderColor: Palette.hairlineStrong },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  sheetEyebrow: { fontSize: 12, fontWeight: '600', letterSpacing: 0.2 },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: Palette.textPrimary, marginTop: 2 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: Palette.surface2, alignItems: 'center', justifyContent: 'center' },
  sheetSub: { fontSize: 13, color: Palette.textSecondary, marginTop: 6 },
  openModeRow: { flexDirection: 'row', gap: 8, marginTop: Space.md },
  openModeBtn: { flex: 1, paddingVertical: 9, borderRadius: Radii.inner, backgroundColor: Palette.surface1, borderWidth: 1, borderColor: Palette.hairline, alignItems: 'center' },
  openModeTxt: { fontSize: 12, fontWeight: '700', color: Palette.textSecondary },
  inputGrid: { flexDirection: 'row', gap: 12, marginTop: Space.md },
  inputLbl: { fontSize: 11, fontWeight: '600', color: Palette.textSecondary, marginBottom: 6 },
  modalInput: { backgroundColor: Palette.surface1, borderRadius: Radii.inner, paddingHorizontal: 14, height: 46, fontSize: 16, fontWeight: '600', color: Palette.textPrimary, borderWidth: 1, borderColor: Palette.hairline },
  confirmBtn: { marginTop: Space.lg, borderRadius: Radii.inner, height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  confirmTxt: { fontSize: 15, fontWeight: '700', color: Palette.textOnAccent },
});
