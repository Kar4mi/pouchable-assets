import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Clock, History, Plus, RotateCcw, Tag, Trash2, X } from 'lucide-react-native';
import { useShallow } from 'zustand/react/shallow';
import { Palette, Radii, Space } from '../../src/theme/tokens';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { ThemeBackdrop } from '../../src/components/ThemeBackdrop';
import { useT } from '../../src/i18n/translations';
import { hapticImpact, hapticSelection } from '../../src/utils/haptics';
import { usePouchStore } from '../../src/store/usePouchStore';
import { TopDownTin } from '../../src/components/TopDownTin';
import { BiometricRing } from '../../src/components/BiometricRing';
import { promptRepeatDepletedTin } from '../../src/utils/tinPrompts';

const formatTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function TodayScreen() {
  const router = useRouter();
  const theme = useAppTheme();
  const { t, locale } = useT();
  const {
    activeTins, selectedTinId, dailyMgLimit, currencySymbol, discreetMode, unitDisplay,
    showCostMetrics, lowStockThreshold,
    logs, customTriggers,
    selectTin, adjustTinStock, openTin, logPouch, attachTriggerToLog, addCustomTrigger, undoLastLog, deleteLog,
    getAllTriggers, getTodayLogs, getTodayMg, getTodaySpend, getDailySegments, getWeeklyCompliance,
  } = usePouchStore(
    useShallow((st) => ({
      activeTins: st.activeTins,
      selectedTinId: st.selectedTinId,
      dailyMgLimit: st.dailyMgLimit,
      currencySymbol: st.currencySymbol,
      discreetMode: st.discreetMode,
      unitDisplay: st.unitDisplay,
      showCostMetrics: st.showCostMetrics,
      lowStockThreshold: st.lowStockThreshold,
      logs: st.logs,
      customTriggers: st.customTriggers,
      selectTin: st.selectTin,
      adjustTinStock: st.adjustTinStock,
      openTin: st.openTin,
      logPouch: st.logPouch,
      attachTriggerToLog: st.attachTriggerToLog,
      addCustomTrigger: st.addCustomTrigger,
      undoLastLog: st.undoLastLog,
      deleteLog: st.deleteLog,
      getAllTriggers: st.getAllTriggers,
      getTodayLogs: st.getTodayLogs,
      getTodayMg: st.getTodayMg,
      getTodaySpend: st.getTodaySpend,
      getDailySegments: st.getDailySegments,
      getWeeklyCompliance: st.getWeeklyCompliance,
    }))
  );

  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);
  const [selectedTrigger, setSelectedTrigger] = useState<string | undefined>(undefined);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [retroVisible, setRetroVisible] = useState(false);
  const [newTriggerText, setNewTriggerText] = useState('');

  const selectedTin = activeTins.find((t) => t.id === selectedTinId) ?? activeTins[0] ?? null;
  const todayLogs = useMemo(() => getTodayLogs(), [logs, getTodayLogs]);
  const todayMg = useMemo(() => getTodayMg(), [logs, getTodayMg]);
  const todaySpend = useMemo(() => getTodaySpend(), [logs, getTodaySpend]);
  const segments = useMemo(() => getDailySegments(), [logs, getDailySegments]);
  const compliance = useMemo(() => getWeeklyCompliance(), [logs, dailyMgLimit, getWeeklyCompliance]);
  const triggers = useMemo(() => getAllTriggers(), [customTriggers, getAllTriggers]);
  const actionColor = theme.accent;
  const lowStockCount = lowStockThreshold > 0
    ? activeTins.filter((tin) => tin.remainingPouches <= lowStockThreshold).length
    : 0;

  const handleLogNow = (minutesAgo = 0) => {
    if (!selectedTin) { router.push('/(tabs)/two?openCatalog=1'); return; }
    const res = logPouch({ consumedAt: new Date(Date.now() - minutesAgo * 60000) });
    if (res.success && res.logId) {
      hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
      setLastLoggedId(res.logId);
      setSelectedTrigger(undefined);
      setRetroVisible(false);
      if (res.emptyTin && res.finishedTin) {
        promptRepeatDepletedTin(res.finishedTin, openTin);
      }
    }
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: theme.canvasTint }]} edges={['top']}>
      <ThemeBackdrop theme={theme} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View>
            <Text style={[s.title, { color: theme.textPrimary }]}>Pouchable</Text>
            <Text style={[s.sub, { color: theme.textSecondary }]}>
              {new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' })}
            </Text>
          </View>
          <View style={[s.badge, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
            <View style={[s.badgeDot, { backgroundColor: actionColor }]} />
            <Text style={[s.badgeText, { color: theme.textPrimary }]}>
              {dailyMgLimit > 0 ? `${compliance.daysUnderLimit}/${Math.max(1, compliance.totalActiveDays)}d en meta` : t('today.freeMode')}
            </Text>
          </View>
        </View>

        <View style={s.secRow}>
          <Text style={[s.secLbl, { color: theme.textSecondary }]}>{t('today.inRotation')}</Text>
          <Text style={[s.secHint, { color: lowStockCount > 0 ? Palette.amber : theme.textMuted }]}>
            {lowStockCount > 0
              ? `${lowStockCount} ${lowStockCount === 1 ? 'lata casi vacía' : 'latas casi vacías'}`
              : t('today.longPressHint')}
          </Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Space.sm }}>
          {activeTins.map((tin) => (
            <TopDownTin
              key={tin.id} tin={tin} isSelected={selectedTin?.id === tin.id} discreetMode={discreetMode} unitDisplay={unitDisplay}
              onSelect={() => selectTin(tin.id)}
              onLongPress={() => Alert.alert(`Stock · ${tin.product.name}`, 'Descuenta bolsas regaladas sin sumar mg ni gasto:', [
                { text: 'Cancelar', style: 'cancel' },
                { text: '−1 bolsa', onPress: () => adjustTinStock(tin.id, -1) },
                { text: '−2 bolsas', onPress: () => adjustTinStock(tin.id, -2) },
              ])}
            />
          ))}
          <Pressable
            onPress={() => router.push('/(tabs)/two?openCatalog=1')}
            style={[s.addCard, { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]}
          >
            <View style={[s.addCircle, { backgroundColor: theme.surface2 }]}>
              <Plus size={20} color={actionColor} strokeWidth={2} />
            </View>
            <Text style={[s.addTxt, { color: theme.textSecondary }]}>{t('today.addTin')}</Text>
          </Pressable>
        </ScrollView>

        <BiometricRing todayMg={todayMg} dailyLimit={dailyMgLimit} segments={segments} discreetMode={discreetMode} />

        <View style={[s.metricStrip, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          {showCostMetrics && (
            <>
              <View style={s.metricCol}>
                <Text style={[s.mLbl, { color: theme.textSecondary }]}>{t('today.spendToday')}</Text>
                <Text style={[s.mVal, { color: theme.textPrimary }]}>{todaySpend.toFixed(2)} {currencySymbol}</Text>
              </View>
              <View style={[s.metricDiv, { backgroundColor: theme.hairline }]} />
            </>
          )}
          <View style={s.metricCol}>
            <Text style={[s.mLbl, { color: theme.textSecondary }]}>{t('today.pouches')}</Text>
            <Text style={[s.mVal, { color: theme.textPrimary }]}>{todayLogs.length}</Text>
          </View>
          <View style={[s.metricDiv, { backgroundColor: theme.hairline }]} />
          <View style={s.metricCol}>
            <Text style={[s.mLbl, { color: theme.textSecondary }]}>{t('today.last')}</Text>
            <Text style={[s.mVal, { color: theme.textPrimary }]}>{todayLogs[0] ? formatTime(todayLogs[0].consumedAt) : '—'}</Text>
          </View>
        </View>

        {lastLoggedId && (
          <View style={[s.trigBox, { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]}>
            <View style={s.trigHead}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Tag size={13} color={actionColor} />
                <Text style={[s.trigTitle, { color: theme.textPrimary }]}>Contexto rápido (opcional)</Text>
              </View>
              <Pressable onPress={() => setLastLoggedId(null)} hitSlop={10}>
                <X size={15} color={theme.textSecondary} />
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {triggers.map((tag) => {
                const active = selectedTrigger === tag;
                return (
                  <Pressable
                    key={tag}
                    onPress={() => {
                      hapticSelection();
                      const next = selectedTrigger === tag ? undefined : tag;
                      setSelectedTrigger(next);
                      attachTriggerToLog(lastLoggedId, next);
                    }}
                    style={[
                      s.chip,
                      { backgroundColor: theme.surface2, borderColor: theme.hairline },
                      active && { backgroundColor: actionColor, borderColor: actionColor },
                    ]}
                  >
                    <Text style={[s.chipTxt, { color: active ? theme.textOnAccent : theme.textPrimary }]}>{tag}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        <View style={{ marginTop: Space.xs }}>
          <View style={{ flexDirection: 'row', gap: Space.sm }}>
            <Pressable
              onPress={() => handleLogNow(0)}
              style={({ pressed }) => [
                s.mainBtn,
                { backgroundColor: actionColor, transform: [{ scale: pressed ? 0.98 : 1 }] },
              ]}
            >
              <Plus size={20} color={theme.textOnAccent} strokeWidth={2.5} />
              <Text style={[s.mainBtnTxt, { color: theme.textOnAccent }]} numberOfLines={1}>
                {selectedTin ? `1 Pouch · ${discreetMode ? 'Activa' : `${selectedTin.product.brandName} ${selectedTin.product.name}`}` : t('today.openTin')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRetroVisible(true)}
              style={[s.retroBtn, { backgroundColor: theme.surfaceTint, borderColor: theme.hairline }]}
            >
              <Clock size={20} color={theme.textPrimary} strokeWidth={1.8} />
            </Pressable>
          </View>

          <View style={s.secActions}>
            <Pressable onPress={() => setHistoryVisible(true)} style={s.ghost}>
              <History size={14} color={theme.textSecondary} />
              <Text style={[s.ghostTxt, { color: theme.textSecondary }]}>{t('today.viewTodayLogs')} ({todayLogs.length})</Text>
            </Pressable>
            {todayLogs.length > 0 && (
              <Pressable onPress={() => { hapticImpact(Haptics.ImpactFeedbackStyle.Light); undoLastLog(); setLastLoggedId(null); }} style={s.ghost}>
                <RotateCcw size={14} color={Palette.amber} />
                <Text style={[s.ghostTxt, { color: Palette.amber }]}>{t('today.undo')}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>

      <Modal visible={retroVisible} transparent animationType="fade">
        <Pressable style={s.backdrop} onPress={() => setRetroVisible(false)}>
          <Pressable style={[s.sheet, { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]} onPress={() => {}}>
            <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />
            <Text style={[s.shTitle, { color: theme.textPrimary }]}>Registrar toma anterior</Text>
            <Text style={[s.shSub, { color: theme.textSecondary }]}>Añade una bolsa sin activar el cronómetro:</Text>
            <View style={s.rGrid}>
              {[10, 20, 30, 45, 60, 90].map((m) => (
                <Pressable
                  key={m}
                  onPress={() => handleLogNow(m)}
                  style={[s.rOpt, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
                >
                  <Text style={[s.rOptTxt, { color: theme.textPrimary }]}>Hace {m} min</Text>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={historyVisible} transparent animationType="slide" onRequestClose={() => setHistoryVisible(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={s.backdrop} onPress={() => setHistoryVisible(false)}>
            <Pressable style={[s.sheet, { maxHeight: '78%', backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]} onPress={() => {}}>
              <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[s.shTitle, { color: theme.textPrimary }]}>Tomas de hoy ({todayLogs.length})</Text>
                <Pressable onPress={() => setHistoryVisible(false)} hitSlop={8}>
                  <X size={20} color={theme.textSecondary} />
                </Pressable>
              </View>
              <ScrollView style={{ marginTop: Space.md }} keyboardShouldPersistTaps="handled">
                {todayLogs.length === 0 ? (
                  <Text style={[s.empty, { color: theme.textSecondary }]}>Aún no has registrado ninguna bolsa hoy.</Text>
                ) : todayLogs.map((item) => {
                  const isEditing = editingLogId === item.id;
                  return (
                    <View key={item.id} style={[s.logWrap, { borderBottomColor: theme.hairline }]}>
                      <Pressable
                        onPress={() => {
                          hapticSelection();
                          setEditingLogId(isEditing ? null : item.id);
                        }}
                        style={s.logRow}
                      >
                        <View style={[s.dot, { backgroundColor: item.accentHex }]} />
                        <View style={{ flex: 1, marginLeft: Space.md }}>
                          <Text style={[s.logTitle, { color: theme.textPrimary }]}>
                            {discreetMode ? 'Dosis registrada' : `${item.brandName} ${item.productName}`}
                          </Text>
                          <Text style={[s.logMeta, { color: theme.textSecondary }]}>
                            {formatTime(item.consumedAt)} · {item.mgConsumed} mg
                            {showCostMetrics ? ` · ${item.costImputed.toFixed(2)} ${currencySymbol}` : ''}
                            {item.trigger ? ` · #${item.trigger}` : ''}
                          </Text>
                        </View>
                        <Pressable onPress={() => { hapticImpact(Haptics.ImpactFeedbackStyle.Light); deleteLog(item.id); }} hitSlop={10}>
                          <Trash2 size={16} color={theme.textSecondary} />
                        </Pressable>
                      </Pressable>
                      {isEditing && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 10 }}>
                          {triggers.map((tag) => {
                            const active = item.trigger === tag;
                            return (
                              <Pressable
                                key={tag}
                                onPress={() => {
                                  hapticSelection();
                                  attachTriggerToLog(item.id, active ? undefined : tag);
                                }}
                                style={[
                                  s.chip,
                                  { backgroundColor: theme.surface2, borderColor: theme.hairline },
                                  active && { backgroundColor: actionColor, borderColor: actionColor },
                                ]}
                              >
                                <Text style={[s.chipTxt, { color: active ? theme.textOnAccent : theme.textPrimary }]}>{tag}</Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      )}
                    </View>
                  );
                })}
                <View style={s.addTrigBox}>
                  <TextInput
                    value={newTriggerText}
                    onChangeText={setNewTriggerText}
                    placeholder="Nuevo contexto (ej. Gimnasio)..."
                    placeholderTextColor={theme.textMuted}
                    style={[s.input, { backgroundColor: theme.surface2, borderColor: theme.hairline, color: theme.textPrimary }]}
                  />
                  <Pressable onPress={() => { if (newTriggerText.trim()) { addCustomTrigger(newTriggerText); setNewTriggerText(''); hapticSelection(); } }} style={[s.saveBtn, { backgroundColor: actionColor }]}>
                    <Text style={[s.saveTxt, { color: theme.textOnAccent }]}>{t('common.save')}</Text>
                  </Pressable>
                </View>
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.canvas },
  scroll: { padding: Space.lg, paddingBottom: 140 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Space.md },
  title: { fontSize: 26, fontWeight: '700', color: Palette.textPrimary, letterSpacing: -0.6 },
  sub: { fontSize: 13, color: Palette.textSecondary, textTransform: 'capitalize', marginTop: 2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Palette.surface1, paddingHorizontal: 11, paddingVertical: 6, borderRadius: Radii.pill },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary, fontVariant: ['tabular-nums'] },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Space.sm },
  secLbl: { fontSize: 13, fontWeight: '600', color: Palette.textSecondary },
  secHint: { fontSize: 11, color: Palette.textMuted },
  addCard: { width: 98, backgroundColor: Palette.surface1, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: Palette.hairlineStrong, alignItems: 'center', justifyContent: 'center', padding: Space.sm },
  addCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: Palette.surface2, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  addTxt: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  metricStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: Space.md,
    marginBottom: Space.md,
  },
  metricCol: { flex: 1, alignItems: 'center' },
  metricDiv: { width: 1, height: 28, backgroundColor: Palette.hairline },
  mLbl: { fontSize: 11, fontWeight: '500', color: Palette.textSecondary },
  mVal: { fontSize: 18, fontWeight: '700', color: Palette.textPrimary, fontVariant: ['tabular-nums'], marginTop: 3 },
  trigBox: { backgroundColor: Palette.surface1, borderRadius: 18, borderWidth: 1, borderColor: Palette.hairlineStrong, padding: Space.md, marginBottom: Space.md },
  trigHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Space.sm },
  trigTitle: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  chip: { backgroundColor: Palette.surface2, borderColor: Palette.hairline, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radii.pill },
  chipTxt: { fontSize: 12, fontWeight: '600', color: Palette.textPrimary },
  mainBtn: { flex: 1, height: 54, borderRadius: Radii.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: Space.lg },
  mainBtnTxt: { fontSize: 15, fontWeight: '700', color: Palette.textOnAccent },
  retroBtn: { width: 54, height: 54, borderRadius: Radii.button, backgroundColor: Palette.surface1, borderWidth: 1, borderColor: Palette.hairline, alignItems: 'center', justifyContent: 'center' },
  secActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Space.md, paddingHorizontal: Space.xs },
  ghost: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  ghostTxt: { fontSize: 13, fontWeight: '600', color: Palette.textSecondary },
  backdrop: { flex: 1, backgroundColor: 'rgba(8, 9, 12, 0.78)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Palette.surface3, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Space.xl, borderTopWidth: 1, borderColor: Palette.hairlineStrong },
  grabber: { width: 38, height: 4, borderRadius: 2, backgroundColor: Palette.hairlineStrong, alignSelf: 'center', marginBottom: Space.md },
  shTitle: { fontSize: 18, fontWeight: '700', color: Palette.textPrimary },
  shSub: { fontSize: 13, color: Palette.textSecondary, marginTop: 4, marginBottom: Space.lg },
  rGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm, marginBottom: Space.md },
  rOpt: { width: '31%', backgroundColor: Palette.surface2, borderRadius: Radii.inner, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: Palette.hairline },
  rOptTxt: { fontSize: 13, fontWeight: '700', color: Palette.textPrimary, fontVariant: ['tabular-nums'] },
  logWrap: { borderBottomWidth: 1, borderBottomColor: Palette.hairline },
  logRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  logTitle: { fontSize: 14, fontWeight: '600', color: Palette.textPrimary },
  logMeta: { fontSize: 12, color: Palette.textSecondary, marginTop: 2, fontVariant: ['tabular-nums'] },
  empty: { fontSize: 14, color: Palette.textSecondary, textAlign: 'center', paddingVertical: Space.xl },
  addTrigBox: { flexDirection: 'row', gap: Space.sm, marginTop: Space.lg, marginBottom: Space.md },
  input: { flex: 1, backgroundColor: Palette.surface2, borderRadius: Radii.inner, paddingHorizontal: 12, paddingVertical: 10, color: Palette.textPrimary, fontSize: 13, borderWidth: 1, borderColor: Palette.hairline },
  saveBtn: { backgroundColor: Palette.mint, borderRadius: Radii.inner, paddingHorizontal: 14, justifyContent: 'center' },
  saveTxt: { fontSize: 13, fontWeight: '700', color: Palette.textOnAccent },
});
