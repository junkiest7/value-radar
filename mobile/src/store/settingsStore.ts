import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ReferenceMode } from '@/types/shared';

export type ThemeMode = 'dark' | 'light';

export function detectDefaultApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  // Web / iOS PWA: Render veya kendi sunucusundan tek URL ile sunuluyorsa ayni origin'i kullan
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    const port = window.location.port;
    const isExpoDevPort = port === '8081' || port === '19006' || port === '8082';
    if (!isExpoDevPort) {
      return window.location.origin.replace(/\/+$/, '');
    }
    return `http://${window.location.hostname || 'localhost'}:4100`;
  }

  // Expo Go LAN/tunnel gelistirme makinesi IP'sini otomatik yakala
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoClient?: { hostUri?: string } } } })
      .manifest2?.extra?.expoClient?.hostUri;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.includes('exp.direct')) {
      return `http://${host}:4100`;
    }
  }

  const extraUrl = Constants.expoConfig?.extra?.apiUrl as string | undefined;
  return (extraUrl ?? 'http://localhost:4100').replace(/\/+$/, '');
}

interface SettingsState {
  reference: ReferenceMode;
  themeMode: ThemeMode;
  setReference: (r: ReferenceMode) => void;
  setThemeMode: (mode: ThemeMode) => void;
  getEffectiveApiUrl: () => string;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      reference: 'europeAvg',
      themeMode: 'dark',
      setReference: (reference) => set({ reference }),
      setThemeMode: (themeMode) => set({ themeMode }),
      getEffectiveApiUrl: () => detectDefaultApiUrl(),
    }),
    {
      name: 'value-radar-settings-v2',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
