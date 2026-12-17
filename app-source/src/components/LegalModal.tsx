import React, { useEffect, useState } from 'react';
import {
  Animated,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeartPulse, ExternalLink, Shield, ScrollText, X } from 'lucide-react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { useT } from '../i18n/translations';
import { Radii, Space } from '../theme/tokens';
import { hapticSelection } from '../utils/haptics';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { LEGAL_URLS } from '../config/legal';

export type LegalTab = 'privacy' | 'terms' | 'health';

interface Props {
  visible: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

const LEGAL_COPY = {
  es: {
    privacy: {
      title: 'Política de privacidad (Local-first)',
      sections: [
        {
          h: '1. Almacenamiento 100% local en tu dispositivo',
          b: 'Todos tus registros de consumo, latas, límites, presupuestos, disparadores y planes de reducción se almacenan únicamente de forma local en tu teléfono mediante almacenamiento persistente del dispositivo. Pouchable no vende ni comparte tu historial con anunciantes ni terceros.',
        },
        {
          h: '2. Imágenes bajo demanda',
          b: 'Cuando eliges una marca o lata del catálogo, Pouchable puede descargar su imagen oficial para guardarla en caché local y mejorar el rendimiento sin conexión. Nunca recopilamos datos personales en estas solicitudes.',
        },
        {
          h: '3. Notificaciones locales',
          b: 'Las alertas de fin de sesión en boca y de límite diario se programan localmente en tu sistema operativo (iOS / Android). Puedes desactivarlas en cualquier momento desde Ajustes.',
        },
        {
          h: '4. Control total y borrado',
          b: 'Desde Ajustes → Datos puedes exportar todo tu historial en JSON o CSV, restaurarlo o borrar por completo toda la información almacenada con un solo toque.',
        },
      ],
    },
    terms: {
      title: 'Términos y condiciones de uso',
      sections: [
        {
          h: '1. Requisito de edad (+18)',
          b: 'Pouchable está dirigida exclusivamente a personas adultas mayores de edad legal para adquirir productos de nicotina según la legislación de su país (18+ o 21+ según jurisdicción).',
        },
        {
          h: '2. Suscripciones y Pouchable Pro',
          b: 'Las suscripciones mensuales o anuales se gestionan a través de tu cuenta de Apple App Store o Google Play Store. Se renuevan automáticamente salvo que las canceles al menos 24 horas antes del final del periodo vigente.',
        },
        {
          h: '3. Propiedad del contenido y uso aceptable',
          b: 'Pouchable es una herramienta personal de registro. Los nombres comerciales e imágenes de latas pertenecen a sus respectivos fabricantes y se muestran únicamente con fines descriptivos de seguimiento personal.',
        },
      ],
    },
    health: {
      title: 'Aviso de salud y descargo médico',
      sections: [
        {
          h: '1. Herramienta informativa, no consejo médico',
          b: 'Pouchable es un diario personal de seguimiento de nicotina y gastos. Los cálculos de miligramos, equivalencias orientativas y planes de reducción gradual son meramente estimativos y no sustituyen el consejo, diagnóstico ni tratamiento de un profesional sanitario.',
        },
        {
          h: '2. Riesgo de adicción',
          b: 'La nicotina es una sustancia altamente adictiva. Si estás embarazada, en periodo de lactancia, padeces problemas cardiovasculares o deseas dejar la nicotina por completo, consulta con un médico o especialista en cesación.',
        },
        {
          h: '3. Estimaciones de ahorro',
          b: 'La comparativa orientativa frente a tabaco convencional es una aproximación basada en el precio de cajetilla introducido por el usuario y no implica recomendación sanitaria ni afirmación terapéutica.',
        },
      ],
    },
  },
  en: {
    privacy: {
      title: 'Privacy Policy (Local-first)',
      sections: [
        {
          h: '1. 100% Local On-Device Storage',
          b: 'All your pouch logs, tins, daily goals, budgets, triggers and tapering plans are stored strictly locally on your device. Pouchable never sells or shares your personal tracking history with third-party advertisers.',
        },
        {
          h: '2. On-Demand Tin Images',
          b: 'When you select a brand or tin from the catalog, Pouchable may fetch and cache its product artwork locally for offline speed. No personal identifiers are transmitted.',
        },
        {
          h: '3. Local Notifications',
          b: 'Mouth-session timer alerts and daily limit reminders are scheduled locally on your OS. You can disable them at any time in Settings.',
        },
        {
          h: '4. Full Data Control',
          b: 'Use Settings → Data to export your entire history as JSON or CSV, restore a backup, or wipe all local data anytime.',
        },
      ],
    },
    terms: {
      title: 'Terms of Use',
      sections: [
        {
          h: '1. Adult Audience Only (18+ / 21+)',
          b: 'Pouchable is intended solely for adults of legal age to use nicotine products in their jurisdiction.',
        },
        {
          h: '2. Subscriptions & Pouchable Pro',
          b: 'Monthly and annual subscriptions are billed via Apple App Store or Google Play and auto-renew unless canceled at least 24 hours before the end of the current period.',
        },
        {
          h: '3. Informational Use',
          b: 'Brand names and product artwork remain the property of their respective trademark owners and are shown solely for personal product identification.',
        },
      ],
    },
    health: {
      title: 'Health & Medical Disclaimer',
      sections: [
        {
          h: '1. Not Medical Advice',
          b: 'Pouchable is a self-tracking utility for nicotine intake and spending. Tapering calculations and daily targets are informational estimates only and do not constitute medical advice, diagnosis or treatment.',
        },
        {
          h: '2. Nicotine Warning',
          b: 'Nicotine is an addictive chemical. Consult a qualified healthcare professional before making health decisions or if you experience adverse symptoms.',
        },
      ],
    },
  },
} as const;

export const LegalModal: React.FC<Props> = ({ visible, initialTab = 'privacy', onClose }) => {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { t, language } = useT();
  const [tab, setTab] = useState<LegalTab>(initialTab);
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(visible, onClose);

  useEffect(() => {
    if (visible) setTab(initialTab);
  }, [visible, initialTab]);

  const docSet = language === 'es' ? LEGAL_COPY.es : LEGAL_COPY.en;
  const activeDoc = docSet[tab];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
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
          <View {...dragHandlers}>
            <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />

            <View style={s.head}>
              <View style={{ flex: 1 }}>
                <Text style={[s.eyebrow, { color: theme.accent }]}>POUCHABLE · v1.0.0</Text>
                <Text style={[s.title, { color: theme.textPrimary }]}>{t('legal.section')}</Text>
              </View>
              <Pressable onPress={onClose} style={[s.closeBtn, { backgroundColor: theme.surface2 }]} hitSlop={8}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={[s.tabsRow, { backgroundColor: theme.surface2 }]}>
            {([
              ['privacy', Shield, language === 'es' ? 'Privacidad' : 'Privacy'],
              ['terms', ScrollText, language === 'es' ? 'Términos' : 'Terms'],
              ['health', HeartPulse, language === 'es' ? 'Salud' : 'Health'],
            ] as const).map(([key, IconComp, label]) => {
              const active = tab === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    hapticSelection();
                    setTab(key);
                  }}
                  style={[s.tabBtn, active && { backgroundColor: theme.accent }]}
                >
                  <IconComp size={13} color={active ? theme.textOnAccent : theme.textSecondary} />
                  <Text style={[s.tabTxt, { color: active ? theme.textOnAccent : theme.textSecondary }, active && { fontWeight: '700' }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }} onScrollEndDrag={handleScrollEndDrag}>
            <Text style={[s.docTitle, { color: theme.textPrimary }]}>{activeDoc.title}</Text>
            <View style={{ gap: 14, marginTop: Space.md }}>
              {activeDoc.sections.map((sec) => (
                <View key={sec.h} style={[s.secBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                  <Text style={[s.secHead, { color: theme.textPrimary }]}>{sec.h}</Text>
                  <Text style={[s.secBody, { color: theme.textSecondary }]}>{sec.b}</Text>
                </View>
              ))}
            </View>
            <Pressable
              onPress={() => {
                hapticSelection();
                void Linking.openURL(LEGAL_URLS[tab]).catch(() => undefined);
              }}
              style={[s.webBtn, { borderColor: theme.hairlineStrong }]}
              hitSlop={8}
            >
              <ExternalLink size={14} color={theme.accent} />
              <Text style={[s.webBtnTxt, { color: theme.accent }]}>
                {language === 'es' ? 'Abrir versión web' : 'Open web version'}
              </Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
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
    height: '86%',
  },
  grabber: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Space.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Space.md },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.1 },
  title: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, marginTop: 2 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tabsRow: { flexDirection: 'row', borderRadius: 14, padding: 4, marginBottom: Space.md },
  tabBtn: { flex: 1, height: 36, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  tabTxt: { fontSize: 12, fontWeight: '600' },
  docTitle: { fontSize: 17, fontWeight: '700' },
  secBox: { padding: 14, borderRadius: 16, borderWidth: 1 },
  secHead: { fontSize: 14, fontWeight: '700', marginBottom: 5 },
  secBody: { fontSize: 13, lineHeight: 19 },
  webBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: Space.lg,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  webBtnTxt: { fontSize: 13, fontWeight: '700' },
});
