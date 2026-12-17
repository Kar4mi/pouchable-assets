import React, { useMemo, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Crown,
  Flag,
  HeartHandshake,
  Lock,
  Plus,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import { FREE_LIMITS, ProFeatureKey } from '../config/entitlements';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { useT } from '../i18n/translations';
import { CircleMember, usePouchStore } from '../store/usePouchStore';
import { Palette, Radii, Space } from '../theme/tokens';
import {
  decodeMemberShareCode,
  encodeMemberShareCode,
  formatCleanDuration,
  MemberProgressPayload,
} from '../utils/circleSync';
import { hapticNotify, hapticSelection } from '../utils/haptics';
import { getSocialBackend } from '../services/socialBackend';

interface Props {
  visible: boolean;
  onRequirePro: (feature: ProFeatureKey) => void;
  onClose: () => void;
}

const SAMPLE_FRIENDS: { name: string; handle: string; bio: string; color: string; hoursAgo: number; cravings: number; chess: number }[] = [
  { name: 'Lucía', handle: 'lucia_free', bio: 'Meta: 0 entre semana', color: '#00B8FF', hoursAgo: 29, cravings: 4, chess: 6 },
  { name: 'Mateo', handle: 'mateo_26', bio: 'Bajando a 15mg/día', color: '#A855F7', hoursAgo: 9, cravings: 2, chess: 3 },
  { name: 'Hugo', handle: 'hugo_run', bio: 'Solo 2 al día máximo', color: '#F59E0B', hoursAgo: 3, cravings: 1, chess: 2 },
];

export const CirclesModal: React.FC<Props> = ({ visible, onRequirePro, onClose }) => {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { t } = useT();
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(visible, onClose);

  const isPro = usePouchStore((st) => st.isPro);
  const userProfile = usePouchStore((st) => st.userProfile);
  const logs = usePouchStore((st) => st.logs);
  const dailyMgLimit = usePouchStore((st) => st.dailyMgLimit);
  const getTodayMg = usePouchStore((st) => st.getTodayMg);
  const getTodayLogs = usePouchStore((st) => st.getTodayLogs);
  const getTodayCravingsResisted = usePouchStore((st) => st.getTodayCravingsResisted);
  const pouchessStats = usePouchStore((st) => st.pouchessStats);
  const circles = usePouchStore((st) => st.circles);
  const createCircle = usePouchStore((st) => st.createCircle);
  const leaveOrDeleteCircle = usePouchStore((st) => st.leaveOrDeleteCircle);
  const upsertCircleMember = usePouchStore((st) => st.upsertCircleMember);
  const removeCircleMember = usePouchStore((st) => st.removeCircleMember);
  const blockAndReportMember = usePouchStore((st) => st.blockAndReportMember);
  const nudgeCircleMember = usePouchStore((st) => st.nudgeCircleMember);

  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(circles[0]?.id ?? null);
  const [creating, setCreating] = useState(circles.length === 0);
  const [circleNameInput, setCircleNameInput] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCircle = useMemo(
    () => circles.find((c) => c.id === selectedCircleId) ?? circles[0] ?? null,
    [circles, selectedCircleId]
  );

  const maxFriendsAllowed = isPro ? 12 : FREE_LIMITS.maxMembersPerGroup;
  const atCircleCap = !isPro && circles.length >= FREE_LIMITS.maxGroups;

  const mySnapshot: MemberProgressPayload = useMemo(() => {
    const todayMg = getTodayMg();
    const todayLogs = getTodayLogs();
    const latest = logs[0]?.consumedAt ?? null;
    const status: MemberProgressPayload['todayStatus'] =
      todayLogs.length === 0
        ? 'clean'
        : dailyMgLimit <= 0
          ? 'free_mode'
          : todayMg <= dailyMgLimit
            ? 'under_limit'
            : 'over_limit';

    return {
      id: userProfile.userId,
      displayName: userProfile.displayName || 'Tú',
      handle: userProfile.handle,
      bio: userProfile.bio,
      avatarColor: userProfile.avatarColor,
      lastPouchAt: latest,
      todayStatus: status,
      ...(userProfile.shareDailyCount ? { todayPouches: todayLogs.length } : {}),
      cravingsResistedToday: getTodayCravingsResisted(),
      pouchessSolved: pouchessStats.puzzlesSolved,
      updatedAt: new Date().toISOString(),
    };
  }, [userProfile, logs, dailyMgLimit, getTodayMg, getTodayLogs, getTodayCravingsResisted, pouchessStats.puzzlesSolved]);

  // Sort strictly by longest clean time (clean / oldest lastPouchAt first) -> App Store 1.4.3 safe
  const rankedMembers = useMemo(() => {
    if (!activeCircle) return [];
    const meAsMember: CircleMember & { isMe?: boolean; avatarUri?: string } = {
      ...mySnapshot,
      nudgesReceived: 0,
      isMe: true,
      avatarUri: userProfile.avatarUri,
    };
    const all: (CircleMember & { isMe?: boolean; avatarUri?: string })[] = [
      meAsMember,
      ...activeCircle.members,
    ];
    return all.sort((a, b) => {
      if (!a.lastPouchAt && !b.lastPouchAt) return b.cravingsResistedToday - a.cravingsResistedToday;
      if (!a.lastPouchAt) return -1;
      if (!b.lastPouchAt) return 1;
      return new Date(a.lastPouchAt).getTime() - new Date(b.lastPouchAt).getTime();
    });
  }, [activeCircle, mySnapshot, userProfile.avatarUri]);

  const handleStartCreate = () => {
    hapticSelection();
    if (atCircleCap) {
      onRequirePro('unlimited_circles');
      return;
    }
    setErrorMsg(null);
    setCreating(true);
  };

  const handleCreate = () => {
    setErrorMsg(null);
    if (atCircleCap) {
      onRequirePro('unlimited_circles');
      return;
    }
    const res = createCircle(circleNameInput || 'Círculo de apoyo');
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    setCircleNameInput('');
    setSelectedCircleId(res.circle.id);
    setCreating(false);
  };

  const handleShareMyCode = async () => {
    if (!activeCircle) return;
    hapticSelection();
    const code = encodeMemberShareCode(mySnapshot);
    const cleanStr = formatCleanDuration(mySnapshot.lastPouchAt);
    await Share.share({
      title: `Círculo "${activeCircle.name}" en Pouchable`,
      message: `Únete a mi círculo "${activeCircle.name}" en Pouchable (${cleanStr}). Pega este código en Progreso → Círculo de apoyo:\n\n${code}`,
    });
  };

  const handleImportFriendCode = () => {
    if (!activeCircle) return;
    setErrorMsg(null);
    const parsed = decodeMemberShareCode(codeInput);
    if (!parsed) {
      setErrorMsg('Código no válido o con contenido bloqueado. Pega el código PCH1-... completo.');
      return;
    }
    if (parsed.id === mySnapshot.id) {
      setErrorMsg('Ese es tu propio código. Pega el de un amigo.');
      return;
    }
    const alreadyExists = activeCircle.members.some((m) => m.id === parsed.id);
    if (!alreadyExists && activeCircle.members.length >= maxFriendsAllowed) {
      onRequirePro('unlimited_circles');
      return;
    }
    upsertCircleMember(activeCircle.id, parsed, false);
    setCodeInput('');
    hapticNotify(Haptics.NotificationFeedbackType.Success);
  };

  const handleAddSampleFriend = () => {
    if (!activeCircle) return;
    if (activeCircle.members.length >= maxFriendsAllowed) {
      onRequirePro('unlimited_circles');
      return;
    }
    const nextSample = SAMPLE_FRIENDS.find(
      (sf) => !activeCircle.members.some((m) => m.id === sf.handle)
    ) ?? SAMPLE_FRIENDS[0];
    const lp = new Date(Date.now() - nextSample.hoursAgo * 3600000).toISOString();
    upsertCircleMember(
      activeCircle.id,
      {
        id: nextSample.handle,
        displayName: nextSample.name,
        handle: nextSample.handle,
        bio: nextSample.bio,
        avatarColor: nextSample.color,
        lastPouchAt: lp,
        todayStatus: 'under_limit',
        cravingsResistedToday: nextSample.cravings,
        pouchessSolved: nextSample.chess,
        updatedAt: new Date().toISOString(),
      },
      true
    );
    hapticNotify(Haptics.NotificationFeedbackType.Success);
  };

  const statusBadge = (st: MemberProgressPayload['todayStatus']) => {
    if (st === 'clean') return { label: 'Hoy limpio', color: Palette.mint };
    if (st === 'under_limit') return { label: 'Bajo meta', color: theme.accent };
    if (st === 'over_limit') return { label: 'Sobre meta', color: Palette.amber };
    return { label: 'Activo', color: theme.textSecondary };
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Users size={15} color={theme.accent} />
                  <Text style={[s.eyebrow, { color: theme.accent }]}>APOYO ENTRE AMIGOS · +18</Text>
                </View>
                <Text style={[s.title, { color: theme.textPrimary }]}>{t('circles.title')}</Text>
              </View>
              <Pressable
                onPress={handleStartCreate}
                style={[s.newBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
              >
                {atCircleCap ? <Lock size={13} color={theme.accent} /> : <Plus size={14} color={theme.accent} />}
                <Text style={[s.newBtnTxt, { color: theme.textPrimary }]}>Nuevo</Text>
              </Pressable>
              <Pressable onPress={onClose} style={[s.closeBtn, { backgroundColor: theme.surface2 }]} hitSlop={8}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* Circle selector chips */}
          {circles.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, marginBottom: Space.sm }}
              contentContainerStyle={{ gap: 8 }}
            >
              {circles.map((c) => {
                const active = activeCircle?.id === c.id && !creating;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      hapticSelection();
                      setCreating(false);
                      setSelectedCircleId(c.id);
                    }}
                    style={[
                      s.circleChip,
                      { backgroundColor: theme.surface2, borderColor: theme.hairline },
                      active && { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                    ]}
                  >
                    <Text style={[s.circleChipTxt, { color: active ? theme.accent : theme.textPrimary }]}>
                      {c.name} ({c.members.length}/{maxFriendsAllowed})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 18 }}
            keyboardShouldPersistTaps="handled"
            onScrollEndDrag={handleScrollEndDrag}
          >
            {creating || !activeCircle ? (
              <View style={[s.card, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <Text style={[s.cardTitle, { color: theme.textPrimary }]}>Crea tu círculo para dejarlo o reducir</Text>
                <Text style={[s.cardSub, { color: theme.textSecondary }]}>
                  Rétate con amigos comparando horas sin tomas y antojos superados (nunca quién consume más).
                </Text>
                <TextInput
                  value={circleNameInput}
                  onChangeText={setCircleNameInput}
                  placeholder="Ej. Sin pouches 2026"
                  placeholderTextColor={theme.textMuted}
                  maxLength={32}
                  style={[s.input, { backgroundColor: theme.canvasTint, color: theme.textPrimary, borderColor: theme.hairline }]}
                />
                {errorMsg && <Text style={s.errTxt}>{errorMsg}</Text>}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: Space.md }}>
                  {circles.length > 0 && (
                    <Pressable onPress={() => setCreating(false)} style={[s.ghostBtn, { borderColor: theme.hairline }]}>
                      <Text style={[s.ghostBtnTxt, { color: theme.textSecondary }]}>Cancelar</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={handleCreate} style={[s.primaryBtn, { flex: 1, backgroundColor: theme.accent }]}>
                    <Users size={16} color={theme.textOnAccent} />
                    <Text style={[s.primaryBtnTxt, { color: theme.textOnAccent }]}>Crear círculo</Text>
                  </Pressable>
                </View>
                <Text style={[s.limitHint, { color: theme.textMuted }]}>
                  {isPro
                    ? 'Plan Pro: círculos ilimitados y hasta 12 amigos cada uno.'
                    : `Plan Gratis: ${FREE_LIMITS.maxGroups} círculo con hasta ${FREE_LIMITS.maxMembersPerGroup} amigos.`}
                </Text>
              </View>
            ) : (
              <>
                {/* Share / Invite bar */}
                <View style={[s.card, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                  <View style={s.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.cardTitle, { color: theme.textPrimary }]}>{activeCircle.name}</Text>
                      <Text style={[s.cardSub, { color: theme.textSecondary }]}>
                        {activeCircle.members.length}/{maxFriendsAllowed} amigos · Ordenado por mayor tiempo limpio
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        Alert.alert('Eliminar círculo', `¿Salir y eliminar "${activeCircle.name}"?`, [
                          { text: 'Cancelar', style: 'cancel' },
                          { text: 'Eliminar', style: 'destructive', onPress: () => leaveOrDeleteCircle(activeCircle.id) },
                        ])
                      }
                      hitSlop={8}
                    >
                      <Trash2 size={16} color={theme.textMuted} />
                    </Pressable>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: Space.md }}>
                    <Pressable onPress={() => void handleShareMyCode()} style={[s.primaryBtn, { flex: 1, backgroundColor: theme.accent }]}>
                      <Share2 size={15} color={theme.textOnAccent} />
                      <Text style={[s.primaryBtnTxt, { color: theme.textOnAccent }]}>{t('circles.shareProgress')}</Text>
                    </Pressable>
                    <Pressable onPress={handleAddSampleFriend} style={[s.ghostBtn, { borderColor: theme.hairlineStrong }]}>
                      <Sparkles size={14} color={theme.accent} />
                      <Text style={[s.ghostBtnTxt, { color: theme.textPrimary }]}>+ Demo</Text>
                    </Pressable>
                  </View>

                  {/* Import friend code */}
                  <View style={s.importRow}>
                    <TextInput
                      value={codeInput}
                      onChangeText={setCodeInput}
                      placeholder="Pega código de amigo (PCH1-...)"
                      placeholderTextColor={theme.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[s.codeInput, { backgroundColor: theme.canvasTint, color: theme.textPrimary, borderColor: theme.hairline }]}
                    />
                    <Pressable onPress={handleImportFriendCode} style={[s.addBtn, { backgroundColor: theme.surface3 }]}>
                      <UserPlus size={16} color={theme.accent} />
                    </Pressable>
                  </View>
                  {errorMsg && <Text style={s.errTxt}>{errorMsg}</Text>}
                </View>

                {/* Member leaderboard (sorted by clean time) */}
                <View style={{ gap: 10, marginTop: Space.md }}>
                  {rankedMembers.map((m, idx) => {
                    const badge = statusBadge(m.todayStatus);
                    const cleanStr = formatCleanDuration(m.lastPouchAt);
                    return (
                      <View
                        key={m.id}
                        style={[
                          s.memberCard,
                          { backgroundColor: theme.surface2, borderColor: m.isMe ? theme.accentBorder : theme.hairline },
                        ]}
                      >
                        <View style={s.rowBetween}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                            <View style={[s.rankBadge, { backgroundColor: idx === 0 ? theme.accentSoft : theme.surface3 }]}>
                              <Text style={[s.rankTxt, { color: idx === 0 ? theme.accent : theme.textSecondary }]}>#{idx + 1}</Text>
                            </View>
                            <View
                              style={[
                                s.avatar,
                                { backgroundColor: m.avatarColor },
                                m.isMe && isPro && userProfile.avatarFrame === 'gold' && { borderWidth: 2, borderColor: '#F5C542' },
                                m.isMe && isPro && userProfile.avatarFrame === 'neon' && { borderWidth: 2, borderColor: '#00B8FF' },
                                m.isMe && isPro && userProfile.avatarFrame === 'accent' && { borderWidth: 2, borderColor: theme.accent },
                              ]}
                            >
                              {m.avatarUri ? (
                                <Image source={{ uri: m.avatarUri }} style={s.avatarImg} />
                              ) : (
                                <Text style={s.avatarTxt}>{m.displayName.slice(0, 1).toUpperCase()}</Text>
                              )}
                            </View>
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                <Text
                                  style={[
                                    s.memberName,
                                    { color: m.isMe && isPro && userProfile.nameColor ? userProfile.nameColor : theme.textPrimary },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {m.displayName}{m.isMe ? ' (Tú)' : ''}{m.isExample ? ' · Demo' : ''}
                                </Text>
                                {m.isMe && isPro && <Crown size={11} color={theme.accent} />}
                              </View>
                              <Text style={[s.memberHandle, { color: theme.textMuted }]} numberOfLines={1}>
                                @{m.handle}{m.bio ? ` · ${m.bio}` : ''}
                              </Text>
                            </View>
                          </View>

                          <View style={[s.statusPill, { backgroundColor: `${badge.color}20` }]}>
                            <Text style={[s.statusTxt, { color: badge.color }]}>{badge.label}</Text>
                          </View>
                        </View>

                        <View style={s.metricsRow}>
                          <Text style={[s.metricTxt, { color: theme.accent }]}>{cleanStr}</Text>
                          <Text style={[s.metricDot, { color: theme.textMuted }]}>·</Text>
                          <Text style={[s.metricTxt, { color: theme.textSecondary }]}>
                            {m.cravingsResistedToday} antojos hoy
                          </Text>
                          {typeof m.todayPouches === 'number' && (
                            <>
                              <Text style={[s.metricDot, { color: theme.textMuted }]}>·</Text>
                              <Text style={[s.metricTxt, { color: theme.textSecondary }]}>{m.todayPouches} hoy</Text>
                            </>
                          )}
                          {m.pouchessSolved > 0 && (
                            <>
                              <Text style={[s.metricDot, { color: theme.textMuted }]}>·</Text>
                              <Text style={[s.metricTxt, { color: theme.textSecondary }]}>♔ {m.pouchessSolved}</Text>
                            </>
                          )}
                        </View>

                        {!m.isMe && (
                          <View style={[s.friendActions, { borderTopColor: theme.hairline }]}>
                            <Pressable
                              onPress={() => {
                                hapticNotify(Haptics.NotificationFeedbackType.Success);
                                nudgeCircleMember(activeCircle.id, m.id);
                              }}
                              style={[s.nudgeBtn, { backgroundColor: theme.accentSoft }]}
                            >
                              <HeartHandshake size={14} color={theme.accent} />
                              <Text style={[s.nudgeTxt, { color: theme.accent }]}>
                                {t('circles.nudge')}{m.nudgesReceived > 0 ? ` (${m.nudgesReceived})` : ''}
                              </Text>
                            </Pressable>
                            <View style={{ flexDirection: 'row', gap: 12 }}>
                              <Pressable
                                onPress={() =>
                                  Alert.alert(
                                    'Reportar y bloquear',
                                    `¿Bloquear a ${m.displayName} y eliminarlo de tu círculo?`,
                                    [
                                      { text: 'Cancelar', style: 'cancel' },
                                      {
                                        text: 'Bloquear',
                                        style: 'destructive',
                                        onPress: () => {
                                          void getSocialBackend().reportMember?.(m.id, 'user_report');
                                          blockAndReportMember(activeCircle.id, m.id);
                                        },
                                      },
                                    ]
                                  )
                                }
                                hitSlop={8}
                              >
                                <Flag size={15} color={theme.textMuted} />
                              </Pressable>
                              <Pressable
                                onPress={() => removeCircleMember(activeCircle.id, m.id)}
                                hitSlop={8}
                              >
                                <Trash2 size={15} color={Palette.crimson} />
                              </Pressable>
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </>
            )}

            <View style={[s.safetyBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
              <ShieldAlert size={14} color={theme.textMuted} />
              <Text style={[s.safetyTxt, { color: theme.textMuted }]}>
                Los círculos destacan rachas limpias y antojos superados para ayudaros a reducir o dejar la nicotina.
              </Text>
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5, 6, 9, 0.82)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    height: '90%',
  },
  grabber: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: Space.sm },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, marginTop: 2 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 11, paddingVertical: 8, borderRadius: Radii.pill, borderWidth: 1 },
  newBtnTxt: { fontSize: 12, fontWeight: '700' },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  circleChip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: Radii.pill, borderWidth: 1 },
  circleChipTxt: { fontSize: 12.5, fontWeight: '700' },
  card: { padding: Space.md, borderRadius: 18, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 15.5, fontWeight: '800' },
  cardSub: { fontSize: 12, lineHeight: 17, marginTop: 3 },
  input: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, marginTop: Space.md },
  errTxt: { color: Palette.crimson, fontSize: 12, fontWeight: '600', marginTop: 8 },
  primaryBtn: { height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  primaryBtnTxt: { fontSize: 13.5, fontWeight: '800' },
  ghostBtn: { height: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  ghostBtnTxt: { fontSize: 13, fontWeight: '700' },
  limitHint: { fontSize: 11.5, textAlign: 'center', marginTop: Space.sm },
  importRow: { flexDirection: 'row', gap: 8, marginTop: Space.sm },
  codeInput: { flex: 1, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, fontSize: 12.5 },
  addBtn: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  memberCard: { padding: 13, borderRadius: 16, borderWidth: 1 },
  rankBadge: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rankTxt: { fontSize: 11, fontWeight: '800' },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: 38, height: 38 },
  avatarTxt: { fontSize: 15, fontWeight: '800', color: '#07100D' },
  memberName: { fontSize: 14.5, fontWeight: '700' },
  memberHandle: { fontSize: 11.5, marginTop: 1 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusTxt: { fontSize: 11, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  metricTxt: { fontSize: 12.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  metricDot: { fontSize: 12 },
  friendActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTopWidth: 1 },
  nudgeBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99 },
  nudgeTxt: { fontSize: 12, fontWeight: '700' },
  safetyBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, marginTop: Space.md },
  safetyTxt: { flex: 1, fontSize: 11.5, lineHeight: 16 },
});
