import React, { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';

/**
 * Smoothly interpolates numeric values using cubic ease-out on rAF.
 * Interrupt-safe: rapid stock taps seamlessly continue from the mid-flight value.
 */
export default function AnimatedNumber({
  value = 0,
  format = (n) => Math.round(n).toLocaleString(),
  duration = 420,
  animateOnMount = true,
  style,
}) {
  const target = Number(value) || 0;
  const initial = animateOnMount ? 0 : target;

  const [displayValue, setDisplayValue] = useState(initial);
  const currentRef = useRef(initial);
  const frameRef = useRef(null);

  useEffect(() => {
    const startValue = currentRef.current;
    const delta = target - startValue;

    if (Math.abs(delta) < 0.01) {
      currentRef.current = target;
      setDisplayValue(target);
      return;
    }

    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
    }

    const startTime = Date.now();

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Cubic ease-out for crisp, weighted settle
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + delta * eased;

      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplayValue(target);
        frameRef.current = null;
      }
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [target, duration]);

  return <Text style={style}>{format(displayValue)}</Text>;
}
