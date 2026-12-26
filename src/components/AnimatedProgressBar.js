import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, Easing, StyleSheet } from 'react-native';

/**
 * GPU-accelerated horizontal progress bar using `translateX` (`useNativeDriver: true`).
 * Measures its track once via `onLayout` and slides smoothly on load & value changes.
 */
export default function AnimatedProgressBar({
  percent = 0,
  color = '#F5B014',
  trackStyle,
  fillStyle,
  duration = 460,
  children,
}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const [trackWidth, setTrackWidth] = useState(0);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (trackWidth <= 0) return;

    if (!hasAnimated.current) {
      hasAnimated.current = true;
      progressAnim.setValue(0);
    }

    Animated.timing(progressAnim, {
      toValue: clamped / 100,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [clamped, trackWidth, duration, progressAnim]);

  const handleLayout = (e) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - trackWidth) > 0.5) {
      setTrackWidth(w);
    }
  };

  const translateX =
    trackWidth > 0
      ? progressAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [-trackWidth, 0],
        })
      : 0;

  return (
    <View style={[styles.track, trackStyle]} onLayout={handleLayout}>
      {trackWidth > 0 ? (
        <Animated.View
          style={[
            styles.fill,
            fillStyle,
            {
              width: trackWidth,
              backgroundColor: color,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    overflow: 'hidden',
    position: 'relative',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
