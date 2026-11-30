import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { COLORS } from '@/theme/colors';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.bg },
        headerTintColor: COLORS.textPrimary,
        headerTitleStyle: { fontWeight: '900', fontSize: 18, letterSpacing: -0.3 },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 84,
          paddingTop: 6,
        },
        tabBarActiveTintColor: COLORS.emerald,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Fikstür',
          headerTitle: 'Value Radar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="football-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="radar"
        options={{
          title: 'Value Radar',
          headerTitle: 'Günün Değerli Oranları',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pulse" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ayarlar',
          headerTitle: 'Ayarlar & Kaynaklar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="options-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
