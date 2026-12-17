import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  Bell,
  Check,
  ChevronRight,
  Crown,
  Download,
  EyeOff,
  FileSpreadsheet,
  FlaskConical,
  Globe,
  HeartPulse,
  Lock,
  Palette as PaletteIcon,
  RotateCcw,
  ScrollText,
  Search,
  Shield,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import { useShallow } from 'zustand/react/shallow';
import { Palette, Radii, Space } from '../../src/theme/tokens';
import { usePouchStore } from '../../src/store/usePouchStore';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { ThemeBackdrop } from '../../src/components/ThemeBackdrop';
import { ThemeStudioModal } from '../../src/components/ThemeStudioModal';
import { CURRENCIES, getCurrencyByCode } from '../../src/data/currencies';
import { LANGUAGES, useT } from '../../src/i18n/translations';
import { requestNotificationPermissions } from '../../src/utils/notifications';
import { hapticNotify, hapticSelection } from '../../src/utils/haptics';
import { csvCell } from '../../src/utils/backup';
import { clearTinImageCache } from '../../src/data/tinImages';
import { PaywallModal } from '../../src/components/PaywallModal';
import { LegalModal, LegalTab } from '../../src/components/LegalModal';
import { ProfileModal } from '../../src/components/ProfileModal';
import { ProFeatureKey } from '../../src/config/entitlements';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { t, langMeta } = useT();
  const {
    dailyMgLimit, monthlyBudget, defaultSessionMinutes, currencyCode, currencySymbol, discreetMode, unitDisplay,
    themePreference, hapticsEnabled, autoStartTimer, lowStockThreshold, showCostMetrics, confirmDestructive,
    notificationsEnabled, limitAlertsEnabled,
    selectedTinId, logs, activeTins, finishedTins, catalog, customProducts, favoriteBrands, customTriggers,
    cravingsByDay, cravingLogs, taperPlan,
    updateSettings, importBackup, resetAll, isPro, proPlan, setProStatus, userProfile,
  } = usePouchStore(
    useShallow((st) => ({
      isPro: st.isPro,
      proPlan: st.proPlan,
      setProStatus: st.setProStatus,
      userProfile: st.userProfile,
      dailyMgLimit: st.dailyMgLimit,
      monthlyBudget: st.monthlyBudget,
      defaultSessionMinutes: st.defaultSessionMinutes,
      currencyCode: st.currencyCode,
      currencySymbol: st.currencySymbol,
      discreetMode: st.discreetMode,
      unitDisplay: st.unitDisplay,
      themePreference: st.themePreference,
      hapticsEnabled: st.hapticsEnabled,
      autoStartTimer: st.autoStartTimer,
      lowStockThreshold: st.lowStockThreshold,
      showCostMetrics: st.showCostMetrics,
      confirmDestructive: st.confirmDestructive,
      notificationsEnabled: st.notificationsEnabled,
      limitAlertsEnabled: st.limitAlertsEnabled,
      selectedTinId: st.selectedTinId,
      logs: st.logs,
      activeTins: st.activeTins,
      finishedTins: st.finishedTins,
      catalog: st.catalog,
      customProducts: st.customProducts,
      favoriteBrands: st.favoriteBrands,
      customTriggers: st.customTriggers,
      cravingsByDay: st.cravingsByDay,
      cravingLogs: st.cravingLogs,
      taperPlan: st.taperPlan,
      updateSettings: st.updateSettings,
      importBackup: st.importBackup,
      resetAll: st.resetAll,
    }))
  );

  const selectedTin = activeTins.find((t) => t.id === selectedTinId) ?? activeTins[0] ?? null;
  const activeCurrency = useMemo(() => getCurrencyByCode(currencyCode, currencySymbol), [currencyCode, currencySymbol]);
  const [mgInput, setMgInput] = useState(String(dailyMgLimit));
  const [budgetInput, setBudgetInput] = useState(String(monthlyBudget));
  const [importVisible, setImportVisible] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [paywallFeature, setPaywallFeature] = useState<ProFeatureKey | 'general' | null>(null);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const gate = (feature: ProFeatureKey, action: () => void) => {
    if (isPro) {
      action();
      return;
    }
    hapticSelection();
    setPaywallFeature(feature);
  };
  const proBadge = (
    <View style={[s.proBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
      <Lock size={9} color={theme.accent} strokeWidth={2.6} />
      <Text style={[s.proBadgeTxt, { color: theme.accent }]}>PRO</Text>
    </View>
  );
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const [currencyQuery, setCurrencyQuery] = useState('');
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [languageQuery, setLanguageQuery] = useState('');

  const filteredLanguages = useMemo(() => {
    const q = languageQuery.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.region.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [languageQuery]);

  const filteredCurrencies = useMemo(() => {
    const q = currencyQuery.trim().toLowerCase();
    if (!q) return CURRENCIES;
    return CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [currencyQuery]);

  useEffect(() => {
    setMgInput(String(dailyMgLimit));
    setBudgetInput(String(monthlyBudget));
  }, [dailyMgLimit, monthlyBudget]);

  const saveGoals = () => {
    const parsedMg = parseInt(mgInput, 10);
    const parsedBud = parseFloat(budgetInput.replace(',', '.'));
    const mg = Math.max(0, Math.min(400, Number.isNaN(parsedMg) ? dailyMgLimit : parsedMg));
    const bud = Math.max(0, Number.isNaN(parsedBud) ? monthlyBudget : parsedBud);
    updateSettings({ dailyMgLimit: mg, monthlyBudget: bud });
    setMgInput(String(mg));
    setBudgetInput(String(bud));
    hapticNotify(Haptics.NotificationFeedbackType.Success);
  };

  const handleExport = async () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        dailyMgLimit,
        monthlyBudget,
        defaultSessionMinutes,
        currencyCode,
        currencySymbol,
        language: langMeta.code,
        themePreference,
        hapticsEnabled,
        autoStartTimer,
        lowStockThreshold,
        showCostMetrics,
        confirmDestructive,
        favoriteBrands,
        customTriggers,
        customProducts,
        cravingsByDay,
        cravingLogs,
        taperPlan,
        activeTins,
        finishedTins,
        logs,
      },
      null,
      2
    );
    await Share.share({ message: payload, title: 'Pouchable Backup (JSON)' });
  };

  const handleToggleNotification = async (key: 'notificationsEnabled' | 'limitAlertsEnabled', nextVal: boolean) => {
    hapticSelection();
    if (nextVal) {
      const granted = await requestNotificationPermissions();
      if (!granted) {
        Alert.alert(
          'Permiso requerido',
          'Activa las notificaciones para Pouchable en los ajustes del sistema si quieres recibir avisos de temporizador o meta.'
        );
      }
    }
    updateSettings({ [key]: nextVal });
  };

  const handleImportSubmit = () => {
    setImportError(null);
    const res = importBackup(importText);
    if (!res.ok) {
      hapticNotify(Haptics.NotificationFeedbackType.Error);
      setImportError(res.error);
      return;
    }
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    setImportVisible(false);
    setImportText('');
    Alert.alert('Copia restaurada', `Se han importado ${res.logsCount} registros y ${res.tinsCount} latas.`);
  };

  const handleExportCsv = async () => {
    const header = 'fecha,marca,producto,familia,mg,coste,moneda,contexto';
    const rows = logs.map((l) =>
      [
        csvCell(l.consumedAt),
        csvCell(l.brandName),
        csvCell(l.productName),
        csvCell(l.flavorFamily),
        l.mgConsumed,
        l.costImputed,
        csvCell(currencySymbol),
        csvCell(l.trigger ?? ''),
      ].join(',')
    );
    await Share.share({ message: [header, ...rows].join('\n'), title: 'Pouchable Historial (CSV)' });
  };

  const handleReset = () => {
    Alert.alert('Borrar datos', 'Se eliminará todo el historial y las latas guardadas.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar todo',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.clear();
          await clearTinImageCache();
          resetAll();
          hapticNotify(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: theme.canvasTint }]} edges={['top']}>
      <ThemeBackdrop theme={theme} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[s.title, { color: theme.textPrimary }]}>{t('settings.title')}</Text>
        <Text style={[s.sub, { color: theme.textSecondary }]}>{t('settings.subtitle')}</Text>

        {!isPro && (
          <Pressable
            onPress={() => { hapticSelection(); setPaywallFeature('general'); }}
            style={[s.proCard, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
          >
            <View style={[s.proIcon, { backgroundColor: theme.accent }]}>
              <Crown size={18} color={theme.textOnAccent} strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.prefTitle, { color: theme.textPrimary }]}>
                {t('settings.proTitle')}
              </Text>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>
                {t('settings.proFreeSub')}
              </Text>
            </View>
            <View style={[s.proCta, { backgroundColor: theme.accent }]}>
              <Text style={[s.proCtaTxt, { color: theme.textOnAccent }]}>{t('settings.proManage')}</Text>
            </View>
          </Pressable>
        )}

        <Pressable
          onPress={() => { hapticSelection(); setProfileModalOpen(true); }}
          style={[
            s.profileCard,
            { backgroundColor: theme.surfaceTint, borderColor: isPro ? theme.accentBorder : theme.hairline },
            !isPro && { marginTop: Space.sm },
            isPro && { marginTop: Space.lg },
          ]}
        >
          <View
            style={[
              s.profileAvatar,
              { backgroundColor: userProfile.avatarColor },
              isPro && userProfile.avatarFrame === 'gold' && { borderWidth: 2.5, borderColor: '#F5C542' },
              isPro && userProfile.avatarFrame === 'neon' && { borderWidth: 2.5, borderColor: '#00B8FF' },
              isPro && userProfile.avatarFrame === 'accent' && { borderWidth: 2.5, borderColor: theme.accent },
            ]}
          >
            {userProfile.avatarUri ? (
              <Image source={{ uri: userProfile.avatarUri }} style={s.profileAvatarImg} />
            ) : (
              <Text style={s.profileInitial}>{userProfile.displayName.slice(0, 1).toUpperCase()}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text
                style={[
                  s.prefTitle,
                  { color: isPro && userProfile.nameColor ? userProfile.nameColor : theme.textPrimary },
                ]}
                numberOfLines={1}
              >
                {userProfile.signedIn ? userProfile.displayName : t('profile.cardTitle')}
              </Text>
              {isPro && (
                <View style={[s.proInlinePill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                  <Crown size={10} color={theme.accent} strokeWidth={2.5} />
                  <Text style={[s.proInlineTxt, { color: theme.accent }]}>
                    {userProfile.badgeTitle || 'PRO'}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[s.prefSub, { color: theme.textSecondary }]} numberOfLines={1}>
              {userProfile.signedIn
                ? `@${userProfile.handle}${userProfile.bio ? ` · ${userProfile.bio}` : ''}`
                : t('profile.cardSubEmpty')}
            </Text>
          </View>
          <ChevronRight size={17} color={theme.textMuted} />
        </Pressable>

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('settings.appearance')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <Pressable
            onPress={() => {
              hapticSelection();
              setThemeModalOpen(true);
            }}
            style={s.insetRow}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
              <View style={[s.themeIconWrap, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                <PaletteIcon size={17} color={theme.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.theme')}</Text>
                <Text style={[s.prefSub, { color: theme.textSecondary }]} numberOfLines={1}>
                  {theme.label} · {themePreference.atmosphere === 'vivid' ? 'Fiel a la lata' : themePreference.atmosphere === 'oled' ? 'OLED' : 'Oscuro'}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={s.swatchPair}>
                <View style={[s.swatchDot, { backgroundColor: theme.accent }]} />
                <View style={[s.swatchDot2, { backgroundColor: theme.secondaryAccent, borderColor: theme.surfaceTint }]} />
              </View>
              <ChevronRight size={17} color={theme.textSecondary} />
            </View>
          </Pressable>
        </View>

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('settings.goals')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.groupInner}>
            <View style={s.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text style={[s.fLbl, { color: theme.textSecondary }]}>Límite diario (mg)</Text>
                <TextInput
                  value={mgInput}
                  onChangeText={setMgInput}
                  keyboardType="number-pad"
                  style={[s.input, { backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.fLbl, { color: theme.textSecondary }]}>Presupuesto mes ({currencySymbol})</Text>
                <TextInput
                  value={budgetInput}
                  onChangeText={setBudgetInput}
                  keyboardType="decimal-pad"
                  style={[s.input, { backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
                />
              </View>
            </View>
            <Pressable onPress={saveGoals} style={[s.saveBtn, { backgroundColor: theme.accent }]}>
              <Text style={[s.saveTxt, { color: theme.textOnAccent }]}>{t('settings.saveGoals')}</Text>
            </Pressable>
          </View>
        </View>

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('settings.preferences')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <Pressable
            onPress={() => {
              hapticSelection();
              setLanguageQuery('');
              setLanguageModalOpen(true);
            }}
            style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Globe size={15} color={theme.accent} />
              <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.language')}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[s.valMuted, { color: theme.textSecondary }]}>{langMeta.nativeName}</Text>
              <ChevronRight size={16} color={theme.textSecondary} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticSelection();
              setCurrencyQuery('');
              setCurrencyModalOpen(true);
            }}
            style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}
          >
            <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.currency')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[s.valMuted, { color: theme.textSecondary }]}>
                {activeCurrency.code} ({activeCurrency.symbol})
              </Text>
              <ChevronRight size={16} color={theme.textSecondary} />
            </View>
          </Pressable>

          <View style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.strength')}</Text>
            <View style={[s.seg, { backgroundColor: theme.surface2 }]}>
              {([['mgPouch', 'mg/bolsa'], ['mgGram', 'mg/g']] as const).map(([val, lbl]) => (
                <Pressable key={val} onPress={() => { hapticSelection(); updateSettings({ unitDisplay: val }); }} style={[s.segBtn, unitDisplay === val && { backgroundColor: theme.accent }]}>
                  <Text style={[s.segTxt, { color: unitDisplay === val ? theme.textOnAccent : theme.textSecondary }, unitDisplay === val && { fontWeight: '700' }]}>{lbl}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={s.insetRow}>
            <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.mouthTime')}</Text>
            <View style={[s.seg, { backgroundColor: theme.surface2 }]}>
              {[15, 20, 30, 45].map((mins) => (
                <Pressable key={mins} onPress={() => { hapticSelection(); updateSettings({ defaultSessionMinutes: mins }); }} style={[s.segBtn, defaultSessionMinutes === mins && { backgroundColor: theme.accent }]}>
                  <Text style={[s.segTxt, { color: defaultSessionMinutes === mins ? theme.textOnAccent : theme.textSecondary }, defaultSessionMinutes === mins && { fontWeight: '700' }]}>{mins}m</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('settings.qol')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Sliders size={14} color={theme.accent} />
                <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.haptics')}</Text>
              </View>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>{t('settings.hapticsSub')}</Text>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={(v) => {
                updateSettings({ hapticsEnabled: v });
                if (v) hapticSelection();
              }}
              trackColor={{ false: theme.surface3, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.autoTimer')}</Text>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>{t('settings.autoTimerSub')}</Text>
            </View>
            <Switch
              value={autoStartTimer}
              onValueChange={(v) => {
                hapticSelection();
                updateSettings({ autoStartTimer: v });
              }}
              trackColor={{ false: theme.surface3, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.showPrices')}</Text>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>{t('settings.showPricesSub')}</Text>
            </View>
            <Switch
              value={showCostMetrics}
              onValueChange={(v) => {
                hapticSelection();
                updateSettings({ showCostMetrics: v });
              }}
              trackColor={{ false: theme.surface3, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.confirmArchive')}</Text>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>{t('settings.confirmArchiveSub')}</Text>
            </View>
            <Switch
              value={confirmDestructive}
              onValueChange={(v) => {
                hapticSelection();
                updateSettings({ confirmDestructive: v });
              }}
              trackColor={{ false: theme.surface3, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={s.insetRow}>
            <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.lowStock')}</Text>
            <View style={[s.seg, { backgroundColor: theme.surface2 }]}>
              {[0, 2, 3, 5].map((cnt) => {
                const active = lowStockThreshold === cnt;
                return (
                  <Pressable
                    key={cnt}
                    onPress={() => {
                      hapticSelection();
                      updateSettings({ lowStockThreshold: cnt });
                    }}
                    style={[s.segBtn, active && { backgroundColor: theme.accent }]}
                  >
                    <Text style={[s.segTxt, { color: active ? theme.textOnAccent : theme.textSecondary }, active && { fontWeight: '700' }]}>
                      {cnt === 0 ? 'Off' : `≤${cnt}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('settings.notifications')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={[s.insetRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Bell size={15} color={theme.accent} />
                <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.notificationsEnd')}</Text>
              </View>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>Aviso al terminar los {defaultSessionMinutes} min del temporizador</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(v) => void handleToggleNotification('notificationsEnabled', v)}
              trackColor={{ false: theme.surface3, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={s.insetRow}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.notificationsLimit')}</Text>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>
                {dailyMgLimit > 0
                  ? `Te avisa al llegar al 85% y 100% de ${dailyMgLimit} mg`
                  : 'Activa un límite diario arriba para recibir alertas'}
              </Text>
            </View>
            <Switch
              value={limitAlertsEnabled}
              onValueChange={(v) => void handleToggleNotification('limitAlertsEnabled', v)}
              trackColor={{ false: theme.surface3, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('settings.privacy')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <View style={s.insetRow}>
            <View style={{ flex: 1, paddingRight: Space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <EyeOff size={15} color={theme.secondaryAccent} />
                <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.discreet')}</Text>
                {!isPro ? proBadge : null}
              </View>
              <Text style={[s.prefSub, { color: theme.textSecondary }]}>{t('settings.discreetSub')}</Text>
            </View>
            <Switch
              value={discreetMode}
              onValueChange={() => gate('discreet_mode', () => { hapticSelection(); updateSettings({ discreetMode: !discreetMode }); })}
              trackColor={{ false: theme.surface3, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('settings.data')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          <Pressable onPress={handleExport} style={[s.actionRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <Download size={17} color={theme.textPrimary} />
            <Text style={[s.actionTxt, { color: theme.textPrimary }]}>{t('settings.exportJson')}</Text>
          </Pressable>
          <Pressable onPress={() => gate('csv_and_restore', () => void handleExportCsv())} style={[s.actionRow, s.rowDivider, { borderBottomColor: theme.hairline }]}>
            <FileSpreadsheet size={17} color={theme.textPrimary} />
            <Text style={[s.actionTxt, { color: theme.textPrimary }]}>{t('settings.exportCsv')}</Text>
            {!isPro ? proBadge : null}
          </Pressable>
          <Pressable
            onPress={() =>
              gate('csv_and_restore', () => {
                hapticSelection();
                setImportError(null);
                setImportVisible(true);
              })
            }
            style={[s.actionRow, s.rowDivider, { borderBottomColor: theme.hairline }]}
          >
            <Upload size={17} color={theme.accent} />
            <Text style={[s.actionTxt, { color: theme.textPrimary }]}>{t('settings.importJson')}</Text>
            {!isPro ? proBadge : null}
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelection();
              updateSettings({ hasCompletedOnboarding: false });
            }}
            style={[s.actionRow, s.rowDivider, { borderBottomColor: theme.hairline }]}
          >
            <RotateCcw size={17} color={theme.textSecondary} />
            <Text style={[s.actionTxt, { color: theme.textPrimary }]}>{t('settings.replayOnboarding')}</Text>
          </Pressable>
          <Pressable onPress={handleReset} style={s.actionRow}>
            <Trash2 size={17} color={Palette.crimson} />
            <Text style={[s.actionTxt, { color: Palette.crimson }]}>{t('settings.resetData')}</Text>
          </Pressable>
        </View>

        {__DEV__ && (
          <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline, marginTop: Space.md }]}>
            <View style={s.insetRow}>
              <View style={{ flex: 1, paddingRight: Space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <FlaskConical size={15} color={theme.secondaryAccent} />
                  <Text style={[s.prefTitle, { color: theme.textPrimary }]}>{t('settings.proPreview')}</Text>
                </View>
                <Text style={[s.prefSub, { color: theme.textSecondary }]}>{t('settings.proPreviewSub')}</Text>
              </View>
              <Switch
                value={isPro}
                onValueChange={(v) => {
                  hapticNotify(Haptics.NotificationFeedbackType.Success);
                  setProStatus(v, v ? 'annual' : null);
                }}
                trackColor={{ false: theme.surface3, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        )}

        <Text style={[s.groupLbl, { color: theme.textSecondary }]}>{t('legal.section')}</Text>
        <View style={[s.group, { backgroundColor: theme.surfaceTint, borderWidth: 1, borderColor: theme.hairline }]}>
          {([
            { tab: 'privacy' as const, icon: Shield, label: t('legal.privacy') },
            { tab: 'terms' as const, icon: ScrollText, label: t('legal.terms') },
            { tab: 'health' as const, icon: HeartPulse, label: t('legal.health') },
          ]).map((row, idx) => {
            const Icon = row.icon;
            return (
              <Pressable
                key={row.tab}
                onPress={() => { hapticSelection(); setLegalTab(row.tab); }}
                style={[s.actionRow, idx < 2 && [s.rowDivider, { borderBottomColor: theme.hairline }]]}
              >
                <Icon size={17} color={theme.textSecondary} />
                <Text style={[s.actionTxt, { color: theme.textPrimary, flex: 1 }]}>{row.label}</Text>
                <ChevronRight size={16} color={theme.textMuted} />
              </Pressable>
            );
          })}
        </View>
        <Text style={[s.versionTxt, { color: theme.textMuted }]}>{t('settings.version')}</Text>
      </ScrollView>

      <ThemeStudioModal
        visible={themeModalOpen}
        preference={themePreference}
        activeProduct={selectedTin?.product}
        catalog={catalog}
        favoriteBrands={favoriteBrands}
        onChange={(next) => updateSettings({ themePreference: next })}
        isPro={isPro}
        onRequirePro={(f) => { setThemeModalOpen(false); setPaywallFeature(f); }}
        onClose={() => setThemeModalOpen(false)}
      />
      <PaywallModal
        visible={!!paywallFeature}
        featureContext={paywallFeature === 'general' ? null : paywallFeature}
        onClose={() => setPaywallFeature(null)}
      />
      <LegalModal
        visible={!!legalTab}
        initialTab={legalTab ?? 'privacy'}
        onClose={() => setLegalTab(null)}
      />
      <ProfileModal
        visible={profileModalOpen}
        isPro={isPro}
        onRequirePro={(f) => {
          setProfileModalOpen(false);
          setPaywallFeature(f);
        }}
        onClose={() => setProfileModalOpen(false)}
      />

      {/* Language Picker Sheet */}
      <Modal visible={languageModalOpen} transparent animationType="slide" onRequestClose={() => setLanguageModalOpen(false)}>
        <View style={s.sheetBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setLanguageModalOpen(false)} />
          <View style={[s.bottomSheet, { height: '74%', backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong, paddingBottom: Math.max(insets.bottom, Space.lg) }]}>
            <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />
            <View style={[s.sheetHead, { marginBottom: Space.md }]}>
              <Text style={[s.sheetTitle, { color: theme.textPrimary }]}>{t('settings.language')}</Text>
              <Pressable onPress={() => setLanguageModalOpen(false)} style={[s.closeBtn, { backgroundColor: theme.surface2 }]}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <View style={[s.searchBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
              <Search size={15} color={theme.textMuted} />
              <TextInput
                value={languageQuery}
                onChangeText={setLanguageQuery}
                placeholder="Buscar idioma (Español, Svenska, Deutsch...)"
                placeholderTextColor={theme.textMuted}
                style={[s.searchInput, { color: theme.textPrimary }]}
                autoCorrect={false}
              />
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
              {filteredLanguages.map((lang) => {
                const active = lang.code === langMeta.code;
                return (
                  <Pressable
                    key={lang.code}
                    onPress={() => {
                      hapticSelection();
                      updateSettings({ language: lang.code });
                      setLanguageModalOpen(false);
                    }}
                    style={[
                      s.pickerRow,
                      { backgroundColor: theme.surface2, borderColor: theme.hairline },
                      active && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
                    ]}
                  >
                    <View>
                      <Text style={[s.pickerTitle, { color: theme.textPrimary }]}>{lang.nativeName}</Text>
                      <Text style={[s.pickerSub, { color: theme.textSecondary }]}>{lang.region}</Text>
                    </View>
                    {active && <Check size={18} color={theme.accent} strokeWidth={2.6} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Currency Picker Sheet */}
      <Modal visible={currencyModalOpen} transparent animationType="slide" onRequestClose={() => setCurrencyModalOpen(false)}>
        <View style={s.sheetBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCurrencyModalOpen(false)} />
          <View style={[s.bottomSheet, { height: '78%', backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong, paddingBottom: Math.max(insets.bottom, Space.lg) }]}>
            <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />
            <View style={[s.sheetHead, { marginBottom: Space.md }]}>
              <Text style={[s.sheetTitle, { color: theme.textPrimary }]}>{t('settings.currency')} ({CURRENCIES.length})</Text>
              <Pressable onPress={() => setCurrencyModalOpen(false)} style={[s.closeBtn, { backgroundColor: theme.surface2 }]}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <View style={[s.searchBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
              <Search size={15} color={theme.textMuted} />
              <TextInput
                value={currencyQuery}
                onChangeText={setCurrencyQuery}
                placeholder="Buscar divisa (EUR, SEK, USD, JPY...)"
                placeholderTextColor={theme.textMuted}
                style={[s.searchInput, { color: theme.textPrimary }]}
                autoCorrect={false}
              />
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
              {filteredCurrencies.map((c) => {
                const active = c.code === activeCurrency.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => {
                      hapticSelection();
                      updateSettings({ currencyCode: c.code, currencySymbol: c.symbol });
                      setCurrencyModalOpen(false);
                    }}
                    style={[
                      s.pickerRow,
                      { backgroundColor: theme.surface2, borderColor: theme.hairline },
                      active && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={[s.curBadge, { backgroundColor: theme.surfaceTint }]}>
                        <Text style={[s.curSym, { color: active ? theme.accent : theme.textPrimary }]}>{c.symbol}</Text>
                      </View>
                      <View>
                        <Text style={[s.pickerTitle, { color: theme.textPrimary }]}>{c.code}</Text>
                        <Text style={[s.pickerSub, { color: theme.textSecondary }]}>{c.name}</Text>
                      </View>
                    </View>
                    {active && <Check size={18} color={theme.accent} strokeWidth={2.6} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={importVisible} transparent animationType="fade" onRequestClose={() => setImportVisible(false)}>
        <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[s.sheet, { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]}>
            <View style={s.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={[s.sheetEyebrow, { color: theme.accent }]}>Copia de seguridad</Text>
                <Text style={[s.sheetTitle, { color: theme.textPrimary }]}>Importar historial JSON</Text>
              </View>
              <Pressable onPress={() => setImportVisible(false)} style={[s.closeBtn, { backgroundColor: theme.surface2 }]}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
            <Text style={[s.sheetSub, { color: theme.textSecondary }]}>Pega el contenido JSON exportado anteriormente desde Pouchable para restaurar tus latas y registros.</Text>
            <TextInput
              value={importText}
              onChangeText={(txt) => {
                setImportText(txt);
                if (importError) setImportError(null);
              }}
              placeholder='{"exportedAt": "...", "logs": [...]}'
              placeholderTextColor={theme.textMuted}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={[s.importArea, { backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
            />
            {importError && <Text style={s.importErr}>{importError}</Text>}
            <Pressable
              onPress={handleImportSubmit}
              disabled={!importText.trim()}
              style={[s.saveBtn, { backgroundColor: theme.accent, marginTop: Space.md, opacity: importText.trim() ? 1 : 0.45 }]}
            >
              <Text style={[s.saveTxt, { color: theme.textOnAccent }]}>Restaurar copia</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  proCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Space.md + 2, borderRadius: Radii.card, borderWidth: 1, marginTop: Space.lg },
  proIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  proCta: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radii.pill },
  proCtaTxt: { fontSize: 12, fontWeight: '800' },
  proBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radii.pill, borderWidth: 1, marginLeft: 'auto' },
  proBadgeTxt: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6 },
  proInlinePill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: Radii.pill, borderWidth: 1 },
  proInlineTxt: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.5 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Space.md + 2, borderRadius: Radii.card, borderWidth: 1, marginBottom: Space.md },
  profileAvatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  profileAvatarImg: { width: 42, height: 42 },
  profileInitial: { fontSize: 17, fontWeight: '800', color: '#07100D' },
  versionTxt: { textAlign: 'center', fontSize: 11.5, marginTop: Space.lg, marginBottom: Space.sm },
  safe: { flex: 1, backgroundColor: Palette.canvas },
  scroll: { padding: Space.lg, paddingBottom: 140 },
  title: { fontSize: 28, fontWeight: '700', color: Palette.textPrimary, letterSpacing: -0.6 },
  sub: { fontSize: 13, color: Palette.textSecondary, marginTop: 4, marginBottom: Space.lg },
  groupLbl: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary, marginBottom: 8, marginLeft: 4 },
  group: { backgroundColor: Palette.surface1, borderRadius: 18, marginBottom: Space.lg, overflow: 'hidden' },
  groupInner: { padding: Space.md },
  rowInputs: { flexDirection: 'row', gap: Space.sm, marginBottom: Space.md },
  fLbl: { fontSize: 11, fontWeight: '500', color: Palette.textSecondary, marginBottom: 6 },
  input: { backgroundColor: Palette.surface2, borderRadius: Radii.inner, paddingHorizontal: 12, paddingVertical: 10, color: Palette.textPrimary, fontSize: 14, fontWeight: '600', borderWidth: 1, borderColor: Palette.hairline },
  saveBtn: { backgroundColor: Palette.mint, borderRadius: Radii.inner, paddingVertical: 12, alignItems: 'center' },
  saveTxt: { fontSize: 14, fontWeight: '700', color: Palette.textOnAccent },
  insetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Space.md, paddingVertical: 13 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: Palette.hairline },
  prefTitle: { fontSize: 14, fontWeight: '600', color: Palette.textPrimary },
  prefSub: { fontSize: 12, color: Palette.textSecondary, marginTop: 2 },
  seg: { flexDirection: 'row', backgroundColor: Palette.surface2, borderRadius: 10, padding: 3 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  segTxt: { fontSize: 12, fontWeight: '600', color: Palette.textSecondary },
  segActiveTxt: { color: Palette.textOnAccent, fontWeight: '700' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Space.md, paddingVertical: 14 },
  actionTxt: { fontSize: 14, fontWeight: '600', color: Palette.textPrimary },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.76)', justifyContent: 'center', padding: Space.lg },
  sheet: { backgroundColor: Palette.surface2, borderRadius: Radii.card, padding: Space.lg, borderWidth: 1, borderColor: Palette.hairlineStrong },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  sheetEyebrow: { fontSize: 12, fontWeight: '600' },
  sheetTitle: { fontSize: 19, fontWeight: '700', color: Palette.textPrimary, marginTop: 2 },
  sheetSub: { fontSize: 13, color: Palette.textSecondary, marginTop: 6, lineHeight: 18 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: Palette.surface1, alignItems: 'center', justifyContent: 'center' },
  importArea: {
    marginTop: Space.md,
    backgroundColor: Palette.surface1,
    borderRadius: Radii.inner,
    padding: 12,
    height: 140,
    color: Palette.textPrimary,
    fontSize: 12,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  importErr: { fontSize: 12, color: Palette.crimson, marginTop: 8, fontWeight: '600' },
  themeIconWrap: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  swatchPair: { flexDirection: 'row', alignItems: 'center' },
  swatchDot: { width: 16, height: 16, borderRadius: 8 },
  swatchDot2: { width: 13, height: 13, borderRadius: 7, marginLeft: -5, borderWidth: 1.5, borderColor: Palette.surface1 },
  valMuted: { fontSize: 13, fontWeight: '600', color: Palette.textSecondary },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(5, 6, 9, 0.78)', justifyContent: 'flex-end' },
  bottomSheet: {
    backgroundColor: Palette.surface1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: Palette.hairlineStrong,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.hairlineStrong,
    alignSelf: 'center',
    marginBottom: Space.md,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.surface2,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  pickerTitle: { fontSize: 15, fontWeight: '700', color: Palette.textPrimary },
  pickerSub: { fontSize: 12, color: Palette.textSecondary, marginTop: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: Palette.surface2,
    borderRadius: Radii.inner,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: Palette.hairline,
    marginBottom: Space.md,
  },
  searchInput: { flex: 1, fontSize: 14, color: Palette.textPrimary },
  curBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Palette.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  curSym: { fontSize: 14, fontWeight: '800', color: Palette.textPrimary },
});
