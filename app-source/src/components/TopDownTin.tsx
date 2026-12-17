import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Palette, Radii, Space } from '../theme/tokens';
import { useAppTheme } from '../hooks/useAppTheme';
import { ActiveTin } from '../store/usePouchStore';
import { resolveTinImage } from '../data/tinImages';
import { hapticImpact, hapticSelection } from '../utils/haptics';

interface Props {
  tin: ActiveTin;
  isSelected: boolean;
  discreetMode: boolean;
  unitDisplay: 'mgPouch' | 'mgGram';
  onSelect: () => void;
  onLongPress?: () => void;
}

export const TopDownTin: React.FC<Props> = ({
  tin, isSelected, discreetMode, unitDisplay, onSelect, onLongPress,
}) => {
  const theme = useAppTheme();
  const [imgError, setImgError] = useState(false);
  const size = 56;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0, Math.min(1, tin.remainingPouches / tin.totalPouches));
  const strokeDashoffset = circumference * (1 - ratio);

  const imageSource = !discreetMode && !imgError ? resolveTinImage(tin.product) : null;
  const strengthLabel = unitDisplay === 'mgGram'
    ? `${tin.product.mgPerGram} mg/g`
    : `${tin.product.mgPerPouch} mg`;

  return (
    <Pressable
      onPress={() => {
        hapticSelection();
        onSelect();
      }}
      onLongPress={() => {
        if (onLongPress) {
          hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
          onLongPress();
        }
      }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: isSelected ? theme.surface2 : theme.surfaceTint,
          borderColor: isSelected ? tin.accentHex : theme.hairline,
          opacity: pressed ? 0.85 : isSelected ? 1 : 0.78,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
    >
      <View style={styles.lidWrapper}>
        <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={theme.surface3}
            strokeWidth={strokeWidth}
            fill={theme.canvasTint}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={tin.accentHex}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
          />
        </Svg>

        {imageSource ? (
          <View style={styles.photoCenter}>
            <Image
              source={imageSource}
              style={styles.tinPhoto}
              contentFit="contain"
              cachePolicy="memory-disk"
              transition={120}
              onError={() => setImgError(true)}
            />
            <View style={[styles.countPill, { backgroundColor: theme.surface3 }]}>
              <Text style={[styles.countPillTxt, { color: theme.textPrimary }]}>{tin.remainingPouches}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.lidCenter}>
            <Text style={[styles.lidBrand, { color: tin.accentHex }]} numberOfLines={1}>
              {discreetMode ? 'LATA' : tin.product.brandName.slice(0, 5).toUpperCase()}
            </Text>
            <Text style={[styles.lidCount, { color: theme.textPrimary }]}>
              {tin.remainingPouches}/{tin.totalPouches}
            </Text>
          </View>
        )}
      </View>

      <Text style={[styles.name, { color: theme.textPrimary }]} numberOfLines={1}>
        {discreetMode ? `Perfil ${tin.product.mgPerPouch}mg` : tin.product.name}
      </Text>
      <Text style={[styles.strength, { color: isSelected ? tin.accentHex : theme.textSecondary }]}>
        {strengthLabel}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 104,
    backgroundColor: Palette.surface1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    marginRight: Space.sm,
  },
  lidWrapper: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  photoCenter: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tinPhoto: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  countPill: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: Palette.surface3,
    borderRadius: 99,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countPillTxt: {
    fontSize: 10,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  lidCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lidBrand: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  lidCount: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textPrimary,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  name: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.textPrimary,
    textAlign: 'center',
  },
  strength: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
});
