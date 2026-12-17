import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Check, Crown, Palette as PaletteIcon, ShieldCheck, Sparkles, TrendingDown, Users, X } from 'lucide-react-native';
import {
  FEATURE_CONTEXT_COPY,
  PRO_PLANS,
  ProFeatureKey,
  ProPlanId,
} from '../config/entitlements';
import { useAppTheme } from '../hooks/useAppTheme';
import { useT } from '../i18n/translations';
import { usePouchStore } from '../store/usePouchStore';
import { Radii, Space } from '../theme/tokens';
import { hapticNotify, hapticSelection } from '../utils/haptics';
import { purchaseProPlan, restoreProPurchases } from '../utils/purchases';
import { LegalModal, LegalTab } from './LegalModal';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';

interface Props {
  visible: boolean;
  featureContext?: ProFeatureKey | null;
  onClose: () => void;
}

const BENEFITS_ES = [
  { icon: Crown, title: 'Latas y marcas ilimitadas', sub: 'Abre todas las latas y marcas del catálogo sin topes.' },
  { icon: PaletteIcon, title: 'Paletas por lata y sabor', sub: 'Paletas completas de 3 colores inspiradas en tu lata y sabor, modo OLED puro y más.' },
  { icon: TrendingDown, title: 'Plan de reducción guiado', sub: 'Baja tu dosis semanalmente de forma progresiva y automática.' },
  { icon: Sparkles, title: 'Disparadores y horas pico', sub: 'Detecta qué situaciones y franjas disparan tu consumo.' },
  { icon: Users, title: 'Círculos sin límites', sub: 'Crea múltiples grupos de apoyo con hasta 12 amigos por círculo.' },
  { icon: ShieldCheck, title: 'Modo discreto + CSV y Backup', sub: 'Oculta marcas, exporta en CSV y restaura copias JSON.' },
];

const BENEFITS_EN = [
  { icon: Crown, title: 'Unlimited tins & brands', sub: 'Open as many tins and download every brand in the catalog.' },
  { icon: PaletteIcon, title: '3-color can-inspired themes', sub: 'Full 3-color palettes inspired by your tin & flavor, pure OLED mode and more.' },
  { icon: TrendingDown, title: 'Guided tapering plans', sub: 'Automatically step down your daily nicotine target week by week.' },
  { icon: Sparkles, title: 'Trigger & peak hour analytics', sub: 'See which habits and hours drive your pouch consumption.' },
  { icon: Users, title: 'Unlimited accountability circles', sub: 'Create multiple support groups with up to 12 friends per circle.' },
  { icon: ShieldCheck, title: 'Discreet mode + CSV & JSON restore', sub: 'Hide brand names, export CSV sheets and restore backups.' },
];

export const PaywallModal: React.FC<Props> = ({ visible, featureContext, onClose }) => {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { t, language } = useT();
  const currencySymbol = usePouchStore((st) => st.currencySymbol);
  const setProStatus = usePouchStore((st) => st.setProStatus);

  const [selectedPlan, setSelectedPlan] = useState<ProPlanId>('annual');
  const [busy, setBusy] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  const handleClose = () => {
    setLegalTab(null);
    onClose();
  };
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(
    visible && !legalTab,
    handleClose
  );

  const isEs = language === 'es';
  const benefits = isEs ? BENEFITS_ES : BENEFITS_EN;
  const activeSpec = PRO_PLANS.find((p) => p.id === selectedPlan) ?? PRO_PLANS[0];
  const contextCopy = featureContext
    ? isEs
      ? FEATURE_CONTEXT_COPY[featureContext].es
      : FEATURE_CONTEXT_COPY[featureContext].en
    : t('paywall.subtitle');

  const handleSubscribe = async () => {
    if (busy) return;
    setBusy(true);
    hapticSelection();
    const res = await purchaseProPlan(selectedPlan);
    setBusy(false);
    if (!res.ok || !res.isPro) {
      hapticNotify(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        isEs ? 'No se pudo completar' : 'Could not complete purchase',
        res.error ?? (isEs ? 'Inténtalo de nuevo en unos segundos.' : 'Please try again in a moment.')
      );
      return;
    }
    setProStatus(true, selectedPlan);
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    Alert.alert(
      isEs ? 'Pouchable Pro activo' : 'Pouchable Pro active',
      res.simulated
        ? isEs
          ? 'Has desbloqueado Pouchable Pro en modo vista previa (Expo Go). Puedes cambiar entre Gratis y Pro desde Ajustes.'
          : 'Pouchable Pro unlocked in Expo Go preview mode. You can toggle Free vs Pro in Settings anytime.'
        : isEs
          ? 'Gracias por apoyar a Pouchable. Todas las funciones Pro están activas.'
          : 'Thanks for supporting Pouchable. All Pro features are now unlocked.'
    );
    handleClose();
  };

  const handleRestore = async () => {
    if (busy) return;
    setBusy(true);
    hapticSelection();
    const res = await restoreProPurchases();
    setBusy(false);
    if (res.isPro) {
      setProStatus(true, 'annual');
      hapticNotify(Haptics.NotificationFeedbackType.Success);
      handleClose();
      return;
    }
    Alert.alert(isEs ? 'Restaurar compras' : 'Restore purchases', res.message);
  };

  return (
    <>
      <Modal visible={visible && !legalTab} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <Animated.View
          style={[
            s.sheet,
            {
              backgroundColor: theme.surfaceTint,
              borderColor: theme.hairlineStrong,
              paddingBottom: Math.max(insets.bottom, Space.lg),
            },
            sheetAnimatedStyle,
          ]}
        >
          <Svg style={s.ambientSvg} width="100%" height={220} pointerEvents="none">
            <Defs>
              <RadialGradient id="paywallGlow1" cx="30%" cy="0%" r="75%">
                <Stop offset="0%" stopColor={theme.accent} stopOpacity={theme.isLight ? '0.18' : '0.28'} />
                <Stop offset="100%" stopColor={theme.accent} stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="paywallGlow2" cx="85%" cy="15%" r="65%">
                <Stop offset="0%" stopColor={theme.secondaryAccent} stopOpacity={theme.isLight ? '0.15' : '0.18'} />
                <Stop offset="100%" stopColor={theme.secondaryAccent} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="220" fill="url(#paywallGlow1)" />
            <Rect x="0" y="0" width="100%" height="220" fill="url(#paywallGlow2)" />
          </Svg>

          <View {...dragHandlers}>
            <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />

            <View style={s.topRow}>
              <View style={[s.crownBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                <Crown size={18} color={theme.accent} strokeWidth={2.3} />
                <Text style={[s.crownTxt, { color: theme.accent }]}>POUCHABLE PRO</Text>
              </View>
              <Pressable
                onPress={handleClose}
                style={[s.closeBtn, { backgroundColor: theme.surface2 }]}
                hitSlop={8}
              >
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }} onScrollEndDrag={handleScrollEndDrag}>
            <Text style={[s.title, { color: theme.textPrimary }]}>{t('paywall.title')}</Text>
            <Text style={[s.subtitle, { color: theme.textSecondary }]}>{contextCopy}</Text>

            <View style={s.benefitsList}>
              {benefits.map((b) => {
                const IconComp = b.icon;
                return (
                  <View key={b.title} style={[s.benefitRow, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                    <View style={[s.benefitIcon, { backgroundColor: theme.accentSoft }]}>
                      <IconComp size={16} color={theme.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.benefitTitle, { color: theme.textPrimary }]}>{b.title}</Text>
                      <Text style={[s.benefitSub, { color: theme.textSecondary }]}>{b.sub}</Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={s.plansCol}>
              {PRO_PLANS.map((plan) => {
                const active = selectedPlan === plan.id;
                const badge = isEs ? plan.badgeEs : plan.badgeEn;
                const period = isEs ? plan.periodLabelEs : plan.periodLabelEn;
                return (
                  <Pressable
                    key={plan.id}
                    onPress={() => {
                      hapticSelection();
                      setSelectedPlan(plan.id);
                    }}
                    style={[
                      s.planCard,
                      { backgroundColor: theme.surface2, borderColor: theme.hairline },
                      active && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={[s.planTitle, { color: theme.textPrimary }]}>{t(plan.titleKey)}</Text>
                        {badge && (
                          <View style={[s.planBadge, { backgroundColor: theme.accent }]}>
                            <Text style={[s.planBadgeTxt, { color: theme.textOnAccent }]}>{badge}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[s.planSub, { color: theme.textSecondary }]}>{period}</Text>
                    </View>

                    <View style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 10 }}>
                      <Text style={[s.planPrice, { color: theme.textPrimary }]}>
                        {plan.priceUsdEquiv} {currencySymbol}
                      </Text>
                      <View
                        style={[
                          s.radio,
                          { borderColor: active ? theme.accent : theme.hairlineStrong },
                          active && { backgroundColor: theme.accent },
                        ]}
                      >
                        {active && <Check size={12} color={theme.textOnAccent} strokeWidth={3} />}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={{ paddingTop: 8 }}>
            <Pressable
              onPress={() => void handleSubscribe()}
              disabled={busy}
              style={[s.ctaBtn, { backgroundColor: theme.accent, opacity: busy ? 0.7 : 1 }]}
            >
              {busy ? (
                <ActivityIndicator color={theme.textOnAccent} />
              ) : (
                <Text style={[s.ctaTxt, { color: theme.textOnAccent }]}>
                  {activeSpec.hasTrial ? t('paywall.ctaTrial') : t('paywall.ctaUnlock')}
                </Text>
              )}
            </Pressable>

            <View style={s.footerActions}>
              <Pressable onPress={() => void handleRestore()} hitSlop={8}>
                <Text style={[s.footerLink, { color: theme.textSecondary }]}>{t('paywall.restore')}</Text>
              </Pressable>
              <Text style={{ color: theme.textMuted }}>·</Text>
              <Pressable onPress={handleClose} hitSlop={8}>
                <Text style={[s.footerLink, { color: theme.textSecondary }]}>{t('paywall.freeContinue')}</Text>
              </Pressable>
            </View>

            <View style={s.legalLinksRow}>
              <Pressable onPress={() => { hapticSelection(); setLegalTab('terms'); }} hitSlop={8}>
                <Text style={[s.legalLink, { color: theme.textMuted }]}>{t('legal.terms')}</Text>
              </Pressable>
              <Text style={[s.legalLink, { color: theme.textMuted }]}>·</Text>
              <Pressable onPress={() => { hapticSelection(); setLegalTab('privacy'); }} hitSlop={8}>
                <Text style={[s.legalLink, { color: theme.textMuted }]}>{t('legal.privacy')}</Text>
              </Pressable>
            </View>

            <Text style={[s.legalFine, { color: theme.textMuted }]}>
              {isEs
                ? 'Cancela en cualquier momento desde App Store o Google Play. Las suscripciones se renuevan automáticamente salvo cancelación 24h antes.'
                : 'Cancel anytime via App Store or Google Play. Subscriptions auto-renew unless canceled at least 24h before renewal.'}
            </Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
    <LegalModal
      visible={visible && !!legalTab}
      initialTab={legalTab ?? 'terms'}
      onClose={() => setLegalTab(null)}
    />
    </>
  );
};

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5, 6, 9, 0.8)', justifyContent: 'flex-end' },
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
  grabber: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Space.md },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Space.sm },
  crownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  crownTxt: { fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: Space.md },
  benefitsList: { gap: 8, marginBottom: Space.md },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  benefitIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  benefitTitle: { fontSize: 14, fontWeight: '700' },
  benefitSub: { fontSize: 12, marginTop: 1, lineHeight: 16 },
  plansCol: { gap: 9 },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  planTitle: { fontSize: 15, fontWeight: '700' },
  planBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  planBadgeTxt: { fontSize: 10, fontWeight: '800' },
  planSub: { fontSize: 12, marginTop: 2 },
  planPrice: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ctaBtn: { height: 54, borderRadius: Radii.button, alignItems: 'center', justifyContent: 'center' },
  ctaTxt: { fontSize: 16, fontWeight: '800' },
  footerActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 12 },
  footerLink: { fontSize: 12, fontWeight: '600' },
  legalLinksRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8 },
  legalLink: { fontSize: 11, fontWeight: '600', textDecorationLine: 'underline' },
  legalFine: { fontSize: 10, textAlign: 'center', lineHeight: 14, marginTop: 6 },
});
