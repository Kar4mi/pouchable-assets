import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import {
  Camera,
  Check,
  Crown,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { ProFeatureKey } from '../config/entitlements';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { useT } from '../i18n/translations';
import { UserProfile, usePouchStore } from '../store/usePouchStore';
import { Palette, Radii, Space } from '../theme/tokens';
import { hapticNotify, hapticSelection } from '../utils/haptics';

interface Props {
  visible: boolean;
  isPro?: boolean;
  onRequirePro?: (feature: ProFeatureKey) => void;
  onClose: () => void;
}

const AVATAR_COLORS = ['#00E5A0', '#00B8FF', '#A855F7', '#EC4899', '#F59E0B', '#EF4444'];
const NAME_COLORS: (string | undefined)[] = [
  undefined,
  '#00E5A0',
  '#00B8FF',
  '#F5C542',
  '#EC4899',
  '#A855F7',
  '#FF6B6B',
];
const AVATAR_FRAMES: { id: NonNullable<UserProfile['avatarFrame']>; label: string; color?: string }[] = [
  { id: 'none', label: 'Simple' },
  { id: 'accent', label: 'Acento' },
  { id: 'gold', label: 'Oro', color: '#F5C542' },
  { id: 'neon', label: 'Neón', color: '#00B8FF' },
];
const BADGE_TITLES = ['PRO', 'En racha', 'Modo Zen', 'Gran Maestro', 'Sin tomas'];

export const ProfileModal: React.FC<Props> = ({
  visible,
  isPro = false,
  onRequirePro,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const { t } = useT();
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(visible, onClose);

  const userProfile = usePouchStore((st) => st.userProfile);
  const updateProfile = usePouchStore((st) => st.updateProfile);
  const signInLocal = usePouchStore((st) => st.signInLocal);
  const signOutLocal = usePouchStore((st) => st.signOutLocal);
  const deleteAccountAndData = usePouchStore((st) => st.deleteAccountAndData);

  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [handle, setHandle] = useState(userProfile.handle);
  const [email, setEmail] = useState(userProfile.email ?? '');
  const [bio, setBio] = useState(userProfile.bio);
  const [avatarColor, setAvatarColor] = useState(userProfile.avatarColor);
  const [nameColor, setNameColor] = useState<string | undefined>(userProfile.nameColor);
  const [avatarFrame, setAvatarFrame] = useState<NonNullable<UserProfile['avatarFrame']>>(
    userProfile.avatarFrame ?? 'none'
  );
  const [badgeTitle, setBadgeTitle] = useState<string | undefined>(userProfile.badgeTitle);
  const [shareDailyCount, setShareDailyCount] = useState(userProfile.shareDailyCount);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setDisplayName(userProfile.displayName);
      setHandle(userProfile.handle);
      setEmail(userProfile.email ?? '');
      setBio(userProfile.bio);
      setAvatarColor(userProfile.avatarColor);
      setNameColor(userProfile.nameColor);
      setAvatarFrame(userProfile.avatarFrame ?? 'none');
      setBadgeTitle(userProfile.badgeTitle);
      setShareDailyCount(userProfile.shareDailyCount);
      setErrorMsg(null);
    }
  }, [visible, userProfile]);

  const handlePickPhoto = async () => {
    hapticSelection();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Permiso de fotos',
        'Activa el acceso a tus fotos en Ajustes para poner una imagen de perfil.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      const res = updateProfile({ avatarUri: result.assets[0].uri });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'No se pudo cargar la foto.');
      } else {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
      }
    }
  };

  const handleRemovePhoto = () => {
    hapticSelection();
    updateProfile({ avatarUri: undefined });
  };

  const handleSave = () => {
    setErrorMsg(null);
    const res = updateProfile({
      displayName,
      handle,
      email,
      bio,
      avatarColor,
      nameColor: isPro ? nameColor : undefined,
      avatarFrame: isPro ? avatarFrame : 'none',
      badgeTitle: isPro ? badgeTitle : undefined,
      shareDailyCount,
    });
    if (!res.ok) {
      hapticNotify(Haptics.NotificationFeedbackType.Error);
      setErrorMsg(res.error ?? 'Revisa los datos introducidos.');
      return;
    }
    if (!userProfile.signedIn) {
      signInLocal({ displayName, handle, email });
    }
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Eliminar cuenta y datos',
      'Se borrarán tu perfil, círculos de amigos, registros y latas de este dispositivo. Esta acción no se puede deshacer.',
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: 'Eliminar todo',
          style: 'destructive',
          onPress: () => {
            deleteAccountAndData();
            hapticNotify(Haptics.NotificationFeedbackType.Warning);
            onClose();
          },
        },
      ]
    );
  };

  const guardPro = (cb: () => void) => {
    if (!isPro) {
      hapticSelection();
      onRequirePro?.('pro_profile');
      return;
    }
    hapticSelection();
    cb();
  };

  const initial = (displayName.trim()[0] || 'P').toUpperCase();
  const frameBorderStyle =
    isPro && avatarFrame === 'gold'
      ? { borderWidth: 3, borderColor: '#F5C542' }
      : isPro && avatarFrame === 'neon'
        ? { borderWidth: 3, borderColor: '#00B8FF' }
        : isPro && avatarFrame === 'accent'
          ? { borderWidth: 3, borderColor: theme.accent }
          : undefined;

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
                  {isPro && <Crown size={13} color={theme.accent} />}
                  <Text style={[s.eyebrow, { color: theme.accent }]}>
                    {isPro ? 'POUCHABLE PRO' : userProfile.signedIn ? 'PERFIL ACTIVO · LOCAL-FIRST' : 'CUENTA PERSONAL'}
                  </Text>
                </View>
                <Text style={[s.title, { color: theme.textPrimary }]}>{t('profile.title')}</Text>
              </View>
              <Pressable onPress={onClose} style={[s.closeBtn, { backgroundColor: theme.surface2 }]} hitSlop={8}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 18 }}
            keyboardShouldPersistTaps="handled"
            onScrollEndDrag={handleScrollEndDrag}
          >
            {/* Avatar + photo picker */}
            <View style={[s.avatarCard, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
              <Pressable onPress={() => void handlePickPhoto()} style={[s.avatarCircle, { backgroundColor: avatarColor }, frameBorderStyle]}>
                {userProfile.avatarUri ? (
                  <Image source={{ uri: userProfile.avatarUri }} style={s.avatarImg} />
                ) : (
                  <Text style={s.avatarInitial}>{initial}</Text>
                )}
                <View style={[s.camBadge, { backgroundColor: theme.surfaceTint, borderColor: theme.hairlineStrong }]}>
                  <Camera size={12} color={theme.textPrimary} />
                </View>
              </Pressable>

              <View style={{ flex: 1, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text
                    style={[
                      s.previewName,
                      { color: isPro && nameColor ? nameColor : theme.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {displayName.trim() || 'Tú'}
                  </Text>
                  {isPro && (
                    <View style={[s.proChip, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                      <Crown size={9} color={theme.accent} />
                      <Text style={[s.proChipTxt, { color: theme.accent }]}>{badgeTitle || 'PRO'}</Text>
                    </View>
                  )}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable onPress={() => void handlePickPhoto()} style={[s.photoBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                    <Text style={[s.photoBtnTxt, { color: theme.accent }]}>
                      {userProfile.avatarUri ? 'Cambiar foto' : 'Elegir foto'}
                    </Text>
                  </Pressable>
                  {userProfile.avatarUri && (
                    <Pressable onPress={handleRemovePhoto} style={[s.photoBtn, { backgroundColor: theme.surface3, borderColor: theme.hairline }]}>
                      <Text style={[s.photoBtnTxt, { color: theme.textSecondary }]}>Quitar</Text>
                    </Pressable>
                  )}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {AVATAR_COLORS.map((c) => {
                    const active = avatarColor === c;
                    return (
                      <Pressable
                        key={c}
                        onPress={() => { hapticSelection(); setAvatarColor(c); }}
                        style={[
                          s.colorDot,
                          { backgroundColor: c },
                          active && { borderWidth: 2.5, borderColor: theme.textPrimary, transform: [{ scale: 1.1 }] },
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Profile inputs */}
            <Text style={[s.lbl, { color: theme.textSecondary }]}>Nombre visible</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Ej. Alex"
              placeholderTextColor={theme.textMuted}
              maxLength={28}
              style={[s.input, { backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[s.lbl, { color: theme.textSecondary }]}>Usuario (@)</Text>
                <TextInput
                  value={handle}
                  onChangeText={setHandle}
                  placeholder="alex_99"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={20}
                  style={[s.input, { backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.lbl, { color: theme.textSecondary }]}>Email (opcional)</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="tu@email.com"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={80}
                  style={[s.input, { backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
                />
              </View>
            </View>

            <Text style={[s.lbl, { color: theme.textSecondary }]}>Tu meta o descripción corta</Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              placeholder="Ej. Bajando poco a poco desde 50mg/día"
              placeholderTextColor={theme.textMuted}
              maxLength={100}
              multiline
              style={[s.input, { minHeight: 64, textAlignVertical: 'top', backgroundColor: theme.surface2, color: theme.textPrimary, borderColor: theme.hairline }]}
            />

            {errorMsg && <Text style={s.errTxt}>{errorMsg}</Text>}

            {/* Pro Profile Customization */}
            <View style={[s.proCustomBox, { backgroundColor: theme.surface2, borderColor: isPro ? theme.accentBorder : theme.hairline }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} color={theme.accent} />
                  <Text style={[s.privTitle, { color: theme.textPrimary }]}>{t('profile.proSection')}</Text>
                </View>
                {!isPro && (
                  <View style={[s.proChip, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                    <Lock size={9} color={theme.accent} />
                    <Text style={[s.proChipTxt, { color: theme.accent }]}>PRO</Text>
                  </View>
                )}
              </View>

              <Text style={[s.subLbl, { color: theme.textSecondary }]}>Color del nombre</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                {NAME_COLORS.map((c, idx) => {
                  const active = nameColor === c && isPro;
                  return (
                    <Pressable
                      key={c ?? 'default'}
                      onPress={() => guardPro(() => setNameColor(c))}
                      style={[
                        s.colorDot,
                        { backgroundColor: c ?? theme.textPrimary, borderWidth: 1.5, borderColor: theme.hairlineStrong },
                        active && { borderWidth: 2.5, borderColor: '#FFFFFF', transform: [{ scale: 1.12 }] },
                      ]}
                    >
                      {idx === 0 && !c ? <View style={{ flex: 1 }} /> : null}
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[s.subLbl, { color: theme.textSecondary }]}>Marco de avatar</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
                {AVATAR_FRAMES.map((fr) => {
                  const active = avatarFrame === fr.id && (isPro || fr.id === 'none');
                  return (
                    <Pressable
                      key={fr.id}
                      onPress={() => guardPro(() => setAvatarFrame(fr.id))}
                      style={[
                        s.optChip,
                        { backgroundColor: theme.canvasTint, borderColor: theme.hairline },
                        active && { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                      ]}
                    >
                      {fr.color && <View style={[s.miniDot, { backgroundColor: fr.color }]} />}
                      <Text style={[s.optChipTxt, { color: active ? theme.accent : theme.textSecondary }]}>
                        {fr.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[s.subLbl, { color: theme.textSecondary }]}>Insignia visible</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {BADGE_TITLES.map((bt) => {
                  const active = (badgeTitle ?? 'PRO') === bt && isPro;
                  return (
                    <Pressable
                      key={bt}
                      onPress={() => guardPro(() => setBadgeTitle(bt))}
                      style={[
                        s.optChip,
                        { backgroundColor: theme.canvasTint, borderColor: theme.hairline },
                        active && { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                      ]}
                    >
                      <Text style={[s.optChipTxt, { color: active ? theme.accent : theme.textSecondary }]}>{bt}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Privacy switch for Circles */}
            <View style={[s.privBox, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
              <View style={{ flex: 1, paddingRight: Space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={15} color={theme.accent} />
                  <Text style={[s.privTitle, { color: theme.textPrimary }]}>Compartir conteo diario</Text>
                </View>
                <Text style={[s.privSub, { color: theme.textSecondary }]}>
                  Por defecto tus amigos solo ven tu racha sin tomas y si estás bajo tu límite.
                </Text>
              </View>
              <Switch
                value={shareDailyCount}
                onValueChange={(v) => { hapticSelection(); setShareDailyCount(v); }}
                trackColor={{ false: theme.surface3, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <Pressable onPress={handleSave} style={[s.saveBtn, { backgroundColor: theme.accent }]}>
              <Check size={18} color={theme.textOnAccent} strokeWidth={2.6} />
              <Text style={[s.saveTxt, { color: theme.textOnAccent }]}>
                {userProfile.signedIn ? t('profile.save') : t('profile.activate')}
              </Text>
            </Pressable>

            {isPro && (
              <Pressable
                onPress={() => { hapticSelection(); onRequirePro?.('pro_profile'); }}
                style={[s.manageProBtn, { borderColor: theme.hairlineStrong }]}
              >
                <Crown size={14} color={theme.accent} />
                <Text style={[s.manageProTxt, { color: theme.textSecondary }]}>
                  Pouchable Pro activo · Ver plan
                </Text>
              </Pressable>
            )}

            <View style={s.accountActions}>
              {userProfile.signedIn ? (
                <Pressable
                  onPress={() => {
                    hapticSelection();
                    signOutLocal();
                  }}
                  style={[s.secBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
                >
                  <LogOut size={15} color={theme.textSecondary} />
                  <Text style={[s.secBtnTxt, { color: theme.textPrimary }]}>Cerrar sesión local</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleSave}
                  style={[s.secBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
                >
                  <LogIn size={15} color={theme.accent} />
                  <Text style={[s.secBtnTxt, { color: theme.textPrimary }]}>Iniciar sesión local</Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleDeleteAccount}
                style={[s.secBtn, { backgroundColor: 'rgba(239, 68, 68, 0.10)', borderColor: 'rgba(239, 68, 68, 0.30)' }]}
              >
                <Trash2 size={15} color={Palette.crimson} />
                <Text style={[s.secBtnTxt, { color: Palette.crimson }]}>{t('profile.deleteAccount')}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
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
    maxHeight: '92%',
  },
  grabber: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Space.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Space.md },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 2 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: Space.md,
  },
  avatarCircle: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 64, height: 64, borderRadius: 32 },
  avatarInitial: { fontSize: 26, fontWeight: '800', color: '#07100D' },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewName: { fontSize: 15, fontWeight: '800' },
  proChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, borderWidth: 1 },
  proChipTxt: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  photoBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  photoBtnTxt: { fontSize: 12, fontWeight: '700' },
  colorDot: { width: 22, height: 22, borderRadius: 11 },
  lbl: { fontSize: 12, fontWeight: '600', marginBottom: 5, marginTop: 10 },
  subLbl: { fontSize: 11.5, fontWeight: '600', marginBottom: 6 },
  input: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  errTxt: { color: Palette.crimson, fontSize: 12, fontWeight: '600', marginTop: 8 },
  proCustomBox: { padding: 13, borderRadius: 16, borderWidth: 1, marginTop: Space.md },
  optChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  optChipTxt: { fontSize: 11.5, fontWeight: '700' },
  miniDot: { width: 7, height: 7, borderRadius: 3.5 },
  privBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: Space.md,
  },
  privTitle: { fontSize: 14, fontWeight: '700' },
  privSub: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  saveBtn: {
    height: 50,
    borderRadius: Radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: Space.lg,
  },
  saveTxt: { fontSize: 15, fontWeight: '800' },
  manageProBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: Space.sm,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  manageProTxt: { fontSize: 12, fontWeight: '700' },
  accountActions: { flexDirection: 'row', gap: 10, marginTop: Space.md },
  secBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secBtnTxt: { fontSize: 12.5, fontWeight: '700' },
});
