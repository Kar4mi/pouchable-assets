import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BrandTheme } from '../theme/brandThemes';

interface Props {
  theme: BrandTheme;
}

export const ThemeBackdrop: React.FC<Props> = ({ theme }) => {
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (theme.atmosphere === 'vivid') {
      pulse.value = withRepeat(
        withSequence(
          withTiming(0.78, { duration: 3800, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 3800, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
    } else {
      pulse.value = 1;
    }
  }, [theme.atmosphere, pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  if (theme.atmosphere === 'oled') return null;

  const primaryOp = theme.atmosphere === 'vivid'
    ? theme.isLight ? '0.13' : '0.24'
    : '0.11';
  const secondaryOp = theme.atmosphere === 'vivid'
    ? theme.isLight ? '0.12' : '0.15'
    : '0.06';

  return (
    <Animated.View style={[s.wrap, animStyle]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="appThemeGlowPrimary" cx="22%" cy="0%" r="72%">
            <Stop offset="0%" stopColor={theme.accent} stopOpacity={primaryOp} />
            <Stop offset="100%" stopColor={theme.accent} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="appThemeGlowSecondary" cx="85%" cy="18%" r="62%">
            <Stop offset="0%" stopColor={theme.secondaryAccent} stopOpacity={secondaryOp} />
            <Stop offset="100%" stopColor={theme.secondaryAccent} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#appThemeGlowPrimary)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#appThemeGlowSecondary)" />
      </Svg>
    </Animated.View>
  );
};

const s = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 270,
  },
});
