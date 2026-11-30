import { useSettingsStore } from '@/store/settingsStore';
import type {
  DataSourceStatus,
  DroppingOddsResponse,
  FixturesResponse,
  LeagueCode,
  MarketCategory,
  MatchDetailResponse,
  RadarResponse,
  ReferenceMode,
} from '@/types/shared';

async function apiGet<T>(path: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
  const baseUrl = useSettingsStore.getState().getEffectiveApiUrl();
  const url = new URL(`${baseUrl}${path}`);

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);

  try {
    const res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const isHtml = /^\s*</.test(text);
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        throw new Error(
          `Sunucu şu an uyanıyor veya güncelleniyor (${res.status}). Lütfen 5–10 saniye bekleyip "Yeniden Dene"ye basın.`
        );
      }
      throw new Error(
        `Sunucu yanıtı ${res.status}${!isHtml && text ? `: ${text.slice(0, 120)}` : ''}`
      );
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`Bağlantı zaman aşımına uğradı (${baseUrl}). Lütfen tekrar deneyin.`);
    }
    throw err;
  }
}

export function fetchFixtures(query: {
  date?: string;
  league?: LeagueCode | 'all';
  search?: string;
  minEdge: number;
  reference: ReferenceMode;
}): Promise<FixturesResponse> {
  return apiGet<FixturesResponse>('/api/fixtures', query);
}

export function fetchMatchDetail(
  matchId: string,
  query: {
    minEdge: number;
    category?: MarketCategory | 'all';
    reference: ReferenceMode;
    showAll: boolean;
  }
): Promise<MatchDetailResponse> {
  return apiGet<MatchDetailResponse>(`/api/matches/${encodeURIComponent(matchId)}`, query);
}

export function fetchRadar(query: {
  date?: string;
  league?: LeagueCode | 'all';
  category?: MarketCategory | 'all';
  minEdge: number;
  reference: ReferenceMode;
  sort?: 'diff' | 'edge' | 'odds' | 'kickoff';
  droppingOnly?: boolean;
}): Promise<RadarResponse> {
  return apiGet<RadarResponse>('/api/radar', query);
}

export function fetchDroppingOdds(): Promise<DroppingOddsResponse> {
  return apiGet<DroppingOddsResponse>('/api/dropping');
}

export function fetchSystemStatus(): Promise<DataSourceStatus> {
  return apiGet<DataSourceStatus>('/api/status');
}
