import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Check, Download, Search, Trash2, X } from 'lucide-react-native';
import { CATALOG_BRANDS, getIconicProductForBrand, Product } from '../data/catalog';
import { downloadTinImage, resolveTinImage } from '../data/tinImages';
import { resolveBrandTheme } from '../theme/brandThemes';
import { Palette, Radii, Space } from '../theme/tokens';
import { FREE_LIMITS, ProFeatureKey } from '../config/entitlements';
import { hapticImpact, hapticNotify, hapticSelection } from '../utils/haptics';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_SIZE = 78;
const RING_STROKE = 3.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

interface Props {
  visible: boolean;
  catalog: Product[];
  downloadedBrands: string[];
  accentColor: string;
  isPro?: boolean;
  onRequirePro?: (feature: ProFeatureKey) => void;
  onAddBrand: (brand: string) => void;
  onRemoveBrand: (brand: string) => void;
  onClose: () => void;
}

interface TileProps {
  brand: string;
  count: number;
  product?: Product;
  downloaded: boolean;
  atFreeCap: boolean;
  onBlockedByFreeCap: () => void;
  onAddBrand: (brand: string) => void;
  onRemoveBrand: (brand: string) => void;
}

const BrandCatalogTile = React.memo<TileProps>(({
  brand,
  count,
  product,
  downloaded,
  atFreeCap,
  onBlockedByFreeCap,
  onAddBrand,
  onRemoveBrand,
}) => {
  const theme = resolveBrandTheme(product);
  const imgSrc = product ? resolveTinImage(product, { allowRemote: false }) : null;

  const animLen = useSharedValue(downloaded ? RING_CIRC : 0);
  const scale = useSharedValue(1);
  const [downloading, setDownloading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!downloading) {
      animLen.value = withTiming(downloaded ? RING_CIRC : 0, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [downloaded, downloading, animLen]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDasharray: `${animLen.value} ${RING_CIRC}`,
  }));

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (downloaded) {
      hapticImpact(Haptics.ImpactFeedbackStyle.Light);
      setDownloading(false);
      onRemoveBrand(brand);
      return;
    }

    if (downloading) return;

    if (atFreeCap) {
      hapticSelection();
      onBlockedByFreeCap();
      return;
    }

    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    setDownloading(true);
    if (product) {
      downloadTinImage(product.id, product.imageUrl);
    }

    animLen.value = 0;
    animLen.value = withTiming(RING_CIRC, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setDownloading(false);
      onAddBrand(brand);
      hapticNotify(Haptics.NotificationFeedbackType.Success);
    }, 430);
  }, [downloaded, downloading, atFreeCap, onBlockedByFreeCap, brand, product, animLen, onAddBrand, onRemoveBrand]);

  const showActive = downloaded || downloading;

  return (
    <Animated.View style={[s.tileWrap, cardStyle]}>
      <Pressable
        onPress={handlePress}
        onPressIn={() => {
          scale.value = withSpring(0.96, { damping: 16, stiffness: 320 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 14, stiffness: 280 });
        }}
        style={[
          s.tile,
          downloaded && { borderColor: theme.accentBorder, backgroundColor: theme.accentSoft },
          downloading && { borderColor: theme.accent, backgroundColor: Palette.surface2 },
        ]}
      >
        <View style={s.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={showActive ? Palette.surface3 : Palette.hairline}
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
                style={s.tinImg}
                contentFit="contain"
                cachePolicy="memory-disk"
                transition={120}
              />
            ) : (
              <Text style={[s.fallbackTxt, { color: theme.accent }]} numberOfLines={1}>
                {brand.slice(0, 4).toUpperCase()}
              </Text>
            )}
          </View>

          {downloaded && !downloading ? (
            <View style={[s.badge, { backgroundColor: theme.accent }]}>
              <Check size={12} color={Palette.textOnAccent} strokeWidth={3.2} />
            </View>
          ) : !downloading ? (
            <View style={s.dlBadge}>
              <Download size={11} color={Palette.textSecondary} strokeWidth={2.5} />
            </View>
          ) : null}
        </View>

        <Text style={s.tileName} numberOfLines={1}>{brand}</Text>

        <View style={s.tileSubRow}>
          {downloading ? (
            <Text style={[s.tileSub, { color: theme.accent }]}>Descargando...</Text>
          ) : downloaded ? (
            <>
              <Trash2 size={10} color={Palette.textSecondary} />
              <Text style={s.tileSub}>Descargada · Quitar</Text>
            </>
          ) : (
            <Text style={s.tileSub}>{count} sabores</Text>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
});

export const BrandCatalogModal: React.FC<Props> = ({
  visible,
  catalog,
  downloadedBrands,
  accentColor,
  isPro = true,
  onRequirePro,
  onAddBrand,
  onRemoveBrand,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const atFreeCap = !isPro && downloadedBrands.length >= FREE_LIMITS.maxDownloadedBrands;
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(visible, onClose);

  const downloadedSet = useMemo(() => new Set(downloadedBrands), [downloadedBrands]);

  const brandItems = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of catalog) {
      counts[p.brandName] = (counts[p.brandName] ?? 0) + 1;
    }
    const allBrands = Array.from(new Set([...CATALOG_BRANDS, ...Object.keys(counts)]));
    return allBrands.map((brand) => ({
      brand,
      count: counts[brand] ?? 0,
      product: getIconicProductForBrand(catalog, brand),
    }));
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? brandItems.filter((b) => b.brand.toLowerCase().includes(q)) : brandItems;
    if (q) return list;
    const dl = list.filter((b) => downloadedSet.has(b.brand));
    const rest = list.filter((b) => !downloadedSet.has(b.brand));
    return [...dl, ...rest];
  }, [brandItems, query, downloadedSet]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <RNAnimated.View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, Space.lg) }, sheetAnimatedStyle]}>
          <Svg style={s.ambientSvg} width="100%" height={180} pointerEvents="none">
            <Defs>
              <RadialGradient id="brandCatalogGlow" cx="50%" cy="0%" r="75%">
                <Stop offset="0%" stopColor={accentColor} stopOpacity="0.16" />
                <Stop offset="100%" stopColor={accentColor} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="180" fill="url(#brandCatalogGlow)" />
          </Svg>

          <View {...dragHandlers}>
            <View style={s.grabber} />

            <View style={s.head}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[s.eyebrow, { color: accentColor }]}>CATÁLOGO GLOBAL</Text>
                <Text style={s.title}>Explorar marcas</Text>
                <Text style={s.sub}>
                  Descarga tus fabricantes favoritos para abrir latas en segundos.
                </Text>
              </View>
              <Pressable onPress={onClose} style={s.closeBtn} hitSlop={8}>
                <X size={18} color={Palette.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={s.searchBox}>
            <Search size={16} color={Palette.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar marca (ZYN, VELO, PABLO...)"
              placeholderTextColor={Palette.textMuted}
              style={s.searchInput}
              autoCorrect={false}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <X size={16} color={Palette.textSecondary} />
              </Pressable>
            )}
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.brand}
            numColumns={2}
            columnWrapperStyle={{ gap: 10 }}
            contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScrollEndDrag={handleScrollEndDrag}
            renderItem={({ item }) => (
              <BrandCatalogTile
                brand={item.brand}
                count={item.count}
                product={item.product}
                downloaded={downloadedSet.has(item.brand)}
                atFreeCap={atFreeCap}
                onBlockedByFreeCap={() => onRequirePro?.('unlimited_brands')}
                onAddBrand={onAddBrand}
                onRemoveBrand={onRemoveBrand}
              />
            )}
          />

          <Pressable onPress={onClose} style={[s.doneBtn, { backgroundColor: accentColor }]}>
            <Text style={s.doneBtnTxt}>
              Listo · {downloadedBrands.length} {downloadedBrands.length === 1 ? 'marca' : 'marcas'}
            </Text>
          </Pressable>
        </RNAnimated.View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 6, 9, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Palette.surface1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: Palette.hairlineStrong,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    height: '92%',
    overflow: 'hidden',
  },
  ambientSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  grabber: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.hairlineStrong,
    alignSelf: 'center',
    marginBottom: Space.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Space.md,
  },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.1, marginBottom: 3 },
  title: { fontSize: 23, fontWeight: '800', color: Palette.textPrimary, letterSpacing: -0.5 },
  sub: { fontSize: 13, color: Palette.textSecondary, marginTop: 3, lineHeight: 18 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.surface2,
    borderRadius: Radii.inner,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: Palette.hairline,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 14, color: Palette.textPrimary },
  tileWrap: {
    flex: 1,
    maxWidth: '49%',
  },
  tile: {
    backgroundColor: Palette.surface2,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Palette.hairline,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  ringCenter: {
    position: 'absolute',
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tinImg: { width: 60, height: 60, borderRadius: 30 },
  fallbackTxt: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.surface1,
  },
  dlBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.surface1,
  },
  tileName: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary, textAlign: 'center' },
  tileSubRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  tileSub: { fontSize: 12, fontWeight: '500', color: Palette.textMuted },
  doneBtn: {
    height: 52,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Space.sm,
  },
  doneBtnTxt: { fontSize: 15, fontWeight: '800', color: Palette.textOnAccent },
});
