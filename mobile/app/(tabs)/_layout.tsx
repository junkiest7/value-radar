import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColors } from '@/theme/colors';

export default function TabsLayout() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'web' ? 14 : 10);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { fontWeight: '900', fontSize: 18, letterSpacing: -0.3 },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
          justifyContent: 'center',
        },
        tabBarActiveTintColor: colors.emerald,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
          marginBottom: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Fikstür',
          headerTitle: 'Value Radar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="football-outline" size={size ?? 22} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="radar"
        options={{
          title: 'Value Radar',
          headerTitle: 'Günün Değerli Oranları',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pulse" size={size ?? 22} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ayarlar',
          headerTitle: 'Ayarlar & Kaynaklar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="options-outline" size={size ?? 22} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
