import * as Haptics from 'expo-haptics';

let _hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  _hapticsEnabled = enabled;
}

export function hapticSelection(): void {
  if (!_hapticsEnabled) return;
  void Haptics.selectionAsync();
}

export function hapticImpact(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
): void {
  if (!_hapticsEnabled) return;
  void Haptics.impactAsync(style);
}

export function hapticNotify(
  type: Haptics.NotificationFeedbackType = Haptics.NotificationFeedbackType.Success
): void {
  if (!_hapticsEnabled) return;
  void Haptics.notificationAsync(type);
}
