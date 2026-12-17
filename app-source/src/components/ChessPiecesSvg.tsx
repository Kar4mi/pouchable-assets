import React from 'react';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { PieceColor, PieceType } from '../utils/chessEngine';

interface Props {
  type: PieceType;
  color: PieceColor;
  size: number;
}

/**
 * Crisp Staunton-style vector chess pieces on a 45x45 coordinate grid.
 * Replaces platform-inconsistent Unicode chess glyphs with sharp studio SVG artwork.
 */
export const ChessPieceSvg: React.FC<Props> = React.memo(({ type, color, size }) => {
  const isW = color === 'w';
  const fill = isW ? '#F8FAFC' : '#181C26';
  const stroke = isW ? '#1A202C' : '#0B0E14';
  const innerStroke = isW ? '#1A202C' : '#E2E8F0';
  const sw = 1.65;

  return (
    <Svg width={size} height={size} viewBox="0 0 45 45">
      {type === 'p' && (
        <Path
          d="M 22.5,9 C 19.8,9 17.6,11.2 17.6,13.9 C 17.6,15.5 18.4,17 19.6,17.9 C 16.9,19.4 15.1,22.3 15.1,25.6 C 15.1,27.8 16.1,29.7 17.6,31 C 14.3,32.2 11.8,35 11.2,38.5 L 33.8,38.5 C 33.2,35 30.7,32.2 27.4,31 C 28.9,29.7 29.9,27.8 29.9,25.6 C 29.9,22.3 28.1,19.4 25.4,17.9 C 26.6,17 27.4,15.5 27.4,13.9 C 27.4,11.2 25.2,9 22.5,9 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}

      {type === 'r' && (
        <G stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M 9,39 L 36,39 L 36,36 L 9,36 L 9,39 Z" fill={fill} />
          <Path d="M 12,36 L 12,32 L 33,32 L 33,36 L 12,36 Z" fill={fill} />
          <Path d="M 11,14 L 11,9 L 15,9 L 15,11 L 20,11 L 20,9 L 25,9 L 25,11 L 30,11 L 30,9 L 34,9 L 34,14" fill={fill} />
          <Path d="M 34,14 L 31,17 L 14,17 L 11,14" fill={fill} />
          <Path d="M 31,17 L 31,29.5 L 14,29.5 L 14,17" fill={fill} />
          <Path d="M 31,29.5 L 32.5,32 L 12.5,32 L 14,29.5" fill={fill} />
          <Path d="M 11,14 L 34,14" fill="none" stroke={innerStroke} strokeWidth={1.1} />
          {!isW && (
            <>
              <Line x1="14" y1="29.5" x2="31" y2="29.5" stroke={innerStroke} strokeWidth={1} />
              <Line x1="12" y1="35.5" x2="33" y2="35.5" stroke={innerStroke} strokeWidth={1} />
            </>
          )}
        </G>
      )}

      {type === 'n' && (
        <G stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill={fill} />
          <Path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill={fill} />
          <Circle cx="15" cy="15.5" r="1.2" fill={innerStroke} stroke="none" />
          <Path d="M 11,38.5 L 36,38.5" fill="none" stroke={innerStroke} strokeWidth={1.1} />
        </G>
      )}

      {type === 'b' && (
        <G stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M 9,36 C 12.39,35.03 19.11,36.43 22.5,34 C 25.89,36.43 32.61,35.03 36,36 C 36,36 37.65,36.54 39,38 C 38.32,38.97 37.35,38.99 36,38.5 C 32.61,37.53 25.89,38.96 22.5,37.5 C 19.11,38.96 12.39,37.53 9,38.5 C 7.646,38.99 6.677,38.97 6,38 C 7.354,36.06 9,36 9,36 Z" fill={fill} />
          <Path d="M 15,32 C 17.5,34.5 27.5,34.5 30,32 C 30.5,30.5 30,30 30,30 C 30,27.5 27.5,26 27.5,26 C 33,24.5 33.5,14.5 22.5,10.5 C 11.5,14.5 12,24.5 17.5,26 C 17.5,26 15,27.5 15,30 C 15,30 14.5,30.5 15,32 Z" fill={fill} />
          <Circle cx="22.5" cy="8" r="2.5" fill={fill} />
          <Path d="M 17.5,26 L 27.5,26 M 15,30 L 30,30 M 22.5,15.5 L 22.5,20.5 M 20,18 L 25,18" fill="none" stroke={innerStroke} strokeWidth={1.3} />
        </G>
      )}

      {type === 'q' && (
        <G stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <Circle cx="6" cy="12" r="2.2" fill={fill} />
          <Circle cx="14" cy="9" r="2.2" fill={fill} />
          <Circle cx="22.5" cy="8" r="2.2" fill={fill} />
          <Circle cx="31" cy="9" r="2.2" fill={fill} />
          <Circle cx="39" cy="12" r="2.2" fill={fill} />
          <Path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,13.5 L 31,25 L 30.7,10.9 L 25.5,24.5 L 22.5,10 L 19.5,24.5 L 14.3,10.9 L 14,25 L 6.5,13.5 L 9,26 Z" fill={fill} />
          <Path d="M 9,26 C 9,28 10.5,28 11.5,30 C 12.5,31.5 12.5,31 12,33.5 C 10.5,34.5 10.5,36 10.5,36 C 9,37.5 11,38.5 11,38.5 C 17.5,39.5 27.5,39.5 34,38.5 C 34,38.5 35.5,37.5 34,36 C 34,36 34.5,34.5 33,33.5 C 32.5,31 32.5,31.5 33.5,30 C 34.5,28 36,28 36,26 C 27.5,24.5 17.5,24.5 9,26 Z" fill={fill} />
          <Path d="M 11.5,30 C 15,29 30,29 33.5,30" fill="none" stroke={innerStroke} strokeWidth={1.1} />
          <Path d="M 12,33.5 C 18,32.5 27,32.5 33,33.5" fill="none" stroke={innerStroke} strokeWidth={1.1} />
        </G>
      )}

      {type === 'k' && (
        <G stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M 22.5,11.63 L 22.5,6" fill="none" stroke={innerStroke} strokeWidth={1.8} />
          <Path d="M 20,8 L 25,8" fill="none" stroke={innerStroke} strokeWidth={1.8} />
          <Path d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25" fill={fill} />
          <Path d="M 11.5,37 C 17,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 19,16 9.5,13 6.5,19.5 C 3.5,25.5 11.5,29.5 11.5,29.5 L 11.5,37 Z" fill={fill} />
          <Path d="M 11.5,30 C 17,27 27,27 32.5,30" fill="none" stroke={innerStroke} strokeWidth={1.2} />
          <Path d="M 11.5,33.5 C 17,30.5 27,30.5 32.5,33.5" fill="none" stroke={innerStroke} strokeWidth={1.2} />
          <Path d="M 11.5,37 C 17,34 27,34 32.5,37" fill="none" stroke={innerStroke} strokeWidth={1.2} />
        </G>
      )}
      {!isW && type === 'p' && (
        <Rect x="13" y="36.2" width="19" height="1.2" rx="0.6" fill={innerStroke} opacity={0.45} />
      )}
    </Svg>
  );
});
