import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Tabs } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '@/theme/colors';

interface TabRoute {
  key: string;
  name: string;
}

interface CustomTabBarProps {
  state: {
    index: number;
    routes: TabRoute[];
  };
  navigateToTab: (routeKey: string) => void;
  insets: {
    bottom: number;
  };
}

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
    accent?: 'coral';
  }
> = {
  index: {
    label: 'Fikstür',
    icon: 'football-outline',
    activeIcon: 'football',
  },
  radar: {
    label: 'Value Radar',
    icon: 'pulse-outline',
    activeIcon: 'pulse',
  },
  dropping: {
    label: 'Düşenler',
    icon: 'trending-down-outline',
    activeIcon: 'trending-down',
    accent: 'coral',
  },
  settings: {
    label: 'Ayarlar',
    icon: 'options-outline',
    activeIcon: 'options',
  },
};

function CustomTabBar({ state, navigateToTab, insets }: CustomTabBarProps) {
  const colors = useThemeColors();
  const nativeBottom = Math.max(insets.bottom, 12);

  return (
    <View
      nativeID="vr-bottom-tab-bar"
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: Platform.OS === 'web' ? 14 : nativeBottom,
        },
      ]}
    >
      {state.routes.map((route, idx) => {
        const cfg = TAB_CONFIG[route.name];
        if (!cfg) return null;
        const focused = state.index === idx;
        const activeColor = cfg.accent === 'coral' ? colors.coral : colors.emerald;
        const tint = focused ? activeColor : colors.textMuted;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              if (!focused) {
                navigateToTab(route.key);
              }
            }}
            style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.7 }]}
          >
            <View
              style={[
                styles.activeIndicator,
                focused && { backgroundColor: activeColor },
              ]}
            />
            <Ionicons
              name={focused ? cfg.activeIcon : cfg.icon}
              size={21}
              color={tint}
            />
            <Text
              style={[
                styles.tabLabel,
                { color: tint, fontWeight: focused ? '800' : '600' },
              ]}
              numberOfLines={1}
            >
              {cfg.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const colors = useThemeColors();

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { fontWeight: '900', fontSize: 18, letterSpacing: -0.3 },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Fikstür',
          headerTitle: 'Value Radar',
        }}
      />
      <Tabs.Screen
        name="radar"
        options={{
          title: 'Value Radar',
          headerTitle: 'Value Radar',
        }}
      />
      <Tabs.Screen
        name="dropping"
        options={{
          title: 'Düşenler',
          headerTitle: 'Avrupa Oran Düşüşleri',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ayarlar',
          headerTitle: 'Ayarlar & Kaynaklar',
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: 1,
    paddingTop: 0,
    width: '100%',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 9,
    paddingBottom: 4,
    paddingHorizontal: 2,
    gap: 4,
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  tabLabel: {
    fontSize: 10.5,
    lineHeight: 14,
    textAlign: 'center',
  },
});
