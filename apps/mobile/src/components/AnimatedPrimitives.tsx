import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface AnimatedProgressBarProps {
  percentage: number;
  color: string;
  trackColor: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smoothly animates horizontal progress fills using measured pixel widths
 * so transitions run natively on both Android and Web.
 */
export function AnimatedProgressBar({
  percentage,
  color,
  trackColor,
  height = 8,
  style,
}: AnimatedProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const [trackWidth, setTrackWidth] = useState(0);
  const ratio = useSharedValue(clamped / 100);

  useEffect(() => {
    ratio.value = withSpring(clamped / 100, {
      damping: 18,
      stiffness: 170,
      mass: 0.7,
    });
  }, [clamped, ratio]);

  const fillStyle = useAnimatedStyle(() => {
    if (trackWidth <= 0) {
      return { width: `${clamped}%` };
    }
    return {
      width: Math.max(clamped > 0 ? 4 : 0, ratio.value * trackWidth),
    };
  }, [trackWidth, clamped]);

  return (
    <Animated.View
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - trackWidth) > 0.5) {
          setTrackWidth(w);
        }
      }}
      style={[
        styles.track,
        { height, backgroundColor: trackColor, borderRadius: height / 2 },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: color, borderRadius: height / 2 },
          fillStyle,
        ]}
      />
    </Animated.View>
  );
}

interface ScalePressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}

/**
 * Tactile spring-animated pressable with subtle web hover lift.
 */
export function ScalePressable({
  children,
  style,
  scaleTo = 0.97,
  disabled,
  onPressIn,
  onPressOut,
  onHoverIn,
  onHoverOut,
  ...rest
}: ScalePressableProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Pressable
      disabled={disabled}
      onPressIn={(e) => {
        if (!disabled) {
          scale.value = withSpring(scaleTo, { damping: 16, stiffness: 320 });
          opacity.value = withTiming(0.9, { duration: 90 });
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, { damping: 14, stiffness: 260 });
        opacity.value = withTiming(1, { duration: 140 });
        onPressOut?.(e);
      }}
      onHoverIn={(e) => {
        if (!disabled) {
          scale.value = withSpring(1.012, { damping: 18, stiffness: 280 });
        }
        onHoverIn?.(e);
      }}
      onHoverOut={(e) => {
        scale.value = withSpring(1, { damping: 18, stiffness: 280 });
        onHoverOut?.(e);
      }}
      {...rest}
    >
      <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>
    </Pressable>
  );
}

interface FadeSlideInProps {
  children: React.ReactNode;
  delayMs?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Lightweight staggered entrance animation compatible with Android and Web.
 */
export function FadeSlideIn({
  children,
  delayMs = 0,
  offsetY = 10,
  style,
}: FadeSlideInProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(offsetY);

  useEffect(() => {
    opacity.value = withDelay(
      delayMs,
      withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })
    );
    translateY.value = withDelay(
      delayMs,
      withSpring(0, { damping: 20, stiffness: 190 })
    );
  }, [delayMs, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>
  );
}

interface PulsingDotProps {
  color: string;
  size?: number;
  active?: boolean;
}

/**
 * Subtle breathing status indicator for live streaks, today markers, and sync.
 */
export function PulsingDot({
  color,
  size = 7,
  active = true,
}: PulsingDotProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (!active) {
      scale.value = withTiming(1, { duration: 150 });
      opacity.value = withTiming(0.65, { duration: 150 });
      return;
    }

    scale.value = withRepeat(
      withSequence(
        withTiming(1.35, { duration: 950, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 950, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.45, { duration: 950, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 950, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [active, opacity, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
