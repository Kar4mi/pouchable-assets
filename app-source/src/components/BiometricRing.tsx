import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Palette, Space } from '../theme/tokens';
import { useAppTheme } from '../hooks/useAppTheme';
import { DailySegment } from '../store/usePouchStore';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface SegmentArcProps {
  size: number;
  radius: number;
  strokeWidth: number;
  circumference: number;
  visibleLen: number;
  offset: number;
  color: string;
}

const SegmentArc: React.FC<SegmentArcProps> = ({
  size,
  radius,
  strokeWidth,
  circumference,
  visibleLen,
  offset,
  color,
}) => {
  const animLen = useSharedValue(0);
  const animOffset = useSharedValue(offset);

  useEffect(() => {
    animLen.value = withTiming(visibleLen, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
    animOffset.value = withTiming(offset, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [visibleLen, offset, animLen, animOffset]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDasharray: `${animLen.value} ${circumference}`,
    strokeDashoffset: animOffset.value,
  }));

  return (
    <AnimatedCircle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      fill="transparent"
      animatedProps={animatedProps}
    />
  );
};

interface Props {
  todayMg: number;
  dailyLimit: number;
  segments: DailySegment[];
  discreetMode: boolean;
}

export const BiometricRing: React.FC<Props> = ({
  todayMg,
  dailyLimit,
  segments,
  discreetMode,
}) => {
  const theme = useAppTheme();
  const { width } = useWindowDimensions();
  const size = width < 360 ? 176 : 200;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const hasLimit = dailyLimit > 0;
  const pct = hasLimit ? Math.round((todayMg / dailyLimit) * 100) : 0;
  const isOver = hasLimit && todayMg > dailyLimit;
  const isNear = hasLimit && !isOver && pct >= 80;
  const denominator = hasLimit ? Math.max(dailyLimit, todayMg, 1) : Math.max(todayMg, 1);
  const gap = segments.length > 1 ? 7 : 0;

  const prevMgRef = useRef(todayMg);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    if (todayMg > prevMgRef.current) {
      pulseScale.value = withSequence(
        withTiming(1.028, { duration: 110, easing: Easing.out(Easing.quad) }),
        withSpring(1, { damping: 18, stiffness: 280 })
      );
    }
    prevMgRef.current = todayMg;
  }, [todayMg, pulseScale]);

  const ringAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  let accumulated = 0;

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.ringBox, ringAnimStyle]}>
        <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={theme.surface2}
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {segments.map((seg) => {
            const rawLen = (seg.mg / denominator) * circumference;
            const visibleLen = Math.max(0, rawLen - gap);
            const offset = -accumulated;
            accumulated += rawLen;
            const strokeColor = isOver ? Palette.crimson : isNear ? Palette.amber : seg.accentHex;

            return (
              <SegmentArc
                key={seg.tinId}
                size={size}
                radius={radius}
                strokeWidth={strokeWidth}
                circumference={circumference}
                visibleLen={visibleLen}
                offset={offset}
                color={strokeColor}
              />
            );
          })}
        </Svg>

        <View style={styles.centerContent}>
          <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>Hoy</Text>
          <View style={styles.valueRow}>
            <Text
              maxFontSizeMultiplier={1.25}
              style={[styles.heroValue, { color: isOver ? Palette.crimson : theme.textPrimary }]}
            >
              {todayMg.toFixed(1)}
            </Text>
            <Text style={[styles.unit, { color: theme.textSecondary }]}>mg</Text>
          </View>
          <Text style={[styles.subLabel, { color: theme.textMuted }]}>
            {hasLimit ? `de ${dailyLimit} mg · ${pct}%` : 'Sin límite diario'}
          </Text>
        </View>
      </Animated.View>

      {segments.length > 0 && (
        <View style={styles.legendRow}>
          {segments.map((seg, idx) => (
            <View key={seg.tinId} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: seg.accentHex }]} />
              <Text style={[styles.legendText, { color: theme.textSecondary }]} numberOfLines={1}>
                {discreetMode ? `Perfil ${idx + 1}` : seg.label} · {seg.mg} mg
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', marginVertical: Space.sm },
  ringBox: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  centerContent: { position: 'absolute', alignItems: 'center' },
  eyebrow: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.textSecondary,
    letterSpacing: 0.2,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  heroValue: {
    fontSize: 40,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.4,
  },
  unit: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.textSecondary,
    marginLeft: 4,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.textMuted,
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginTop: Space.md,
    paddingHorizontal: Space.lg,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legendText: { fontSize: 12, color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
});
