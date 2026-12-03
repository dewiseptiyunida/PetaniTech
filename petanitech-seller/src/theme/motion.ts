import { useEffect, useState } from 'react';
import { AccessibilityInfo, Easing } from 'react-native';

// ============================================================================
// In-Memory Cache for Reduced Motion
// Prevents first-frame opacity=0 flash when accessibility preference is active.
// ============================================================================

let cachedReducedMotion = false;

// Query synchronously or as early as module evaluation
AccessibilityInfo.isReduceMotionEnabled()
  .then((enabled) => {
    cachedReducedMotion = enabled;
  })
  .catch(() => {});

AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
  cachedReducedMotion = enabled;
});

// ============================================================================
// Petani Tech Seller Center — Motion Design System Tokens
// ============================================================================

export const motion = {
  duration: {
    instant: 0,
    fast: 150, // Micro-interactions, button presses, chips
    normal: 250, // Standard transitions, modals, toggles
    smooth: 320, // Content state switches, card transitions
    entrance: 380, // Screen element mounting, section reveals
    staggerDelay: 35, // Incremental delay between staggered items
  },
  distance: {
    subtle: 6, // Small badges, tags, subtle hints
    standard: 12, // Standard cards, list items, headers
    prominent: 20, // Hero sections, sheets, large modals
  },
  scale: {
    pressedButton: 0.975, // Buttons
    pressedCard: 0.985, // Large cards
    pressedIcon: 0.92, // Small icons, circular action buttons
    normal: 1,
  },
  easing: {
    easeOutCubic: Easing.out(Easing.cubic),
    easeInOutCubic: Easing.inOut(Easing.cubic),
    easeOutQuart: Easing.out(Easing.poly(4)),
    linear: Easing.linear,
    spring: {
      friction: 7,
      tension: 45,
    },
  },
  spring: {
    snappy: {
      tension: 120,
      friction: 8,
    },
    gentle: {
      tension: 80,
      friction: 7,
    },
    bouncy: {
      tension: 100,
      friction: 6,
    },
  },
} as const;

export type MotionDuration = keyof typeof motion.duration;
export type MotionDistance = keyof typeof motion.distance;
export type MotionScale = keyof typeof motion.scale;
export type MotionSpring = keyof typeof motion.spring;

// ============================================================================
// Stagger Delay Utility
// ============================================================================

/**
 * Calculates a bounded stagger entrance delay so large lists don't suffer
 * from unacceptably long entrance lag.
 */
export function getEntranceDelay(
  index: number,
  baseDelay = 80,
  step = motion.duration.staggerDelay,
  maxIndex = 6
): number {
  return baseDelay + Math.min(Math.max(0, index), maxIndex) * step;
}

// ============================================================================
// Synchronous Reduced Motion Helper
// ============================================================================

export function getReducedMotionSync(): boolean {
  return cachedReducedMotion;
}

// ============================================================================
// Hook: Detect System Reduced Motion Preference
// ============================================================================

export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(cachedReducedMotion);

  useEffect(() => {
    let isMounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        cachedReducedMotion = enabled;
        if (isMounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        cachedReducedMotion = enabled;
        if (isMounted) setReduceMotion(enabled);
      }
    );

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, []);

  return reduceMotion;
}
