import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import {
  BottomTabBar,
  BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  UserRound,
  Wallet,
} from 'lucide-react-native';
import { DashboardScreen } from '@/screens/dashboard';
import { ProductsScreen } from '@/screens/products';
import { OrdersScreen } from '@/screens/orders';
import { InventoryScreen, PromotionsScreen } from '@/screens/store';
import { FinanceScreen, AnalyticsScreen } from '@/screens/reports';
import { ProfileScreen } from '@/screens/profile';
import { InvoicesScreen } from '@/screens/invoices';
import { ChatListScreen, ChatRoomScreen } from '@/screens/chat';
import { MainTabParamList } from '@/navigation/types';
import { useOrderStore } from '@/store/useOrderStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { motion, useReducedMotion } from '@/theme/motion';
import { BOTTOM_TAB_HEIGHT } from './hooks';

const Tab = createBottomTabNavigator<MainTabParamList>();

const hiddenTabOption = {
  tabBarButton: () => null,
  tabBarItemStyle: { display: 'none' as const },
  tabBarStyle: { display: 'none' as const },
};

// ============================================================================
// Internal Component: AnimatedTabIcon
// Renders the icon inside a spring-animated soft bubble active pill indicator
// ============================================================================

interface AnimatedTabIconProps {
  focused: boolean;
  color: string;
  size: number;
  icon: React.ComponentType<{ color: string; size: number; strokeWidth: number }>;
  isDark: boolean;
  activeColor: string;
  activeBgColor: string;
}

const AnimatedTabIcon: React.FC<AnimatedTabIconProps> = ({
  focused,
  color,
  size: _size,
  icon: IconComponent,
  isDark,
  activeColor,
  activeBgColor: _activeBgColor,
}) => {
  const isReduced = useReducedMotion();
  const [animValue] = useState(() => new Animated.Value(focused ? 1 : 0));
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isReduced) {
      animValue.setValue(focused ? 1 : 0);
      return;
    }

    if (animRef.current) animRef.current.stop();

    animRef.current = Animated.spring(animValue, {
      toValue: focused ? 1 : 0,
      tension: motion.spring.snappy.tension,
      friction: motion.spring.snappy.friction,
      useNativeDriver: true,
    });
    animRef.current.start();

    return () => {
      if (animRef.current) animRef.current.stop();
    };
  }, [focused, isReduced, animValue]);

  const pillScale = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 1],
  });

  const pillOpacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const iconScale = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.08],
  });

  return (
    <View style={styles.iconContainer}>
      {/* Animated Liquid Glass Active Circle Indicator (Bulat Sempurna) */}
      <Animated.View
        style={[
          styles.activePill,
          {
            borderColor: isDark
              ? 'rgba(209, 245, 232, 0.50)'
              : 'rgba(64, 145, 108, 0.32)',
            opacity: pillOpacity,
            transform: [{ scale: pillScale }],
          },
        ]}
      >
        {/* Soft Sage Mint Liquid Glass Glow */}
        <LinearGradient
          colors={
            isDark
              ? [
                  'rgba(98, 157, 112, 0.42)',
                  'rgba(69, 127, 83, 0.28)',
                  'rgba(26, 68, 45, 0.35)',
                ]
              : [
                  'rgba(209, 245, 232, 0.78)',
                  'rgba(185, 235, 210, 0.60)',
                  'rgba(160, 220, 188, 0.45)',
                ]
          }
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Specular curved gloss highlight on top dome of the glass circle */}
        <View
          style={[
            styles.pillTopSheen,
            {
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.50)'
                : 'rgba(255, 255, 255, 0.95)',
            },
          ]}
        />
      </Animated.View>

      {/* Animated Lucide Icon with dynamic stroke and scale */}
      <Animated.View style={{ transform: [{ scale: iconScale }] }}>
        <IconComponent
          color={focused ? activeColor : color}
          size={focused ? 22 : 21}
          strokeWidth={focused ? 2.3 : 1.85}
        />
      </Animated.View>
    </View>
  );
};

// ============================================================================
// Internal Component: AnimatedTabLabel
// Smoothly animates opacity and subtle translateY for the active tab label
// ============================================================================

interface AnimatedTabLabelProps {
  label: string;
  focused: boolean;
  activeColor: string;
  inactiveColor: string;
}

const AnimatedTabLabel: React.FC<AnimatedTabLabelProps> = ({
  label,
  focused,
  activeColor,
  inactiveColor,
}) => {
  const isReduced = useReducedMotion();
  const [animValue] = useState(() => new Animated.Value(focused ? 1 : 0));
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isReduced) {
      animValue.setValue(focused ? 1 : 0);
      return;
    }

    if (animRef.current) animRef.current.stop();

    animRef.current = Animated.timing(animValue, {
      toValue: focused ? 1 : 0,
      duration: motion.duration.fast,
      easing: motion.easing.easeOutCubic,
      useNativeDriver: true,
    });
    animRef.current.start();

    return () => {
      if (animRef.current) animRef.current.stop();
    };
  }, [focused, isReduced, animValue]);

  const opacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.72, 1],
  });

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [1.2, 0],
  });

  return (
    <Animated.View
      style={[
        styles.labelContainer,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <Animated.Text
        style={[
          styles.tabLabelText,
          {
            color: focused ? activeColor : inactiveColor,
            fontFamily: focused
              ? typography.fontFamily.bold
              : typography.fontFamily.semibold,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Animated.Text>
    </Animated.View>
  );
};

// ============================================================================
// Main Export: BottomTabNavigator
// ============================================================================

export function BottomTabNavigator() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const orders = useOrderStore((state) => state.orders);
  const pendingOrdersCount = orders.filter((o) => o.status === 'Diproses').length;

  const tabBottom =
    Platform.OS === 'ios'
      ? Math.max(insets.bottom, 14)
      : insets.bottom > 0
        ? insets.bottom + 8
        : 14;

  const renderFloatingTabBar = (props: BottomTabBarProps) => {
    const focusedRoute = props.state.routes[props.state.index];
    const focusedOptions = props.descriptors[focusedRoute.key]?.options;
    const flatStyle = StyleSheet.flatten(focusedOptions?.tabBarStyle);
    if (flatStyle && 'display' in flatStyle && flatStyle.display === 'none') {
      return null;
    }

    return (
      <View
        pointerEvents="box-none"
        style={[styles.floatingDockOuter, { bottom: tabBottom }]}
      >
        <View
          style={[
            styles.floatingDockShadow,
            {
              shadowColor: isDark ? '#000000' : '#2D6A4F',
              shadowOpacity: isDark ? 0.4 : 0.09,
            },
          ]}
        >
          <View
            style={[
              styles.floatingDockPill,
              {
                borderColor: isDark
                  ? 'rgba(209, 245, 232, 0.28)'
                  : 'rgba(255, 255, 255, 0.88)',
              },
            ]}
          >
            <BottomTabBar
              {...props}
              insets={{ ...props.insets, bottom: 0 }}
              style={styles.innerTabBar}
            />
          </View>
        </View>
      </View>
    );
  };

  return (
    <Tab.Navigator
      initialRouteName="Dashboard"
      backBehavior="history"
      tabBar={renderFloatingTabBar}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.navActive,
        tabBarInactiveTintColor: colors.navInactive,
        tabBarBackground: () => (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.tabBarBackgroundWrapper]}>
            {/* Native / Web Frosted Blur Backdrop */}
            <BlurView
              intensity={Platform.OS === 'ios' ? 75 : 85}
              tint={isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />

            {/* Translucent Milky Frosted Glass Dock Gradient */}
            <LinearGradient
              colors={
                isDark
                  ? [
                      'rgba(20, 50, 32, 0.82)',
                      'rgba(12, 34, 22, 0.86)',
                      'rgba(8, 22, 14, 0.90)',
                    ]
                  : [
                      'rgba(255, 255, 255, 0.84)',
                      'rgba(240, 248, 243, 0.78)',
                      'rgba(232, 244, 236, 0.72)',
                    ]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />

            {/* Specular Top Border Sheen (Garis Kilau Kaca) */}
            <View
              pointerEvents="none"
              style={[
                styles.tabTopGlassSheen,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.35)'
                    : 'rgba(255, 255, 255, 0.95)',
                },
              ]}
            />

            {/* Subtle Inner Glass Glow */}
            <View
              style={[
                styles.glassInnerBorder,
                {
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(255, 255, 255, 0.60)',
                },
              ]}
              pointerEvents="none"
            />
          </View>
        ),
        tabBarItemStyle: {
          paddingVertical: 2,
          justifyContent: 'center',
          alignItems: 'center',
        },
        tabBarStyle: {
          position: 'relative',
          height: BOTTOM_TAB_HEIGHT,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          borderWidth: 0,
          paddingTop: 5,
          paddingBottom: 5,
          elevation: 0,
          shadowOpacity: 0,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <AnimatedTabLabel
              label="Beranda"
              focused={focused}
              activeColor={colors.navActive}
              inactiveColor={colors.navInactive}
            />
          ),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon
              focused={focused}
              color={color}
              size={size}
              icon={LayoutDashboard}
              isDark={isDark}
              activeColor={colors.navActive}
              activeBgColor={colors.navActiveBg}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Products"
        component={ProductsScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <AnimatedTabLabel
              label="Produk"
              focused={focused}
              activeColor={colors.navActive}
              inactiveColor={colors.navInactive}
            />
          ),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon
              focused={focused}
              color={color}
              size={size}
              icon={Package}
              isDark={isDark}
              activeColor={colors.navActive}
              activeBgColor={colors.navActiveBg}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Orders"
        component={OrdersScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <AnimatedTabLabel
              label="Pesanan"
              focused={focused}
              activeColor={colors.navActive}
              inactiveColor={colors.navInactive}
            />
          ),
          tabBarBadge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: '#EF4444',
            color: '#FFFFFF',
            fontSize: 9.5,
            fontWeight: '700',
            fontFamily: typography.fontFamily.bold,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            lineHeight: 15,
            top: 2,
            right: -2,
          },
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon
              focused={focused}
              color={color}
              size={size}
              icon={ShoppingBag}
              isDark={isDark}
              activeColor={colors.navActive}
              activeBgColor={colors.navActiveBg}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Finance"
        component={FinanceScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <AnimatedTabLabel
              label="Keuangan"
              focused={focused}
              activeColor={colors.navActive}
              inactiveColor={colors.navInactive}
            />
          ),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon
              focused={focused}
              color={color}
              size={size}
              icon={Wallet}
              isDark={isDark}
              activeColor={colors.navActive}
              activeBgColor={colors.navActiveBg}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: ({ focused }) => (
            <AnimatedTabLabel
              label="Profil"
              focused={focused}
              activeColor={colors.navActive}
              inactiveColor={colors.navInactive}
            />
          ),
          tabBarIcon: ({ color, size, focused }) => (
            <AnimatedTabIcon
              focused={focused}
              color={color}
              size={size}
              icon={UserRound}
              isDark={isDark}
              activeColor={colors.navActive}
              activeBgColor={colors.navActiveBg}
            />
          ),
        }}
      />

      {/* Rute Sekunder Toko & Laporan (Diakses via Quick Menu Dashboard) */}
      <Tab.Screen name="Inventory" component={InventoryScreen} options={hiddenTabOption} />
      <Tab.Screen name="Promotions" component={PromotionsScreen} options={hiddenTabOption} />
      <Tab.Screen name="Analytics" component={AnalyticsScreen} options={hiddenTabOption} />
      <Tab.Screen name="Invoices" component={InvoicesScreen} options={hiddenTabOption} />
      <Tab.Screen name="ChatList" component={ChatListScreen} options={hiddenTabOption} />
      <Tab.Screen name="ChatRoom" component={ChatRoomScreen} options={hiddenTabOption} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  floatingDockOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 50,
  },
  floatingDockShadow: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 36,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 10,
  },
  floatingDockPill: {
    width: '100%',
    borderRadius: 36,
    borderWidth: 1.2,
    overflow: 'hidden',
  },
  innerTabBar: {
    width: '100%',
    height: BOTTOM_TAB_HEIGHT,
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  iconContainer: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 0,
  },
  activePill: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#40916C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.20,
    shadowRadius: 6,
    elevation: 3,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapperActive: {
    borderWidth: 1,
  },
  labelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  tabLabelText: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.15,
    textAlign: 'center',
    lineHeight: 12,
  },
  tabTopGlassSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
  },
  tabBarBackgroundWrapper: {
    borderRadius: 36,
    overflow: 'hidden',
  },
  glassInnerBorder: {
    borderRadius: 36,
    borderWidth: 1,
  },
  pillTopSheen: {
    position: 'absolute',
    top: 2.5,
    width: 18,
    height: 2,
    borderRadius: 2,
    alignSelf: 'center',
  },
});
