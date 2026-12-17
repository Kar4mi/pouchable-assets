import React, { useId } from 'react';
import { View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { Product } from '../data/catalog';
import {
  CanDesignSpec,
  CanMotif,
  resolveCanDesign,
} from '../data/canDesigns';

interface Props {
  product?: Product | null;
  size?: number;
  discreetMode?: boolean;
  showMg?: boolean;
}

function adjustHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : '161A23', 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(((n >> 16) & 255) + delta);
  const g = clamp(((n >> 8) & 255) + delta);
  const b = clamp((n & 255) + delta);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function contrastOn(hex: string): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : '161A23', 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#10141C' : '#F6F8FB';
}

const MotifGlyph: React.FC<{
  motif: CanMotif;
  color: string;
  cx: number;
  cy: number;
  scale?: number;
}> = ({ motif, color, cx, cy, scale = 1 }) => {
  const s = scale;
  switch (motif) {
    case 'frost':
      return (
        <G stroke={color} strokeWidth={1.6 * s} strokeLinecap="round">
          <Line x1={cx} y1={cy - 5.5 * s} x2={cx} y2={cy + 5.5 * s} />
          <Line x1={cx - 4.8 * s} y1={cy - 2.8 * s} x2={cx + 4.8 * s} y2={cy + 2.8 * s} />
          <Line x1={cx + 4.8 * s} y1={cy - 2.8 * s} x2={cx - 4.8 * s} y2={cy + 2.8 * s} />
        </G>
      );
    case 'flame':
      return (
        <Path
          d={`M ${cx} ${cy - 6 * s} C ${cx + 4.5 * s} ${cy - 1.5 * s}, ${cx + 4 * s} ${cy + 4.5 * s}, ${cx} ${cy + 5.5 * s} C ${cx - 4 * s} ${cy + 4.5 * s}, ${cx - 4.5 * s} ${cy - 1.5 * s}, ${cx} ${cy - 6 * s} Z`}
          fill={color}
        />
      );
    case 'berry':
      return (
        <G fill={color}>
          <Circle cx={cx - 2.6 * s} cy={cy + 1.4 * s} r={2.8 * s} />
          <Circle cx={cx + 2.6 * s} cy={cy + 1.4 * s} r={2.8 * s} />
          <Circle cx={cx} cy={cy - 2.4 * s} r={2.8 * s} />
        </G>
      );
    case 'citrus':
      return (
        <G stroke={color} strokeWidth={1.4 * s} fill="none">
          <Circle cx={cx} cy={cy} r={5 * s} />
          <Line x1={cx - 4.2 * s} y1={cy} x2={cx + 4.2 * s} y2={cy} />
          <Line x1={cx} y1={cy - 4.2 * s} x2={cx} y2={cy + 4.2 * s} />
        </G>
      );
    case 'leaf':
      return (
        <Path
          d={`M ${cx - 4.8 * s} ${cy + 3.2 * s} Q ${cx - 4 * s} ${cy - 4.5 * s}, ${cx + 5 * s} ${cy - 4.8 * s} Q ${cx + 4.5 * s} ${cy + 4 * s}, ${cx - 4.8 * s} ${cy + 3.2 * s} Z`}
          fill={color}
        />
      );
    case 'tropics':
      return (
        <G fill={color}>
          <Polygon
            points={`${cx},${cy - 5.5 * s} ${cx + 5 * s},${cy + 4.2 * s} ${cx - 5 * s},${cy + 4.2 * s}`}
          />
        </G>
      );
    case 'bean':
      return (
        <G>
          <Circle cx={cx} cy={cy} r={4.5 * s} fill={color} />
          <Path
            d={`M ${cx - 1.5 * s} ${cy - 3.6 * s} Q ${cx + 1.4 * s} ${cy}, ${cx - 1.5 * s} ${cy + 3.6 * s}`}
            stroke="#14161D"
            strokeWidth={1.4 * s}
            fill="none"
          />
        </G>
      );
    default:
      return (
        <Polygon
          points={`${cx},${cy - 5.2 * s} ${cx + 4.8 * s},${cy} ${cx},${cy + 5.2 * s} ${cx - 4.8 * s},${cy}`}
          fill={color}
        />
      );
  }
};

const StrengthDots: React.FC<{
  strength: CanDesignSpec['strength'];
  activeColor: string;
  inactiveColor: string;
  cy?: number;
}> = ({ strength, activeColor, inactiveColor, cy = 83 }) => {
  const dots = [1, 2, 3, 4, 5];
  const gap = 6.2;
  const startX = 50 - (4 * gap) / 2;
  return (
    <G>
      {dots.map((d, idx) => (
        <Circle
          key={d}
          cx={startX + idx * gap}
          cy={cy}
          r={idx < strength ? 2.1 : 1.6}
          fill={idx < strength ? activeColor : inactiveColor}
          opacity={idx < strength ? 1 : 0.35}
        />
      ))}
    </G>
  );
};

export const CanArtwork: React.FC<Props> = React.memo(
  ({ product, size = 56, discreetMode = false, showMg = false }) => {
    const rawId = useId();
    const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
    const spec = resolveCanDesign(product, discreetMode);
    const {
      archetype,
      shell,
      accent1,
      accent2,
      textInk,
      finish,
      motif,
      strength,
      tag,
      subTag,
      flavorLabel,
    } = spec;

    const shellEdge = adjustHex(shell, -18);
    const rimStroke = adjustHex(shell, -32);
    const isTiny = size < 34;
    const isCompact = size < 44;

    const centerTextColor =
      archetype === 'equator-band' ? contrastOn(accent1) : textInk;
    const dotsActiveColor =
      archetype === 'bold-ring'
        ? accent2
        : archetype === 'split-wave'
          ? contrastOn(accent1)
          : accent1;
    const dotsInactiveColor =
      archetype === 'split-wave' ? contrastOn(accent1) : textInk;

    const primaryLabel = flavorLabel || (showMg && product && !discreetMode ? `${product.mgPerPouch}MG` : subTag) || '';
    const pillColor = archetype === 'bold-ring' ? accent2 : accent1;
    const pillTextColor = contrastOn(pillColor);
    const flvFontSize = primaryLabel.length >= 11 ? 6.6 : primaryLabel.length >= 9 ? 7.3 : 8.0;

    const baseTagSize = tag.length >= 7 ? 10.4 : tag.length === 6 ? 11.6 : tag.length === 5 ? 13.0 : 15.2;
    const tagFontSize =
      archetype === 'bold-ring' || archetype === 'polar-cross'
        ? Math.min(baseTagSize, 12.0)
        : baseTagSize;

    if (archetype === 'mini-box') {
      return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id={`boxBg_${uid}`} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor={shell} />
                <Stop offset="100%" stopColor={shellEdge} />
              </LinearGradient>
              <ClipPath id={`boxClip_${uid}`}>
                <Rect x="10" y="13" width="80" height="74" rx="18" ry="18" />
              </ClipPath>
            </Defs>
            {/* Box bevel */}
            <Rect x="8.5" y="11.5" width="83" height="77" rx="19.5" fill={rimStroke} />
            <G clipPath={`url(#boxClip_${uid})`}>
              <Rect x="10" y="13" width="80" height="74" fill={`url(#boxBg_${uid})`} />
              {/* Snap top cap */}
              <Rect x="10" y="13" width="80" height="24" fill={accent1} />
              <Rect x="41" y="31" width="18" height="4.5" rx="2.2" fill={accent2} />
            </G>
            {/* Inner seam */}
            <Rect
              x="14"
              y="17"
              width="72"
              height="66"
              rx="14"
              fill="none"
              stroke={textInk}
              strokeOpacity={0.14}
              strokeWidth={1}
            />
            {!isTiny && (
              <>
                <SvgText
                  x="50"
                  y={primaryLabel && !isCompact ? '52' : '59'}
                  textAnchor="middle"
                  fill={textInk}
                  fontSize={16.5}
                  fontWeight="900"
                  letterSpacing={-0.3}
                >
                  {tag}
                </SvgText>
                {primaryLabel && !isCompact && (
                  <>
                    <Rect x="22" y="57.5" width="56" height="11" rx="5.5" fill={accent1} />
                    <SvgText
                      x="50"
                      y="65.3"
                      textAnchor="middle"
                      fill={contrastOn(accent1)}
                      fontSize={flvFontSize}
                      fontWeight="800"
                      letterSpacing={0.4}
                    >
                      {primaryLabel}
                    </SvgText>
                  </>
                )}
                <StrengthDots
                  strength={strength}
                  activeColor={accent1}
                  inactiveColor={textInk}
                  cy={primaryLabel && !isCompact ? 76.5 : 75}
                />
              </>
            )}
          </Svg>
        </View>
      );
    }

    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`shellGrad_${uid}`} cx="42%" cy="35%" r="65%">
              <Stop offset="0%" stopColor={adjustHex(shell, 10)} />
              <Stop offset="70%" stopColor={shell} />
              <Stop offset="100%" stopColor={shellEdge} />
            </RadialGradient>
            <LinearGradient id={`sheen_${uid}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={finish === 'matte' ? '0.07' : '0.24'} />
              <Stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.02" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
            </LinearGradient>
            <ClipPath id={`lidClip_${uid}`}>
              <Circle cx="50" cy="50" r="45.5" />
            </ClipPath>
          </Defs>

          {/* Outer tin bezel rim */}
          <Circle cx="50" cy="50" r="48.5" fill={rimStroke} />
          <Circle cx="50" cy="50" r="46.5" fill={`url(#shellGrad_${uid})`} />

          {/* Archetype geometric artwork clipped inside tin lid */}
          <G clipPath={`url(#lidClip_${uid})`}>
            {archetype === 'nordic-arc' && (
              <>
                <Path d="M 0 0 L 100 0 L 100 29 Q 50 38 0 29 Z" fill={accent1} />
                <Path d="M 0 29 Q 50 38 100 29 L 100 32.5 Q 50 41.5 0 32.5 Z" fill={accent2} />
                {!isTiny && <MotifGlyph motif={motif} color={contrastOn(accent1)} cx={50} cy={17} scale={0.96} />}
              </>
            )}

            {archetype === 'split-wave' && (
              <>
                <Path d="M 0 60 C 28 45, 66 73, 100 52 L 100 100 L 0 100 Z" fill={accent1} />
                <Path
                  d="M 0 60 C 28 45, 66 73, 100 52"
                  stroke={accent2}
                  strokeWidth={3.2}
                  fill="none"
                />
                {!isTiny && <MotifGlyph motif={motif} color={accent1} cx={50} cy={21} scale={0.95} />}
              </>
            )}

            {archetype === 'bold-ring' && (
              <>
                <Circle cx="50" cy="50" r="39.5" fill="none" stroke={accent1} strokeWidth={9.5} />
                <Circle cx="50" cy="50" r="32.8" fill="none" stroke={accent2} strokeWidth={2.2} />
                {!isTiny && <MotifGlyph motif={motif} color={accent2} cx={50} cy={26.5} scale={0.86} />}
              </>
            )}

            {archetype === 'cyber-slash' && (
              <>
                <Polygon points="0,0 64,0 14,48 0,34" fill={accent1} />
                <Polygon points="100,100 36,100 86,52 100,66" fill={accent2} />
                <Line x1="10" y1="62" x2="62" y2="10" stroke={accent1} strokeWidth={1.8} strokeOpacity={0.55} />
                {!isTiny && <MotifGlyph motif={motif} color={accent1} cx={50} cy={22} scale={0.92} />}
              </>
            )}

            {archetype === 'equator-band' && (
              <>
                <Rect x="0" y="34" width="100" height="32" fill={accent1} />
                <Rect x="0" y="31.5" width="100" height="3" fill={accent2} />
                <Rect x="0" y="65.5" width="100" height="3" fill={accent2} />
                {!isTiny && <MotifGlyph motif={motif} color={accent1} cx={50} cy={19} scale={0.96} />}
              </>
            )}

            {archetype === 'polar-cross' && (
              <>
                <Rect x="42" y="0" width="16" height="100" fill={accent2} opacity={0.32} />
                <Rect x="0" y="42" width="100" height="16" fill={accent2} opacity={0.32} />
                <Rect x="44.5" y="0" width="11" height="100" fill={accent1} />
                <Rect x="0" y="44.5" width="100" height="11" fill={accent1} />
                <Circle cx="50" cy="50" r="28" fill={shell} stroke={accent1} strokeWidth={2.4} />
                {!isTiny && <MotifGlyph motif={motif} color={accent1} cx={50} cy={30.5} scale={0.8} />}
              </>
            )}

            {archetype === 'duo-orbit' && (
              <>
                <Path
                  d="M 16 44 A 34 34 0 0 1 78 24"
                  stroke={accent1}
                  strokeWidth={9}
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M 84 56 A 34 34 0 0 1 22 76"
                  stroke={accent2}
                  strokeWidth={9}
                  strokeLinecap="round"
                  fill="none"
                />
                <Circle cx="78" cy="24" r="3.5" fill={accent2} />
                <Circle cx="22" cy="76" r="3.5" fill={accent1} />
                {!isTiny && <MotifGlyph motif={motif} color={accent1} cx={50} cy={26} scale={0.92} />}
              </>
            )}

            {archetype === 'scandi-minimal' && (
              <>
                <Circle cx="50" cy="50" r="38" fill="none" stroke={accent1} strokeWidth={2.6} />
                <Path
                  d="M 24 76 A 36 36 0 0 0 76 76"
                  stroke={accent2}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  fill="none"
                />
                {!isTiny && <MotifGlyph motif={motif} color={accent1} cx={50} cy={26} scale={1.0} />}
              </>
            )}

            {archetype === 'tech-hex' && (
              <>
                <Polygon
                  points="50,11 84,30.5 84,69.5 50,89 16,69.5 16,30.5"
                  fill="none"
                  stroke={accent1}
                  strokeWidth={4.5}
                  strokeLinejoin="round"
                />
                <Polygon
                  points="50,18 78,34 78,66 50,82 22,66 22,34"
                  fill="none"
                  stroke={accent2}
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                  opacity={0.85}
                />
                {!isTiny && <MotifGlyph motif={motif} color={accent1} cx={50} cy={27} scale={0.88} />}
              </>
            )}

            {/* Physical catch-lid rim seam */}
            <Circle
              cx="50"
              cy="50"
              r="41.5"
              fill="none"
              stroke={textInk}
              strokeOpacity={0.14}
              strokeWidth={0.9}
            />

            {/* Lighting / finish sheen overlay */}
            <Circle cx="50" cy="50" r="46" fill={`url(#sheen_${uid})`} />
          </G>

          {/* Center neutral tag pill/label for high contrast */}
          {!isTiny && (
            <>
              {archetype === 'split-wave' && (
                <Rect
                  x="21"
                  y="33"
                  width="58"
                  height="21"
                  rx="10.5"
                  fill={shell}
                  stroke={accent1}
                  strokeWidth={1.6}
                />
              )}

              <SvgText
                x="50"
                y={
                  archetype === 'split-wave'
                    ? '47.5'
                    : archetype === 'equator-band'
                      ? '46.5'
                      : primaryLabel && !isCompact
                        ? '47'
                        : '54.5'
                }
                textAnchor="middle"
                fill={archetype === 'split-wave' ? textInk : centerTextColor}
                fontSize={tagFontSize}
                fontWeight="900"
                letterSpacing={0.5}
              >
                {tag}
              </SvgText>

              {primaryLabel && !isCompact && (
                <>
                  {archetype !== 'split-wave' && archetype !== 'equator-band' && archetype !== 'polar-cross' && (
                    <Rect
                      x="20"
                      y="52.5"
                      width="60"
                      height="12"
                      rx="6"
                      fill={pillColor}
                    />
                  )}
                  <SvgText
                    x="50"
                    y={
                      archetype === 'split-wave'
                        ? '71.5'
                        : archetype === 'equator-band'
                          ? '59.5'
                          : archetype === 'polar-cross'
                            ? '60.5'
                            : '61'
                    }
                    textAnchor="middle"
                    fill={
                      archetype === 'equator-band'
                        ? centerTextColor
                        : archetype === 'split-wave'
                          ? contrastOn(accent1)
                          : archetype === 'polar-cross'
                            ? contrastOn(shell)
                            : pillTextColor
                    }
                    fontSize={flvFontSize}
                    fontWeight="800"
                    letterSpacing={0.4}
                  >
                    {primaryLabel}
                  </SvgText>
                </>
              )}

              <StrengthDots
                strength={strength}
                activeColor={archetype === 'equator-band' ? accent2 : dotsActiveColor}
                inactiveColor={dotsInactiveColor}
                cy={
                  archetype === 'bold-ring' || archetype === 'polar-cross'
                    ? 72
                    : archetype === 'split-wave'
                      ? 84
                      : 78
                }
              />
            </>
          )}
        </Svg>
      </View>
    );
  }
);
