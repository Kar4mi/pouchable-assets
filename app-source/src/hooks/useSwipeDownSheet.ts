import { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
} from 'react-native';
import { hapticSelection } from '../utils/haptics';

/**
 * Provides effortless swipe-down-to-dismiss behavior for Modal bottom sheets.
 * - Dragging down on the grabber/header or non-scrolling sheet area moves the sheet smoothly.
 * - Never captures short taps (so buttons inside the header remain responsive).
 * - Optional `handleScrollEndDrag` lets a scrolled-to-top ScrollView/FlatList dismiss on overscroll pull-down.
 */
export function useSwipeDownSheet(visible: boolean, onClose: () => void) {
  const translateY = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      closingRef.current = false;
      translateY.setValue(0);
    }
  }, [visible, translateY]);

  const dismissWithAnimation = useRef(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    hapticSelection();
    Animated.timing(translateY, {
      toValue: 520,
      duration: 170,
      useNativeDriver: true,
    }).start(() => {
      translateY.setValue(0);
      closingRef.current = false;
      onCloseRef.current();
    });
  }).current;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, g) =>
          g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.15,
        onPanResponderMove: (_evt, g) => {
          if (g.dy > 0) {
            translateY.setValue(g.dy);
          }
        },
        onPanResponderRelease: (_evt, g) => {
          if (g.dy > 65 || g.vy > 0.45) {
            dismissWithAnimation();
          } else {
            Animated.spring(translateY, {
              toValue: 0,
              damping: 22,
              stiffness: 280,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateY, {
            toValue: 0,
            damping: 22,
            stiffness: 280,
            useNativeDriver: true,
          }).start();
        },
      }),
    [translateY, dismissWithAnimation]
  );

  const handleScrollEndDrag = useMemo(
    () => (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (e.nativeEvent.contentOffset.y < -48) {
        dismissWithAnimation();
      }
    },
    [dismissWithAnimation]
  );

  return {
    sheetAnimatedStyle: { transform: [{ translateY }] },
    dragHandlers: panResponder.panHandlers,
    handleScrollEndDrag,
  };
}
