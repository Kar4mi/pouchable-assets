import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { BarChart3, Check, Disc, Flame, Plus, Settings, Timer, X } from 'lucide-react-native';
import { useShallow } from 'zustand/react/shallow';
import { usePouchStore } from '../store/usePouchStore';
import { resolveTinImage } from '../data/tinImages';
import { resolveBrandTheme } from '../theme/brandThemes';
import { Palette, Radii, Space } from '../theme/tokens';
import { useAppTheme } from '../hooks/useAppTheme';
import { TranslationKey, useT } from '../i18n/translations';
import { hapticImpact, hapticNotify, hapticSelection } from '../utils/haptics';
import { promptRepeatDepletedTin } from '../utils/tinPrompts';

const TAB_META: Record<string, { labelKey: TranslationKey; Icon: typeof Flame }> = {
  index: { labelKey: 'tab.today', Icon: Flame },
  two: { labelKey: 'tab.tins', Icon: Disc },
  progress: { labelKey: 'tab.progress', Icon: BarChart3 },
  settings: { labelKey: 'tab.settings', Icon: Settings },
};

export const FloatingDock: React.FC<any> = ({ state, navigation, emitter, navigateToTab }) => {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { t } = useT();
  const {
    activeTins,
    selectedTinId,
    discreetMode,
    activeSession,
    selectTin,
    openTin,
    logPouch,
    finishMouthSession,
    extendMouthSession,
  } = usePouchStore(
    useShallow((st) => ({
      activeTins: st.activeTins,
      selectedTinId: st.selectedTinId,
      discreetMode: st.discreetMode,
      activeSession: st.activeSession,
      selectTin: st.selectTin,
      openTin: st.openTin,
      logPouch: st.logPouch,
      finishMouthSession: st.finishMouthSession,
      extendMouthSession: st.extendMouthSession,
    }))
  );

  const [elapsedSec, setElapsedSec] = useState(0);
  const [notifiedOvertime, setNotifiedOvertime] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const selectedTin = activeTins.find((t) => t.id === selectedTinId) ?? activeTins[0] ?? null;
  const tinImage = selectedTin && !discreetMode ? resolveTinImage(selectedTin.product) : null;

  useEffect(() => {
    if (!activeSession) {
      setElapsedSec(0);
      setNotifiedOvertime(false);
      return;
    }
    setNotifiedOvertime(false);
    const tick = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000));
      setElapsedSec(diff);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [activeSession?.logId, activeSession?.startedAt, activeSession?.targetMinutes]);

  const targetSec = (activeSession?.targetMinutes ?? 30) * 60;
  const isOvertime = Boolean(activeSession && elapsedSec >= targetSec);

  useEffect(() => {
    if (isOvertime && !notifiedOvertime) {
      setNotifiedOvertime(true);
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
    }
  }, [isOvertime, notifiedOvertime]);

  const ringSize = 54;
  const strokeWidth = 3.5;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = selectedTin
    ? Math.max(0, Math.min(1, selectedTin.remainingPouches / Math.max(1, selectedTin.totalPouches)))
    : 0;
  const dashOffset = circumference * (1 - ratio);

  const goToTinsTab = () => {
    if (navigation) {
      navigation.navigate('two');
    } else {
      const r = state.routes.find((x: any) => x.name === 'two');
      if (r) navigateToTab?.(r.key);
    }
  };

  const handleQuickLog = () => {
    if (!selectedTin) {
      hapticSelection();
      goToTinsTab();
      return;
    }
    const res = logPouch();
    if (res.success) {
      hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
      if (res.emptyTin && res.finishedTin) {
        promptRepeatDepletedTin(res.finishedTin, openTin);
      }
    }
  };

  const renderTab = (route: any, index: number) => {
    const focused = state.index === index;
    const meta = TAB_META[route.name] ?? { labelKey: 'tab.today' as TranslationKey, Icon: Flame };
    const IconComp = meta.Icon;
    const color = focused ? theme.accent : theme.textSecondary;

    return (
      <Pressable
        key={route.key}
        onPress={() => {
          setPickerOpen(false);
          hapticSelection();
          if (navigation) {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          } else {
            const event = emitter?.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event?.defaultPrevented) navigateToTab?.(route.key);
          }
        }}
        style={s.tabItem}
        hitSlop={6}
      >
        <IconComp size={20} color={color} strokeWidth={focused ? 2.2 : 1.7} />
        <Text style={[s.tabLbl, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>{t(meta.labelKey)}</Text>
      </Pressable>
    );
  };

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const sessionAccent = isOvertime ? Palette.amber : activeSession?.accentHex ?? theme.accent;

  return (
    <View style={[s.wrapper, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      {pickerOpen && (
        <Animated.View
          entering={FadeInDown.duration(180)}
          exiting={FadeOutDown.duration(140)}
          style={[s.pickerIsland, { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]}
        >
          <View style={s.pickerHeader}>
            <Text style={[s.pickerTitle, { color: theme.textSecondary }]}>Cambiar lata activa</Text>
            <Pressable onPress={() => setPickerOpen(false)} hitSlop={8}>
              <X size={15} color={theme.textSecondary} />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pickerList}>
            {activeTins.map((tin) => {
              const active = tin.id === selectedTin?.id;
              const tTheme = resolveBrandTheme(tin.product, discreetMode);
              const img = !discreetMode ? resolveTinImage(tin.product) : null;
              return (
                <Pressable
                  key={tin.id}
                  onPress={() => {
                    hapticSelection();
                    selectTin(tin.id);
                    setPickerOpen(false);
                  }}
                  style={[
                    s.pickerChip,
                    { backgroundColor: theme.surface2, borderColor: theme.hairline },
                    active && { borderColor: tTheme.accent, backgroundColor: tTheme.accentSoft },
                  ]}
                >
                  {img && <Image source={img} style={s.pickerImg} contentFit="contain" cachePolicy="memory-disk" transition={120} />}
                  <View style={{ maxWidth: 110 }}>
                    <Text style={[s.pickerBrand, { color: tTheme.accent }]} numberOfLines={1}>
                      {discreetMode ? 'LATA' : tin.product.brandName}
                    </Text>
                    <Text style={[s.pickerName, { color: theme.textPrimary }]} numberOfLines={1}>
                      {discreetMode ? `${tin.product.mgPerPouch}mg` : tin.product.name}
                    </Text>
                  </View>
                  <Text style={[s.pickerCount, { color: theme.textSecondary }]}>{tin.remainingPouches}</Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => {
                hapticSelection();
                setPickerOpen(false);
                goToTinsTab();
              }}
              style={[s.pickerAddBtn, { borderColor: theme.hairlineStrong }]}
            >
              <Plus size={15} color={theme.accent} />
              <Text style={[s.pickerAddTxt, { color: theme.accent }]}>Catálogo</Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      )}

      {activeSession && (
        <Animated.View
          entering={FadeInDown.duration(180)}
          exiting={FadeOutDown.duration(140)}
          style={[
            s.sessionIsland,
            { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong },
            isOvertime && { borderColor: Palette.amber },
          ]}
        >
          <View style={s.sessionLeft}>
            <Timer size={14} color={sessionAccent} strokeWidth={2} />
            <Text style={[s.sessionTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {isOvertime ? 'Retira la bolsa' : discreetMode ? 'En boca' : activeSession.label}
            </Text>
            <Text style={[s.sessionClock, { color: sessionAccent }]}>{clock}</Text>
          </View>
          <View style={s.sessionBtns}>
            <Pressable
              onPress={() => {
                hapticSelection();
                extendMouthSession(10);
              }}
              style={[s.extBtn, { backgroundColor: theme.surface3 }]}
              hitSlop={6}
            >
              <Text style={[s.extTxt, { color: theme.textSecondary }]}>+10m</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                hapticImpact(Haptics.ImpactFeedbackStyle.Light);
                finishMouthSession();
              }}
              style={[s.doneBtn, { backgroundColor: sessionAccent }]}
              hitSlop={6}
            >
              <Check size={13} color={theme.textOnAccent} strokeWidth={2.8} />
              <Text style={[s.doneTxt, { color: theme.textOnAccent }]}>{t('common.done')}</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      <View
        style={[
          s.dock,
          {
            backgroundColor: theme.dockBg,
            borderColor: theme.atmosphere === 'vivid' ? theme.accentBorder : theme.hairlineStrong,
          },
          theme.isLight && { shadowOpacity: 0.14 },
        ]}
      >
        {state.routes.slice(0, 2).map((r: any, i: number) => renderTab(r, i))}

        <Pressable
          onPress={handleQuickLog}
          onLongPress={() => {
            hapticImpact(Haptics.ImpactFeedbackStyle.Light);
            setPickerOpen((v) => !v);
          }}
          style={({ pressed }) => [
            s.centerAction,
            {
              transform: [{ scale: pressed ? 0.94 : 1 }],
              shadowColor: theme.accent,
            },
          ]}
        >
          <Svg width={ringSize} height={ringSize} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              stroke={theme.surface3}
              strokeWidth={strokeWidth}
              fill={theme.canvasTint}
            />
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              stroke={theme.accent}
              strokeWidth={strokeWidth}
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </Svg>

          <View style={s.centerInner}>
            {tinImage ? (
              <Image source={tinImage} style={s.centerTinImg} contentFit="contain" cachePolicy="memory-disk" transition={120} />
            ) : (
              <View style={[s.centerPlusFallback, { backgroundColor: theme.accent }]}>
                <Plus size={20} color={theme.textOnAccent} strokeWidth={2.6} />
              </View>
            )}
            <View style={[s.plusBadge, { backgroundColor: theme.accent, borderColor: theme.canvasTint }]}>
              <Text style={[s.plusBadgeTxt, { color: theme.textOnAccent }]} maxFontSizeMultiplier={1.15}>+1</Text>
            </View>
          </View>
        </Pressable>

        {state.routes.slice(2, 4).map((r: any, i: number) => renderTab(r, i + 2))}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Space.md,
    right: Space.md,
    bottom: 0,
    alignItems: 'center',
  },
  pickerIsland: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 22,
    backgroundColor: Palette.surface1,
    borderWidth: 1,
    borderColor: Palette.hairlineStrong,
    padding: 12,
    marginBottom: 8,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  pickerTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textSecondary,
  },
  pickerList: {
    gap: 8,
    alignItems: 'center',
  },
  pickerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.surface2,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.hairline,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  pickerImg: { width: 28, height: 28 },
  pickerBrand: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  pickerName: { fontSize: 12, fontWeight: '700', color: Palette.textPrimary },
  pickerCount: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.textSecondary,
    fontVariant: ['tabular-nums'],
    marginLeft: 2,
  },
  pickerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.hairlineStrong,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  pickerAddTxt: { fontSize: 12, fontWeight: '700' },
  sessionIsland: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radii.pill,
    backgroundColor: Palette.surface1,
    borderWidth: 1,
    borderColor: Palette.hairlineStrong,
    paddingVertical: 6,
    paddingLeft: 14,
    paddingRight: 8,
    marginBottom: 8,
  },
  sessionLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, marginRight: 8 },
  sessionTitle: { fontSize: 12, fontWeight: '700', color: Palette.textPrimary, flexShrink: 1 },
  sessionClock: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sessionBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  extBtn: {
    backgroundColor: Palette.surface3,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    minHeight: 32,
    justifyContent: 'center',
  },
  extTxt: { fontSize: 11, fontWeight: '700', color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    minHeight: 32,
    justifyContent: 'center',
  },
  doneTxt: { fontSize: 11, fontWeight: '800', color: Palette.textOnAccent },
  dock: {
    width: '100%',
    maxWidth: 480,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: Palette.hairlineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.42,
    shadowRadius: 18,
    elevation: 12,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 6 },
  tabLbl: { fontSize: 10, fontWeight: '600', letterSpacing: 0.1 },
  centerAction: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  centerInner: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTinImg: { width: 42, height: 42, borderRadius: 21 },
  centerPlusFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusBadge: {
    position: 'absolute',
    right: -4,
    bottom: -3,
    minWidth: 22,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.canvas,
  },
  plusBadgeTxt: { fontSize: 9, fontWeight: '900', color: Palette.textOnAccent, fontVariant: ['tabular-nums'] },
});
