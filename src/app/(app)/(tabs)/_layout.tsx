// Bottom tab bar for signed-in users: Home, Money, Nemo (chat), Settings.
// Custom floating pill bar (Stitch style): white rounded bar, dark active tab.
import { useEffect, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Image, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, fonts, radius, space } from '../../../lib/theme';

// Structural type for the props expo-router passes to a custom tabBar
// ({ state, descriptors, emitter, navigateToTab, insets }).
interface PillTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string; params?: object }[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        tabBarAccessibilityLabel?: string;
        tabBarIcon?: (props: { focused: boolean; color: string; size: number }) => React.ReactNode;
      };
    }
  >;
  emitter: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
  insets: { bottom: number };
}

function PillTabBar({ state, descriptors, emitter, navigateToTab, insets }: PillTabBarProps) {
  const barOffset = Math.max(insets.bottom, 12) + 4;
  // Frosted fade behind the bar: blur + a scrim that deepens toward the bottom edge
  const frostHeight = barOffset + 62 + 2; // fade starts 2px above the bar

  // Hide the whole bar (and its frost) while the keyboard is up.
  // NB: keep it MOUNTED but invisible — unmounting views mid-keyboard-animation
  // can drop the IME's focused input on Android.
  const [kbOpen, setKbOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKbOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKbOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const hidden = kbOpen ? styles.hidden : null;

  return (
    <>
      <View style={[styles.frost, { height: frostHeight }, hidden]} pointerEvents="none">
        <BlurView intensity={45} tint="light" style={StyleSheet.absoluteFill} />
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="frostfade" x1="0" y1="0" x2="0" y2="1">
              {/* exponential-ish ramp: barely there up top, dense at the bottom edge */}
              <Stop offset="0" stopColor={colors.bg} stopOpacity={0} />
              <Stop offset="0.25" stopColor={colors.bg} stopOpacity={0.04} />
              <Stop offset="0.45" stopColor={colors.bg} stopOpacity={0.12} />
              <Stop offset="0.6" stopColor={colors.bg} stopOpacity={0.28} />
              <Stop offset="0.75" stopColor={colors.bg} stopOpacity={0.55} />
              <Stop offset="0.88" stopColor={colors.bg} stopOpacity={0.8} />
              <Stop offset="1" stopColor={colors.bg} stopOpacity={0.97} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#frostfade)" />
        </Svg>
      </View>
      <View
        style={[styles.bar, { bottom: barOffset }, hidden]}
        pointerEvents={kbOpen ? 'none' : 'auto'}
      >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const label =
          typeof options.title === 'string' ? options.title : route.name;

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            onPress={onPress}
            style={[styles.item, focused && styles.itemActive]}
          >
            {options.tabBarIcon?.({
              focused,
              color: focused ? colors.card : colors.muted,
              size: 21,
            })}
            <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
      </View>
    </>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{ headerShown: false }}
      screenListeners={{
        tabPress: () => Haptics.selectionAsync(),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="money"
        options={{
          title: 'Money',
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="nemo"
        options={{
          title: 'Nemo',
          tabBarIcon: ({ focused }) => (
            <Image
              source={focused ? require('../../../assets/nemo.png') : require('../../../assets/nemo-grey.png')}
              style={styles.nemoIcon}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Ionicons name="settings" size={size} color={color as string} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  frost: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  bar: {
    position: 'absolute',
    left: space.margin,
    right: space.margin,
    height: 62,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xs,
    elevation: 12,
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    paddingVertical: 6,
    gap: 2,
  },
  itemActive: { backgroundColor: colors.text },
  nemoIcon: { width: 24, height: 24, borderRadius: 12 },
  label: { fontFamily: fonts.label, fontSize: 11, letterSpacing: 0.2, color: colors.muted },
  labelActive: { color: colors.card },
});
