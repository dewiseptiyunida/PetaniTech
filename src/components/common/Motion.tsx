import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Animated,
  StyleProp,
  ViewStyle,
  StyleSheet,
  TouchableOpacity,
  TouchableOpacityProps,
} from 'react-native';
import {
  NavigationContext,
  NavigationContainerRefContext,
} from '@react-navigation/native';
import { motion, useReducedMotion } from '@/theme/motion';

// ============================================================================
// Safe Hook: Screen Focus State
// Returns true when screen is in foreground. Safely degrades to true if rendered
// outside a NavigationContainer context (e.g. headless modals or standalone tests).
// ============================================================================

function useSafeIsFocused(): boolean {
  const nav = React.useContext(NavigationContext);
  const root = React.useContext(NavigationContainerRefContext);
  const navigation = (nav ?? root) as
    | {
        isFocused?: () => boolean;
        addListener?: (event: string, callback: () => void) => () => void;
      }
    | undefined;

  const [isFocused, setIsFocused] = useState<boolean>(() => {
    return navigation && typeof navigation.isFocused === 'function'
      ? navigation.isFocused()
      : true;
  });

  useEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') {
      return;
    }

    const unsubFocus = navigation.addListener('focus', () => {
      setIsFocused(true);
    });

    const unsubBlur = navigation.addListener('blur', () => {
      setIsFocused(false);
    });

    return () => {
      unsubFocus?.();
      unsubBlur?.();
    };
  }, [navigation]);

  return isFocused;
}

// ============================================================================
// Component: FadeInUp
// Reusable entrance animation: subtle opacity fade + upward slide
// Backward compatible with full support for triggerKey and screen focus re-entry.
// ============================================================================

export interface FadeInUpProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
  /**
   * If true, re-triggers the entrance animation whenever the parent screen
   * regains focus from a blurred state.
   */
  animateOnFocus?: boolean;
  /**
   * Optional key to programmatically trigger re-animation (e.g. active tab change).
   */
  triggerKey?: any;
}

export const FadeInUp: React.FC<FadeInUpProps> = ({
  children,
  delay = 0,
  duration = motion.duration.smooth,
  distance = motion.distance.standard,
  style,
  animateOnFocus = false,
  triggerKey,
}) => {
  const isReduced = useReducedMotion();
  const isFocused = useSafeIsFocused();

  const [opacity] = useState(() => new Animated.Value(isReduced ? 1 : 0));
  const [translateY] = useState(
    () => new Animated.Value(isReduced ? 0 : distance)
  );

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const hasMountedRef = useRef(false);
  const prevFocusedRef = useRef(isFocused);

  const playAnimation = useCallback(
    (targetDelay: number) => {
      if (isReduced) {
        opacity.setValue(1);
        translateY.setValue(0);
        return;
      }

      if (timerRef.current) clearTimeout(timerRef.current);
      if (animRef.current) animRef.current.stop();

      opacity.setValue(0);
      translateY.setValue(distance);

      timerRef.current = setTimeout(() => {
        animRef.current = Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration,
            easing: motion.easing.easeOutCubic,
            useNativeDriver: true,
          }),
          Animated.timing(translateY, {
            toValue: 0,
            duration,
            easing: motion.easing.easeOutCubic,
            useNativeDriver: true,
          }),
        ]);
        animRef.current.start();
      }, targetDelay);
    },
    [isReduced, distance, duration, opacity, translateY]
  );

  // Mount & triggerKey effect
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (!animateOnFocus || isFocused) {
        playAnimation(delay);
      }
    } else {
      // Explicit trigger key change
      playAnimation(delay);
    }
  }, [triggerKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Screen Focus Re-entry effect
  useEffect(() => {
    if (!animateOnFocus) return;

    const wasFocused = prevFocusedRef.current;
    prevFocusedRef.current = isFocused;

    if (!wasFocused && isFocused) {
      playAnimation(delay);
    }
  }, [isFocused, animateOnFocus, playAnimation, delay]);

  // Reduced motion dynamic sync
  useEffect(() => {
    if (isReduced) {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (animRef.current) animRef.current.stop();
      opacity.setValue(1);
      translateY.setValue(0);
    }
  }, [isReduced, opacity, translateY]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (animRef.current) animRef.current.stop();
    };
  }, []);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

// ============================================================================
// Layout Style Keys
// Separated so that outer TouchableOpacity retains layout/flex constraints
// without collapsing when callers pass layout styles in `style`.
// ============================================================================

const LAYOUT_STYLE_KEYS = new Set([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'position',
  'top',
  'bottom',
  'left',
  'right',
  'zIndex',
  'width',
  'height',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
]);

// ============================================================================
// Component: PressableScale
// Button / Card wrapper with subtle tactile spring compression feedback
// ============================================================================

export interface PressableScaleProps extends TouchableOpacityProps {
  pressedScale?: number;
  containerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export const PressableScale: React.FC<PressableScaleProps> = ({
  children,
  pressedScale = motion.scale.pressedButton,
  containerStyle,
  style,
  onPressIn,
  onPressOut,
  disabled,
  activeOpacity = 0.88,
  ...props
}) => {
  const isReduced = useReducedMotion();
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (disabled || isReduced) {
      if (animRef.current) animRef.current.stop();
      scaleAnim.setValue(1);
    }
  }, [disabled, isReduced, scaleAnim]);

  useEffect(() => {
    return () => {
      if (animRef.current) animRef.current.stop();
    };
  }, []);

  const handlePressIn = (e: any) => {
    if (!disabled && !isReduced) {
      if (animRef.current) animRef.current.stop();
      animRef.current = Animated.spring(scaleAnim, {
        toValue: pressedScale,
        tension: motion.spring.snappy.tension,
        friction: motion.spring.snappy.friction,
        useNativeDriver: true,
      });
      animRef.current.start();
    }
    onPressIn?.(e);
  };

  const handlePressOut = (e: any) => {
    if (!disabled && !isReduced) {
      if (animRef.current) animRef.current.stop();
      animRef.current = Animated.spring(scaleAnim, {
        toValue: motion.scale.normal,
        tension: motion.spring.gentle.tension,
        friction: motion.spring.gentle.friction,
        useNativeDriver: true,
      });
      animRef.current.start();
    }
    onPressOut?.(e);
  };

  // Safely forward layout constraints to the outer TouchableOpacity
  const flattenedStyle = StyleSheet.flatten(style) as
    | Record<string, any>
    | undefined;
  const extractedLayout: ViewStyle = {};
  if (flattenedStyle) {
    for (const key of Object.keys(flattenedStyle)) {
      if (LAYOUT_STYLE_KEYS.has(key)) {
        (extractedLayout as any)[key] = flattenedStyle[key];
      }
    }
  }

  return (
    <TouchableOpacity
      {...props}
      style={[extractedLayout, containerStyle]}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      activeOpacity={activeOpacity}
    >
      <Animated.View style={[style, { transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
};

// ============================================================================
// Component: StaggerContainer
// Wraps a group of elements and animates them with incremental delays.
// ============================================================================

export interface StaggerContainerProps {
  children: React.ReactNode;
  baseDelay?: number;
  staggerStep?: number;
  distance?: number;
  duration?: number;
  maxItems?: number;
  animateOnFocus?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const StaggerContainer: React.FC<StaggerContainerProps> = ({
  children,
  baseDelay = 80,
  staggerStep = motion.duration.staggerDelay,
  distance = motion.distance.standard,
  duration = motion.duration.entrance,
  maxItems = 8,
  animateOnFocus = false,
  style,
}) => {
  const childArray = React.Children.toArray(children);

  return (
    <Animated.View style={style}>
      {childArray.map((child, index) => {
        const delay = baseDelay + Math.min(index, maxItems) * staggerStep;
        if (!React.isValidElement(child)) {
          return child;
        }

        if (child.type === FadeInUp) {
          const typedChild = child as React.ReactElement<FadeInUpProps>;
          return React.cloneElement(typedChild, {
            delay: typedChild.props.delay ?? delay,
            distance: typedChild.props.distance ?? distance,
            duration: typedChild.props.duration ?? duration,
            animateOnFocus:
              typedChild.props.animateOnFocus ?? animateOnFocus,
          });
        }

        return (
          <FadeInUp
            key={child.key ?? index}
            delay={delay}
            distance={distance}
            duration={duration}
            animateOnFocus={animateOnFocus}
          >
            {child}
          </FadeInUp>
        );
      })}
    </Animated.View>
  );
};
