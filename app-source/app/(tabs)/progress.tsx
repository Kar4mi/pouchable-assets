import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Award, CheckCircle2, Clock, Crown, Flame, Lock, Minus, Plus, ShieldAlert, TrendingDown, Users, X } from 'lucide-react-native';
import { useShallow } from 'zustand/react/shallow';
import { Palette, Radii, Space } from '../../src/theme/tokens';
import { computeTaperStatus, usePouchStore } from '../../src/store/usePouchStore';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { ThemeBackdrop } from '../../src/components/ThemeBackdrop';
import { useT } from '../../src/i18n/translations';
import { hapticNotify, hapticSelection } from '../../src/utils/haptics';
import { DEFAULT_TRIGGERS } from '../../src/data/catalog';
import { ProFeatureKey } from '../../src/config/entitlements';
import { PaywallModal } from '../../src/components/PaywallModal';
import { PouchessModal } from '../../src/components/PouchessModal';
import { CirclesModal } from '../../src/components/CirclesModal';
import { formatCleanDuration } from '../../src/utils/circleSync';

const DAY_LABELS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const CRAVING_TRIGGERS = [...DEFAULT_TRIGGERS, 'Estrés'];
const TAPER_WEEKS = [4, 6, 8, 12] as const;

const TIME_BLOCKS = [
  { id: 'early', label: '00-06h', short: 'Madrug.', from: 0, to: 6 },
  { id: 'morning', label: '06-11h', short: 'Mañana', from: 6, to: 11 },
  { id: 'noon', label: '11-15h', short: 'Mediodía', from: 11, to: 15 },
  { id: 'afternoon', label: '15-19h', short: 'Tarde', from: 15, to: 19 },
  { id: 'night', label: '19-24h', short: 'Noche', from: 19, to: 24 },
] as const;

const AnimatedBar: React.FC<{ height: number; color: string }> = ({ height, color }) => {
  const animH = useSharedValue(4);

  useEffect(() => {
    animH.value = withTiming(height, {
      duration: 450,
      easing: Easing.out(Easing.cubic),
    });
  }, [height, animH]);

  const style = useAnimatedStyle(() => ({
    height: animH.value,
    backgroundColor: color,
  }));

  return <Animated.View style={[s.barFill, style]} />;
};

export default function ProgressScreen() {
  const theme = useAppTheme();
  const { t, locale } = useT();
  const {
    discreetMode, logs, cravingsByDay, cravingLogs, taperPlan, cigarettePackPrice,
    dailyMgLimit, monthlyBudget, currencySymbol, showCostMetrics,
    getWeeklyCompliance, getTodayMg, getTodayCravingsResisted, logCravingResisted,
    startTaperPlan, stopTaperPlan, syncTaperLimitIfNeeded, updateSettings, isPro,
    circles, pouchessStats,
  } = usePouchStore(
    useShallow((st) => ({
      isPro: st.isPro,
      circles: st.circles,
      pouchessStats: st.pouchessStats,
      discreetMode: st.discreetMode,
      logs: st.logs,
      cravingsByDay: st.cravingsByDay,
      cravingLogs: st.cravingLogs,
      taperPlan: st.taperPlan,
      cigarettePackPrice: st.cigarettePackPrice,
      dailyMgLimit: st.dailyMgLimit,
      monthlyBudget: st.monthlyBudget,
      currencySymbol: st.currencySymbol,
      showCostMetrics: st.showCostMetrics,
      getWeeklyCompliance: st.getWeeklyCompliance,
      getTodayMg: st.getTodayMg,
      getTodayCravingsResisted: st.getTodayCravingsResisted,
      logCravingResisted: st.logCravingResisted,
      startTaperPlan: st.startTaperPlan,
      stopTaperPlan: st.stopTaperPlan,
      syncTaperLimitIfNeeded: st.syncTaperLimitIfNeeded,
      updateSettings: st.updateSettings,
    }))
  );
  const [packPriceInput, setPackPriceInput] = useState(cigarettePackPrice.toFixed(2));
  const [taperModalOpen, setTaperModalOpen] = useState(false);
  const [taperStartMg, setTaperStartMg] = useState(40);
  const [taperTargetMg, setTaperTargetMg] = useState(10);
  const [taperWeeks, setTaperWeeks] = useState<number>(6);
  const [taperAutoApply, setTaperAutoApply] = useState(true);
  const [paywallFeature, setPaywallFeature] = useState<ProFeatureKey | null>(null);
  const [pouchessOpen, setPouchessOpen] = useState(false);
  const [circlesOpen, setCirclesOpen] = useState(false);
  const cleanStreakLabel = useMemo(
    () => formatCleanDuration(logs[0]?.consumedAt ?? null),
    [logs]
  );

  useEffect(() => {
    syncTaperLimitIfNeeded();
  }, [syncTaperLimitIfNeeded]);

  useEffect(() => {
    setPackPriceInput(cigarettePackPrice.toFixed(2));
  }, [cigarettePackPrice]);

  const cravingsResisted = useMemo(() => getTodayCravingsResisted(), [cravingsByDay, getTodayCravingsResisted]);
  const todayMg = useMemo(() => getTodayMg(), [logs, getTodayMg]);
  const compliance = useMemo(() => getWeeklyCompliance(), [logs, dailyMgLimit, getWeeklyCompliance]);
  const taperStatus = useMemo(() => (taperPlan ? computeTaperStatus(taperPlan) : null), [taperPlan]);

  const openTaperSetup = () => {
    hapticSelection();
    if (!isPro && !taperPlan) {
      setPaywallFeature('taper_plan');
      return;
    }
    if (taperPlan) {
      setTaperStartMg(taperPlan.startMg);
      setTaperTargetMg(taperPlan.targetMg);
      setTaperWeeks(taperPlan.weeks);
      setTaperAutoApply(taperPlan.autoApplyLimit);
    } else {
      const base = Math.max(15, Math.round(compliance.avgDailyMg || dailyMgLimit || 40));
      setTaperStartMg(base);
      setTaperTargetMg(Math.max(0, Math.round(base * 0.25 / 5) * 5));
      setTaperWeeks(6);
      setTaperAutoApply(true);
    }
    setTaperModalOpen(true);
  };

  const proPill = (
    <View style={[s.proPill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
      <Lock size={10} color={theme.accent} strokeWidth={2.6} />
      <Text style={[s.proPillTxt, { color: theme.accent }]}>PRO</Text>
    </View>
  );

  const renderProLock = (message: string) => (
    <Pressable
      onPress={() => { hapticSelection(); setPaywallFeature('advanced_analytics'); }}
      style={[s.lockBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
    >
      <Text style={[s.cravingSub, { color: theme.textSecondary }]}>{message}</Text>
      <View style={[s.lockBtn, { backgroundColor: theme.accent }]}>
        <Lock size={13} color={theme.textOnAccent} strokeWidth={2.5} />
        <Text style={[s.resistTxt, { color: theme.textOnAccent }]}>{t('paywall.unlockAnalytics')}</Text>
      </View>
    </Pressable>
  );

  const handleSaveTaper = () => {
    const cleanTarget = Math.min(taperStartMg - 5 >= 0 ? taperStartMg - 5 : 0, taperTargetMg);
    startTaperPlan({
      startMg: taperStartMg,
      targetMg: Math.max(0, cleanTarget),
      weeks: taperWeeks,
      autoApplyLimit: taperAutoApply,
    });
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    setTaperModalOpen(false);
  };

  const { weekMg, weekSpend, monthSpend, topFamilies } = useMemo(() => {
    const nowRef = new Date();
    const weekCutoff = nowRef.getTime() - 7 * 86400000;
    const curYear = nowRef.getFullYear();
    const curMonth = nowRef.getMonth();
    let wMg = 0;
    let wSpend = 0;
    let mSpend = 0;
    const famMap = new Map<string, { label: string; mg: number; count: number; accent: string }>();
    for (const l of logs) {
      const d = new Date(l.consumedAt);
      if (d.getTime() >= weekCutoff) {
        wMg += l.mgConsumed;
        wSpend += l.costImputed;
        const fKey = discreetMode ? l.flavorFamily : l.brandName;
        const prev = famMap.get(fKey) ?? { label: fKey, mg: 0, count: 0, accent: l.accentHex };
        prev.mg += l.mgConsumed;
        prev.count += 1;
        famMap.set(fKey, prev);
      }
      if (d.getFullYear() === curYear && d.getMonth() === curMonth) {
        mSpend += l.costImputed;
      }
    }
    const sortedFam = Array.from(famMap.values()).sort((a, b) => b.mg - a.mg).slice(0, 4);
    return { weekMg: wMg, weekSpend: wSpend, monthSpend: mSpend, topFamilies: sortedFam };
  }, [logs, discreetMode]);

  const { topTriggers, totalTaggedTriggers, hourBlocks, peakBlock, weekCravingsTotal } = useMemo(() => {
    const trigMap = new Map<string, { label: string; logsCount: number; cravingsCount: number; total: number }>();
    const addTrig = (raw: string | undefined, kind: 'log' | 'craving') => {
      const clean = raw?.trim();
      if (!clean) return;
      const cur = trigMap.get(clean) ?? { label: clean, logsCount: 0, cravingsCount: 0, total: 0 };
      if (kind === 'log') cur.logsCount += 1;
      else cur.cravingsCount += 1;
      cur.total += 1;
      trigMap.set(clean, cur);
    };

    const counts = TIME_BLOCKS.map((b) => ({ ...b, count: 0 }));
    for (const l of logs) {
      addTrig(l.trigger, 'log');
      const h = new Date(l.consumedAt).getHours();
      const idx = counts.findIndex((b) => h >= b.from && h < b.to);
      if (idx >= 0) counts[idx].count += 1;
    }
    for (const c of cravingLogs) {
      addTrig(c.trigger, 'craving');
    }

    const sortedTriggers = Array.from(trigMap.values()).sort((a, b) => b.total - a.total).slice(0, 5);
    const taggedTotal = Array.from(trigMap.values()).reduce((s, x) => s + x.total, 0);

    const maxBlock = Math.max(1, ...counts.map((c) => c.count));
    const blocksWithHeight = counts.map((b) => ({
      ...b,
      height: b.count === 0 ? 4 : Math.max(10, Math.round((b.count / maxBlock) * 44)),
      pct: logs.length > 0 ? Math.round((b.count / logs.length) * 100) : 0,
    }));
    const best = logs.length > 0
      ? [...blocksWithHeight].sort((a, b) => b.count - a.count)[0]
      : null;

    let weekCrv = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      weekCrv += cravingsByDay[k] ?? 0;
    }

    return {
      topTriggers: sortedTriggers,
      totalTaggedTriggers: taggedTotal,
      hourBlocks: blocksWithHeight,
      peakBlock: best,
      weekCravingsTotal: weekCrv,
    };
  }, [logs, cravingLogs, cravingsByDay]);

  const weekDays = useMemo(() => {
    const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const totals = new Map<string, number>();
    for (const l of logs) {
      const k = keyOf(new Date(l.consumedAt));
      totals.set(k, (totals.get(k) ?? 0) + l.mgConsumed);
    }
    const rawDays = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const mg = Number((totals.get(keyOf(d)) ?? 0).toFixed(1));
      const color =
        mg === 0
          ? Palette.surface3
          : dailyMgLimit <= 0 || mg <= dailyMgLimit * 0.85
            ? Palette.mint
            : mg <= dailyMgLimit
              ? Palette.amber
              : Palette.crimson;
      return {
        key: d.toISOString().slice(0, 10),
        label: i === 6 ? 'Hoy' : DAY_LABELS[d.getDay()],
        isToday: i === 6,
        mg,
        color,
      };
    });
    const peak = Math.max(dailyMgLimit > 0 ? dailyMgLimit : 10, ...rawDays.map((x) => x.mg), 1);
    return rawDays.map((x) => ({
      ...x,
      barHeight: x.mg === 0 ? 4 : Math.max(8, Math.round((x.mg / peak) * 58)),
    }));
  }, [logs, dailyMgLimit]);

  const packPrice = parseFloat(packPriceInput.replace(',', '.')) || cigarettePackPrice;
  const handlePackPriceChange = (text: string) => {
    setPackPriceInput(text);
    const parsed = parseFloat(text.replace(',', '.'));
    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 100) {
      updateSettings({ cigarettePackPrice: Number(parsed.toFixed(2)) });
    }
  };
  const equivCigarettes = Math.round(weekMg / 1.1);
  const netSaved = Math.max(0, (equivCigarettes / 20) * packPrice - weekSpend);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: theme.canvasTint }]} edges={['top']}>
      <ThemeBackdrop theme={theme} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[s.title, { color: theme.textPrimary }]}>{t('progress.title')}</Text>
        <Text style={[s.sub, { color: theme.textSecondary }]}>{t('progress.subtitle')}</Text>

        <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.rowBetween}>
            <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('progress.last7Days')}</Text>
            <Text style={[s.badgeTxt, { color: theme.accent }]}>
              {dailyMgLimit > 0 ? `${compliance.daysUnderLimit}/7 días en meta` : `${compliance.totalActiveDays}/7 activos`}
            </Text>
          </View>
          <View style={s.weekRow}>
            {weekDays.map((d) => (
              <View key={d.key} style={s.dayCol}>
                <Text style={[s.barVal, { color: theme.textSecondary }]}>{d.mg > 0 ? Math.round(d.mg) : '·'}</Text>
                <View style={[s.barTrack, { backgroundColor: theme.surface2 }]}>
                  <AnimatedBar height={d.barHeight} color={d.mg === 0 ? theme.surface3 : d.color} />
                </View>
                <Text style={[s.dayLbl, { color: d.isToday ? theme.accent : theme.textSecondary }, d.isToday && { fontWeight: '700' }]}>{d.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[s.kpiStrip, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.kpiCol}>
            <Text style={[s.kLbl, { color: theme.textSecondary }]}>{t('progress.avgDaily')}</Text>
            <Text style={[s.kVal, { color: theme.textPrimary }]}>{compliance.avgDailyMg} mg</Text>
            <Text style={[s.kSub, { color: theme.textMuted }]}>{dailyMgLimit > 0 ? `Límite ${dailyMgLimit} mg` : 'Sin límite'}</Text>
          </View>
          {showCostMetrics && (
            <>
              <View style={[s.kpiDiv, { backgroundColor: theme.hairline }]} />
              <View style={s.kpiCol}>
                <Text style={[s.kLbl, { color: theme.textSecondary }]}>{t('progress.monthSpend')}</Text>
                <Text style={[s.kVal, { color: theme.textPrimary }]}>{monthSpend.toFixed(2)} {currencySymbol}</Text>
                <Text style={[s.kSub, { color: theme.textMuted }]}>Meta {monthlyBudget} {currencySymbol}</Text>
              </View>
            </>
          )}
        </View>

        {topFamilies.length > 0 && (
          <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
            <Text style={[s.secLbl, { color: theme.textPrimary, marginBottom: Space.md }]}>
              {discreetMode ? 'Perfiles más usados' : 'Marcas más usadas'}
            </Text>
            <View style={{ gap: 10 }}>
              {topFamilies.map((f) => {
                const pct = Math.min(100, Math.round((f.mg / Math.max(weekMg, 1)) * 100));
                return (
                  <View key={f.label}>
                    <View style={s.rowBetween}>
                      <Text style={[s.famLbl, { color: theme.textPrimary }]}>{f.label} · {f.count} uds</Text>
                      <Text style={[s.famVal, { color: theme.textSecondary }]}>{f.mg.toFixed(1)} mg ({pct}%)</Text>
                    </View>
                    <View style={[s.famTrack, { backgroundColor: theme.surface2 }]}>
                      <View style={[s.famFill, { width: `${pct}%`, backgroundColor: discreetMode ? theme.accent : f.accent }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <TrendingDown size={16} color={theme.accent} />
              <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('progress.taperPlan')}</Text>
              {!isPro && !taperPlan ? proPill : null}
            </View>
            {taperStatus ? (
              <Text style={[s.badgeTxt, { color: theme.accent }]}>
                Semana {taperStatus.currentWeek} de {taperStatus.totalWeeks}
              </Text>
            ) : null}
          </View>

          {taperPlan && taperStatus ? (
            <View style={{ marginTop: Space.md }}>
              <View style={s.rowBetween}>
                <View>
                  <Text style={[s.taperBigVal, { color: theme.textPrimary }]}>
                    {taperStatus.currentWeekTargetMg} <Text style={[s.taperUnit, { color: theme.textSecondary }]}>mg/día</Text>
                  </Text>
                  <Text style={[s.cravingSub, { color: theme.textSecondary }]}>
                    {taperPlan.startMg} mg → {taperPlan.targetMg} mg
                    {taperStatus.nextDropDateIso
                      ? ` · Próximo ajuste: ${new Date(taperStatus.nextDropDateIso).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`
                      : ' · Última semana del plan'}
                  </Text>
                </View>
                <View style={[s.taperPctPill, { backgroundColor: theme.surface2 }]}>
                  <Text style={[s.taperPctTxt, { color: theme.accent }]}>{taperStatus.progressPct}%</Text>
                </View>
              </View>

              <View style={[s.famTrack, { backgroundColor: theme.surface2, marginTop: 12, height: 7 }]}>
                <View style={[s.famFill, { width: `${Math.max(6, taperStatus.progressPct)}%`, backgroundColor: theme.accent }]} />
              </View>

              <View style={s.taperActions}>
                <Pressable onPress={openTaperSetup} style={[s.taperBtn, { backgroundColor: theme.surface2 }]}>
                  <Text style={[s.taperBtnTxt, { color: theme.textPrimary }]}>Ajustar</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    hapticSelection();
                    stopTaperPlan();
                  }}
                  style={s.taperBtnGhost}
                >
                  <Text style={[s.taperBtnGhostTxt, { color: theme.textMuted }]}>Pausar plan</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={{ marginTop: 8 }}>
              <Text style={[s.cravingSub, { color: theme.textSecondary }]}>
                Reduce tu dosis diaria semana a semana de forma progresiva y sin saltos bruscos.
              </Text>
              <Pressable onPress={openTaperSetup} style={[s.resistBtn, { backgroundColor: theme.accent, alignSelf: 'flex-start', marginTop: 12 }]}>
                <TrendingDown size={15} color={theme.textOnAccent} strokeWidth={2.4} />
                <Text style={[s.resistTxt, { color: theme.textOnAccent }]}>Configurar plan</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.rowBetween}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('progress.cravings')}</Text>
                {weekCravingsTotal > 0 && (
                  <View style={[s.weekCrvBadge, { backgroundColor: theme.surface2 }]}>
                    <Text style={[s.weekCrvTxt, { color: theme.textSecondary }]}>{weekCravingsTotal} en 7d</Text>
                  </View>
                )}
              </View>
              <Text style={[s.cravingSub, { color: theme.textSecondary }]}>Toca +1 o marca el motivo que has superado</Text>
            </View>
            <Pressable
              onPress={() => { hapticNotify(Haptics.NotificationFeedbackType.Success); logCravingResisted(); }}
              style={[s.resistBtn, { backgroundColor: theme.accent }]}
            >
              <CheckCircle2 size={16} color={theme.textOnAccent} strokeWidth={2.4} />
              <Text style={[s.resistTxt, { color: theme.textOnAccent }]}>+1 ({cravingsResisted})</Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.triggerChipRow}>
            {CRAVING_TRIGGERS.map((trig) => (
              <Pressable
                key={trig}
                onPress={() => {
                  hapticNotify(Haptics.NotificationFeedbackType.Success);
                  logCravingResisted(trig);
                }}
                style={({ pressed }) => [s.triggerChip, { backgroundColor: theme.surface2, borderColor: theme.hairline }, pressed && { opacity: 0.7 }]}
              >
                <Plus size={11} color={theme.accent} strokeWidth={2.6} />
                <Text style={[s.triggerChipTxt, { color: theme.textPrimary }]}>{trig}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <Pressable
            onPress={() => { hapticSelection(); setPouchessOpen(true); }}
            style={[s.pouchessBar, { backgroundColor: theme.surface2, borderColor: theme.accentBorder }]}
          >
            <View style={[s.pouchessIcon, { backgroundColor: theme.accentSoft }]}>
              <Crown size={16} color={theme.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.pouchessTitle, { color: theme.textPrimary }]}>{t('pouchess.title')}</Text>
              <Text style={[s.pouchessSub, { color: theme.textSecondary }]}>
                {t('pouchess.subtitle')} · {pouchessStats.puzzlesSolved} superados
              </Text>
            </View>
            <Text style={[s.pouchessCta, { color: theme.accent }]}>{t('pouchess.play')}</Text>
          </Pressable>
        </View>

        {/* Support Circles / Friends */}
        <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
              <Users size={16} color={theme.accent} />
              <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('circles.title')}</Text>
            </View>
            <Text style={[s.badgeTxt, { color: theme.accent }]}>{cleanStreakLabel}</Text>
          </View>
          <Text style={[s.cravingSub, { color: theme.textSecondary }]}>
            {circles.length > 0
              ? `${circles.length} ${circles.length === 1 ? 'círculo activo' : 'círculos activos'} · Comparte tu racha sin tomas con amigos.`
              : 'Crea un grupo con tus amigos para comparar rachas limpias y daros ánimo al reducir.'}
          </Text>
          <Pressable
            onPress={() => { hapticSelection(); setCirclesOpen(true); }}
            style={[s.resistBtn, { backgroundColor: theme.surface2, borderWidth: 1, borderColor: theme.hairlineStrong, alignSelf: 'flex-start', marginTop: 12 }]}
          >
            <Users size={15} color={theme.accent} strokeWidth={2.2} />
            <Text style={[s.resistTxt, { color: theme.textPrimary }]}>
              {circles.length > 0 ? t('circles.view') : t('circles.create')}
            </Text>
          </Pressable>
        </View>

        <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Flame size={16} color={theme.accent} />
              <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('progress.triggers')}</Text>
              {!isPro ? proPill : null}
            </View>
            {isPro && totalTaggedTriggers > 0 && (
              <Text style={[s.kSub, { color: theme.textMuted }]}>{totalTaggedTriggers} etiquetados</Text>
            )}
          </View>

          {!isPro ? (
            renderProLock(t('paywall.lockTriggers'))
          ) : topTriggers.length === 0 ? (
            <Text style={[s.cravingSub, { color: theme.textSecondary, marginTop: 8 }]}>
              Etiqueta tus bolsitas al registrar en Hoy o tus antojos arriba para ver qué dispara tu consumo.
            </Text>
          ) : (
            <View style={{ gap: 10, marginTop: Space.md }}>
              {topTriggers.map((tr) => {
                const pct = Math.min(100, Math.round((tr.total / Math.max(1, totalTaggedTriggers)) * 100));
                return (
                  <View key={tr.label}>
                    <View style={s.rowBetween}>
                      <Text style={[s.famLbl, { color: theme.textPrimary }]}>
                        {tr.label}
                        {tr.cravingsCount > 0 ? ` · ${tr.cravingsCount} resist.` : ''}
                      </Text>
                      <Text style={[s.famVal, { color: theme.textSecondary }]}>{tr.total} ({pct}%)</Text>
                    </View>
                    <View style={[s.famTrack, { backgroundColor: theme.surface2 }]}>
                      <View style={[s.famFill, { width: `${pct}%`, backgroundColor: theme.accent }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Clock size={16} color={theme.secondaryAccent} />
              <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('progress.peakHours')}</Text>
              {!isPro ? proPill : null}
            </View>
            {isPro && peakBlock && (
              <Text style={[s.badgeTxt, { color: theme.accent }]}>
                {peakBlock.short} ({peakBlock.pct}%)
              </Text>
            )}
          </View>

          {!isPro ? (
            renderProLock(t('paywall.lockPeakHours'))
          ) : logs.length === 0 ? (
            <Text style={[s.cravingSub, { color: theme.textSecondary, marginTop: 8 }]}>
              Registra algunas tomas para detectar tu franja horaria de mayor consumo.
            </Text>
          ) : (
            <>
              <View style={s.hoursRow}>
                {hourBlocks.map((b) => {
                  const isPeak = peakBlock?.id === b.id && b.count > 0;
                  return (
                    <View key={b.id} style={s.dayCol}>
                      <Text style={[s.barVal, { color: theme.textSecondary }]}>{b.count > 0 ? b.count : '·'}</Text>
                      <View style={[s.hourTrack, { backgroundColor: theme.surface2 }]}>
                        <AnimatedBar height={b.height} color={isPeak ? theme.accent : b.count > 0 ? theme.textSecondary : theme.surface3} />
                      </View>
                      <Text style={[s.hourLbl, { color: isPeak ? theme.accent : theme.textSecondary }, isPeak && { fontWeight: '700' }]}>{b.short}</Text>
                      <Text style={[s.hourSub, { color: theme.textMuted }]}>{b.label}</Text>
                    </View>
                  );
                })}
              </View>
              {peakBlock && (
                <Text style={[s.cravingSub, { color: theme.textSecondary, marginTop: 10 }]}>
                  Tu franja más activa es {peakBlock.short.toLowerCase()} ({peakBlock.label}) con el {peakBlock.pct}% de tus tomas.
                </Text>
              )}
            </>
          )}
        </View>

        {showCostMetrics && (
          <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
            <View style={s.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Award size={16} color={Palette.amber} />
                <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('progress.savingsTitle')}</Text>
              </View>
              <View style={s.priceBox}>
                <Text style={[s.priceLbl, { color: theme.textSecondary }]}>Cajetilla</Text>
                <TextInput
                  value={packPriceInput}
                  onChangeText={handlePackPriceChange}
                  keyboardType="decimal-pad"
                  style={[s.priceInput, { backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
                />
                <Text style={[s.priceLbl, { color: theme.textSecondary }]}>{currencySymbol}</Text>
              </View>
            </View>
            <Text style={[s.bigSaving, { color: theme.accent }]}>{netSaved.toFixed(2)} {currencySymbol} ahorrados</Text>
            <Text style={[s.cravingSub, { color: theme.textSecondary }]}>Equivalente estimado a ~{equivCigarettes} cigarrillos evitados esta semana</Text>
          </View>
        )}

        <View style={[s.card, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 }}>
            <ShieldAlert size={16} color={dailyMgLimit > 0 && todayMg > dailyMgLimit ? Palette.crimson : theme.accent} />
            <Text style={[s.secLbl, { color: theme.textPrimary }]}>{t('progress.summaryToday')}</Text>
          </View>
          <Text style={[s.cravingSub, { color: theme.textSecondary }]}>
            {dailyMgLimit <= 0
              ? `Llevas ${todayMg.toFixed(1)} mg registrados hoy en modo libre (sin límite diario configurado).`
              : todayMg > dailyMgLimit
                ? `Has superado tu objetivo diario en ${(todayMg - dailyMgLimit).toFixed(1)} mg. Hidrátate y espacia la siguiente toma.`
                : `Vas por buen camino: te quedan ${Math.max(0, dailyMgLimit - todayMg).toFixed(1)} mg disponibles dentro de tu meta diaria.`}
          </Text>
        </View>
      </ScrollView>

      <Modal visible={taperModalOpen} transparent animationType="fade" onRequestClose={() => setTaperModalOpen(false)}>
        <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[s.sheet, { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]}>
            <View style={s.rowBetween}>
              <View>
                <Text style={[s.badgeTxt, { color: theme.accent }]}>Reducción gradual</Text>
                <Text style={[s.modalTitle, { color: theme.textPrimary }]}>Configurar plan</Text>
              </View>
              <Pressable onPress={() => setTaperModalOpen(false)} style={[s.closeBtn, { backgroundColor: theme.surface2 }]}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            <View style={s.stepperRow}>
              <View style={[s.stepperBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <Text style={[s.stepperLbl, { color: theme.textSecondary }]}>Inicio (mg/día)</Text>
                <View style={s.stepperCtrl}>
                  <Pressable onPress={() => { hapticSelection(); setTaperStartMg((v) => Math.max(10, v - 5)); }} style={[s.stepBtn, { backgroundColor: theme.surface3 }]}>
                    <Minus size={14} color={theme.textPrimary} />
                  </Pressable>
                  <Text style={[s.stepVal, { color: theme.textPrimary }]}>{taperStartMg}</Text>
                  <Pressable onPress={() => { hapticSelection(); setTaperStartMg((v) => Math.min(250, v + 5)); }} style={[s.stepBtn, { backgroundColor: theme.surface3 }]}>
                    <Plus size={14} color={theme.textPrimary} />
                  </Pressable>
                </View>
              </View>

              <View style={[s.stepperBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <Text style={[s.stepperLbl, { color: theme.textSecondary }]}>Meta final (mg)</Text>
                <View style={s.stepperCtrl}>
                  <Pressable onPress={() => { hapticSelection(); setTaperTargetMg((v) => Math.max(0, v - 5)); }} style={[s.stepBtn, { backgroundColor: theme.surface3 }]}>
                    <Minus size={14} color={theme.textPrimary} />
                  </Pressable>
                  <Text style={[s.stepVal, { color: theme.textPrimary }]}>{taperTargetMg}</Text>
                  <Pressable onPress={() => { hapticSelection(); setTaperTargetMg((v) => Math.min(Math.max(0, taperStartMg - 5), v + 5)); }} style={[s.stepBtn, { backgroundColor: theme.surface3 }]}>
                    <Plus size={14} color={theme.textPrimary} />
                  </Pressable>
                </View>
              </View>
            </View>

            <Text style={[s.stepperLbl, { color: theme.textSecondary, marginTop: Space.md, marginBottom: 8 }]}>Duración</Text>
            <View style={s.weeksRow}>
              {TAPER_WEEKS.map((w) => {
                const active = taperWeeks === w;
                return (
                  <Pressable
                    key={w}
                    onPress={() => { hapticSelection(); setTaperWeeks(w); }}
                    style={[
                      s.weekChip,
                      { backgroundColor: theme.surface2, borderColor: theme.hairline },
                      active && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                    ]}
                  >
                    <Text style={[s.weekChipTxt, { color: active ? theme.accent : theme.textSecondary }]}>{w} sem</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[s.autoApplyRow, { borderTopColor: theme.hairline }]}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[s.famLbl, { color: theme.textPrimary }]}>Sincronizar límite diario</Text>
                <Text style={[s.kSub, { color: theme.textMuted }]}>
                  Bajarás ~{Math.max(1, Math.round((taperStartMg - Math.min(taperStartMg, taperTargetMg)) / Math.max(1, taperWeeks - 1)))} mg cada semana
                </Text>
              </View>
              <Switch
                value={taperAutoApply}
                onValueChange={setTaperAutoApply}
                trackColor={{ false: theme.surface3, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <Pressable onPress={handleSaveTaper} style={[s.confirmBtn, { backgroundColor: theme.accent }]}>
              <Text style={[s.resistTxt, { color: theme.textOnAccent }]}>Iniciar plan de {taperWeeks} semanas</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <PaywallModal
        visible={!!paywallFeature}
        featureContext={paywallFeature}
        onClose={() => setPaywallFeature(null)}
      />
      <PouchessModal
        visible={pouchessOpen}
        isPro={isPro}
        onRequirePro={(f) => {
          setPouchessOpen(false);
          setPaywallFeature(f);
        }}
        onClose={() => setPouchessOpen(false)}
      />
      <CirclesModal
        visible={circlesOpen}
        onRequirePro={(f) => { setCirclesOpen(false); setPaywallFeature(f); }}
        onClose={() => setCirclesOpen(false)}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  proPill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  proPillTxt: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  lockBox: { marginTop: Space.md, padding: Space.md, borderRadius: Radii.inner, borderWidth: 1, gap: 12 },
  lockBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  pouchessBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: Space.md,
    padding: 11,
    borderRadius: Radii.inner,
    borderWidth: 1,
  },
  pouchessIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pouchessTitle: { fontSize: 13.5, fontWeight: '700' },
  pouchessSub: { fontSize: 11.5, marginTop: 1 },
  pouchessCta: { fontSize: 12.5, fontWeight: '800', paddingHorizontal: 6 },
  safe: { flex: 1, backgroundColor: Palette.canvas },
  scroll: { padding: Space.lg, paddingBottom: 140 },
  title: { fontSize: 28, fontWeight: '700', color: Palette.textPrimary, letterSpacing: -0.6 },
  sub: { fontSize: 13, color: Palette.textSecondary, marginTop: 4, marginBottom: Space.lg },
  card: { backgroundColor: Palette.surface1, borderRadius: Radii.card, padding: Space.lg, marginBottom: Space.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  secLbl: { fontSize: 13, fontWeight: '600', color: Palette.textPrimary },
  badgeTxt: { fontSize: 12, fontWeight: '600' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: Space.md, gap: 4 },
  dayCol: { flex: 1, alignItems: 'center', gap: 5 },
  barVal: { fontSize: 10, fontWeight: '600', color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
  barTrack: { width: 22, height: 60, borderRadius: 8, backgroundColor: Palette.surface2, justifyContent: 'flex-end', overflow: 'hidden', padding: 2 },
  barFill: { width: '100%', borderRadius: 6 },
  dayLbl: { fontSize: 11, fontWeight: '500', color: Palette.textSecondary },
  kpiStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface1,
    borderRadius: Radii.card,
    paddingVertical: Space.md,
    paddingHorizontal: Space.lg,
    marginBottom: Space.md,
  },
  kpiCol: { flex: 1 },
  kpiDiv: { width: 1, height: 42, backgroundColor: Palette.hairline, marginHorizontal: Space.md },
  kLbl: { fontSize: 12, fontWeight: '500', color: Palette.textSecondary },
  kVal: { fontSize: 22, fontWeight: '700', color: Palette.textPrimary, marginTop: 4, fontVariant: ['tabular-nums'] },
  kSub: { fontSize: 11, color: Palette.textMuted, marginTop: 2 },
  famLbl: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  famVal: { fontSize: 12, fontWeight: '500', color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
  famTrack: { height: 5, borderRadius: 3, backgroundColor: Palette.surface2, marginTop: 5, overflow: 'hidden' },
  famFill: { height: '100%', borderRadius: 3 },
  cravingSub: { fontSize: 13, color: Palette.textSecondary, marginTop: 4, lineHeight: 18 },
  resistBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Palette.mint, paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radii.inner },
  resistTxt: { fontSize: 13, fontWeight: '700', color: Palette.textOnAccent },
  priceBox: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  priceLbl: { fontSize: 12, color: Palette.textSecondary },
  priceInput: { backgroundColor: Palette.surface2, color: Palette.textPrimary, fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: Palette.hairline, minWidth: 46, textAlign: 'center' },
  bigSaving: { fontSize: 24, fontWeight: '700', color: Palette.mint, marginTop: Space.md, fontVariant: ['tabular-nums'] },
  taperBigVal: { fontSize: 24, fontWeight: '700', color: Palette.textPrimary, fontVariant: ['tabular-nums'] },
  taperUnit: { fontSize: 13, fontWeight: '600', color: Palette.textSecondary },
  taperPctPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9, backgroundColor: Palette.surface2 },
  taperPctTxt: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  taperActions: { flexDirection: 'row', gap: 8, marginTop: Space.md },
  taperBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: Palette.surface2 },
  taperBtnTxt: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  taperBtnGhost: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  taperBtnGhostTxt: { fontSize: 12, fontWeight: '600', color: Palette.textMuted },
  weekCrvBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: Palette.surface2 },
  weekCrvTxt: { fontSize: 10, fontWeight: '600', color: Palette.textSecondary },
  triggerChipRow: { gap: 6, marginTop: Space.md, paddingRight: 6 },
  triggerChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radii.pill, backgroundColor: Palette.surface2, borderWidth: 1, borderColor: Palette.hairline },
  triggerChipTxt: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: Space.md, gap: 6 },
  hourTrack: { width: 26, height: 48, borderRadius: 8, backgroundColor: Palette.surface2, justifyContent: 'flex-end', overflow: 'hidden', padding: 2 },
  hourLbl: { fontSize: 11, fontWeight: '500', color: Palette.textSecondary },
  hourSub: { fontSize: 9, color: Palette.textMuted, marginTop: -3 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.76)', justifyContent: 'center', padding: Space.lg },
  sheet: { backgroundColor: Palette.surface2, borderRadius: Radii.card, padding: Space.lg, borderWidth: 1, borderColor: Palette.hairlineStrong },
  modalTitle: { fontSize: 20, fontWeight: '700', color: Palette.textPrimary, marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: Palette.surface1, alignItems: 'center', justifyContent: 'center' },
  stepperRow: { flexDirection: 'row', gap: 10, marginTop: Space.md },
  stepperBox: { flex: 1, backgroundColor: Palette.surface1, borderRadius: Radii.inner, padding: 12, borderWidth: 1, borderColor: Palette.hairline },
  stepperLbl: { fontSize: 11, fontWeight: '600', color: Palette.textSecondary },
  stepperCtrl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  stepBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: Palette.surface2, alignItems: 'center', justifyContent: 'center' },
  stepVal: { fontSize: 18, fontWeight: '700', color: Palette.textPrimary, fontVariant: ['tabular-nums'] },
  weeksRow: { flexDirection: 'row', gap: 8 },
  weekChip: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: Palette.surface1, borderWidth: 1, borderColor: Palette.hairline, alignItems: 'center' },
  weekChipTxt: { fontSize: 12, fontWeight: '700', color: Palette.textSecondary },
  autoApplyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Space.md, paddingTop: Space.md, borderTopWidth: 1, borderTopColor: Palette.hairline },
  confirmBtn: { marginTop: Space.lg, height: 46, borderRadius: Radii.inner, alignItems: 'center', justifyContent: 'center' },
});
