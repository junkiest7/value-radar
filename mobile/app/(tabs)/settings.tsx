import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { fetchSystemStatus } from '@/api/client';
import { detectDefaultApiUrl, useSettingsStore } from '@/store/settingsStore';
import { COLORS } from '@/theme/colors';
import type { ReferenceMode } from '@/types/shared';
import { formatRelativeSync } from '@/utils/format';

const EDGE_OPTIONS = [3, 5, 8, 10, 15, 20];
const BANKROLL_OPTIONS = [2500, 5000, 10000, 25000, 50000];
const REFERENCE_OPTIONS: { key: ReferenceMode; title: string; desc: string }[] = [
  {
    key: 'europeAvg',
    title: 'Avrupa Ortalaması',
    desc: 'Tüm Avrupa bürolarının ortalama oranıyla karşılaştırır (örn. 1.40 vs 2.00).',
  },
  {
    key: 'sharp',
    title: 'Sharp Piyasa (Pinnacle / Betfair)',
    desc: 'En düşük marjlı keskin büroları veya adil (no-vig) oranı baz alır.',
  },
  {
    key: 'europeMin',
    title: 'Avrupa En Düşük Oran',
    desc: 'En sert oran düşüşü yapan büroya göre en agresif fırsatları yakalar.',
  },
];

export default function SettingsScreen() {
  const {
    minEdgePct,
    reference,
    bankrollTry,
    customApiUrl,
    setMinEdgePct,
    setReference,
    setBankrollTry,
    setCustomApiUrl,
  } = useSettingsStore();

  const [urlDraft, setUrlDraft] = useState(customApiUrl);

  const { data: status, refetch, isFetching } = useQuery({
    queryKey: ['status', customApiUrl],
    queryFn: fetchSystemStatus,
  });

  const saveUrl = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCustomApiUrl(urlDraft);
    setTimeout(() => refetch(), 100);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Referans Piyasa */}
      <Text style={styles.sectionTitle}>KARŞILAŞTIRMA REFERANSI</Text>
      <View style={styles.card}>
        {REFERENCE_OPTIONS.map((opt, idx) => {
          const active = reference === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setReference(opt.key);
              }}
              style={[
                styles.optionRow,
                idx < REFERENCE_OPTIONS.length - 1 && styles.optionBorder,
              ]}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.optionTitle, active && { color: COLORS.emerald }]}>
                  {opt.title}
                </Text>
                <Text style={styles.optionDesc}>{opt.desc}</Text>
              </View>
              <Ionicons
                name={active ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={active ? COLORS.emerald : COLORS.textMuted}
              />
            </Pressable>
          );
        })}
      </View>

      {/* Minimum Deger Esigi */}
      <Text style={styles.sectionTitle}>VARSAYILAN MİNİMUM DEĞER EŞİĞİ</Text>
      <View style={styles.card}>
        <Text style={styles.helperText}>
          İddaa oranının Avrupa referansından en az bu yüzde kadar yüksek olduğu fırsatlar gösterilir.
        </Text>
        <View style={styles.pillGrid}>
          {EDGE_OPTIONS.map((v) => {
            const active = minEdgePct === v;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setMinEdgePct(v);
                }}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  +%{v}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Kelly Kasa Ayari */}
      <Text style={styles.sectionTitle}>ÇEYREK KELLY KASA SİMÜLATÖRÜ</Text>
      <View style={styles.card}>
        <Text style={styles.helperText}>
          Kart detayındaki önerilen birim tutarı bu kasa büyüklüğüne göre hesaplanır.
        </Text>
        <View style={styles.pillGrid}>
          {BANKROLL_OPTIONS.map((amount) => {
            const active = bankrollTry === amount;
            return (
              <Pressable
                key={amount}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setBankrollTry(amount);
                }}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {amount.toLocaleString('tr-TR')} ₺
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Veri Kaynaklari Durumu */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>VERİ KAYNAKLARI DURUMU</Text>
        <Pressable onPress={() => refetch()} style={styles.refreshLink}>
          <Ionicons name="refresh" size={14} color={COLORS.emerald} />
          <Text style={styles.refreshText}>{isFetching ? 'Kontrol...' : 'Yenile'}</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        <View style={[styles.statusRow, styles.optionBorder]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.optionTitle}>Türkiye (İddaa)</Text>
            <Text style={styles.optionDesc}>
              {status?.iddaa.label ?? 'Bağlanıyor...'}
              {status?.iddaa.note ? `\n${status.iddaa.note}` : ''}
            </Text>
          </View>
          <View
            style={[
              styles.statusPill,
              status?.iddaa.status === 'live' ? styles.statusLive : styles.statusDemo,
            ]}
          >
            <Text style={styles.statusPillText}>
              {status?.iddaa.status === 'live' ? 'CANLI' : 'SİM'}
            </Text>
          </View>
        </View>

        <View style={styles.statusRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.optionTitle}>Avrupa Oranları</Text>
            <Text style={styles.optionDesc}>
              {status?.europe.label ?? 'Bağlanıyor...'}
              {status?.europe.requestsRemaining !== null &&
              status?.europe.requestsRemaining !== undefined
                ? `\nKalan aylık kredi: ${status.europe.requestsRemaining}`
                : ''}
              {status?.europe.note ? `\n${status.europe.note}` : ''}
            </Text>
            {status?.europe.lastSyncAt && (
              <Text style={styles.syncTime}>
                Son senkron: {formatRelativeSync(status.europe.lastSyncAt)}
              </Text>
            )}
          </View>
          <View
            style={[
              styles.statusPill,
              status?.europe.status === 'live' ? styles.statusLive : styles.statusDemo,
            ]}
          >
            <Text style={styles.statusPillText}>
              {status?.europe.status === 'live' ? 'CANLI' : 'DEMO'}
            </Text>
          </View>
        </View>
      </View>

      {/* API Sunucu Adresi */}
      <Text style={styles.sectionTitle}>BACKEND SUNUCU ADRESİ</Text>
      <View style={styles.card}>
        <Text style={styles.helperText}>
          Otomatik algılanan: {detectDefaultApiUrl()}
        </Text>
        <View style={styles.urlRow}>
          <TextInput
            value={urlDraft}
            onChangeText={setUrlDraft}
            placeholder="https://value-radar-server.onrender.com"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.urlInput}
          />
          <Pressable onPress={saveUrl} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Kaydet</Text>
          </Pressable>
        </View>
      </View>

      {/* Sorumlu Kullanim Notu */}
      <View style={styles.disclaimer}>
        <Ionicons name="shield-outline" size={16} color={COLORS.textMuted} />
        <Text style={styles.disclaimerText}>
          Sorumlu Kullanım (18+): Value Radar yalnızca İddaa ve Avrupa piyasa oranları arasındaki
          istatistiksel farkları karşılaştırır; kazanç garantisi vermez.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 14,
    paddingBottom: 36,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 8,
  },
  refreshLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  refreshText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    gap: 10,
  },
  optionBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  optionTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  optionDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  syncTime: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  helperText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  pillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  pillActive: {
    backgroundColor: COLORS.emeraldDim,
    borderColor: COLORS.emerald,
  },
  pillText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pillTextActive: {
    color: COLORS.emerald,
    fontWeight: '800',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusLive: {
    backgroundColor: COLORS.emeraldDim,
  },
  statusDemo: {
    backgroundColor: COLORS.goldDim,
  },
  statusPillText: {
    color: COLORS.textPrimary,
    fontSize: 10,
    fontWeight: '900',
  },
  urlRow: {
    flexDirection: 'row',
    gap: 8,
  },
  urlInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    color: COLORS.textPrimary,
    fontSize: 12,
  },
  saveBtn: {
    backgroundColor: COLORS.emerald,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  saveBtnText: {
    color: COLORS.bg,
    fontSize: 13,
    fontWeight: '800',
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 20,
    paddingHorizontal: 4,
  },
  disclaimerText: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
});
