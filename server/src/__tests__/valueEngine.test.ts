import { describe, expect, it } from 'vitest';
import {
  formatPlayerPropLabelTr,
  milestoneToOverLine,
  overLineToMilestone,
  playersMatch,
  teamsMatch,
} from '../engine/normalize.js';
import { calculateValueMetrics, computeFairProbability } from '../engine/valueCalculator.js';
import { getFixtures, getMatchDetail, getValueRadar } from '../services/radarService.js';

describe('Normalize Engine (Takım, Oyuncu, Market Eşiği)', () => {
  it('Türkçe ve Avrupa takım isimlerini doğru eşleştirir', () => {
    expect(teamsMatch('Galatasaray', 'Galatasaray SK')).toBe(true);
    expect(teamsMatch('Başakşehir', 'Istanbul Basaksehir')).toBe(true);
    expect(teamsMatch('Bayern Münih', 'FC Bayern Munich')).toBe(true);
    expect(teamsMatch('Paris Saint-Germain', 'PSG')).toBe(true);
    expect(teamsMatch('Galatasaray', 'Fenerbahçe')).toBe(false);
  });

  it('Oyuncu isimlerini farklı yazımlarda doğru eşleştirir', () => {
    expect(playersMatch('Victor Osimhen', 'V. Osimhen')).toBe(true);
    expect(playersMatch('Victor Osimhen', 'Osimhen, Victor')).toBe(true);
    expect(playersMatch('Kylian Mbappé', 'Kylian Mbappe')).toBe(true);
    expect(playersMatch('Victor Osimhen', 'Mauro Icardi')).toBe(false);
  });

  it('İddaa milestone <-> Avrupa Over/Under eşik dönüşümünü doğru yapar', () => {
    expect(milestoneToOverLine(2)).toBe(1.5);
    expect(milestoneToOverLine(1)).toBe(0.5);
    expect(overLineToMilestone(1.5)).toBe(2);
    const label = formatPlayerPropLabelTr('shots_on_target', 'Victor Osimhen', 1.5);
    expect(label.selectionLabelTr).toBe('Victor Osimhen · 2+ İsabetli Şut');
    expect(label.europeMarketLabel).toBe('Player Shots on Target Over 1.5');
  });
});

describe('Value Calculator (+EV, De-Vig, Quarter Kelly)', () => {
  it('Victor Osimhen 2+ İsabetli Şut (Avrupa 1.40 vs İddaa 2.00) için EXTREME değer hesaplar', () => {
    const now = new Date().toISOString();
    const metrics = calculateValueMetrics({
      iddaaOdds: 2.0,
      bookmakers: [
        { bookmakerKey: 'bet365', bookmakerName: 'Bet365', isSharp: false, odds: 1.4, updatedAt: now },
        { bookmakerKey: 'unibet', bookmakerName: 'Unibet', isSharp: false, odds: 1.38, updatedAt: now },
        { bookmakerKey: 'bwin', bookmakerName: 'Bwin', isSharp: false, odds: 1.42, updatedAt: now },
      ],
      reference: 'europeAvg',
      minEdgePct: 5,
    });

    expect(metrics.europeAvgOdds).toBe(1.4);
    expect(metrics.edgeVsEuropeAvgPct).toBeCloseTo(42.86, 1);
    expect(metrics.evPct).toBeGreaterThan(30);
    expect(metrics.tier).toBe('EXTREME');
    expect(metrics.isValue).toBe(true);
    expect(metrics.kellyQuarterPct).toBeGreaterThan(0);
  });

  it('İddaa oranı Avrupa ortalamasından düşükse isValue=false döner', () => {
    const now = new Date().toISOString();
    const metrics = calculateValueMetrics({
      iddaaOdds: 1.52,
      bookmakers: [
        { bookmakerKey: 'pinnacle', bookmakerName: 'Pinnacle', isSharp: true, odds: 1.72, oppositeOdds: 2.2, updatedAt: now },
        { bookmakerKey: 'bet365', bookmakerName: 'Bet365', isSharp: false, odds: 1.66, oppositeOdds: 2.15, updatedAt: now },
      ],
      reference: 'europeAvg',
      minEdgePct: 5,
    });

    expect(metrics.isValue).toBe(false);
    expect(metrics.tier).toBe('NONE');
    expect(metrics.edgeVsEuropeAvgPct).toBeLessThan(0);
  });

  it('İki taraflı keskin (sharp) markette marj arındırma (de-vig) yapar', () => {
    const now = new Date().toISOString();
    const prob = computeFairProbability([
      { bookmakerKey: 'pinnacle', bookmakerName: 'Pinnacle', isSharp: true, odds: 1.95, oppositeOdds: 1.95, updatedAt: now },
    ]);
    expect(prob).toBeCloseTo(0.5, 4);
  });
});

describe('RadarService (Fikstür, Maç Detayı, Value Radar)', () => {
  it('Maç detayında varsayılan olarak sadece değerli oranları gösterir, değersiz MS oranlarını gizler', async () => {
    const detail = await getMatchDetail({
      matchId: 'sl-gs-bjk',
      minEdge: 5,
      reference: 'europeAvg',
      showAll: false,
    });

    expect(detail).not.toBeNull();
    expect(detail!.valueCount).toBeGreaterThan(0);
    expect(detail!.totalComparedCount).toBeGreaterThan(detail!.valueCount);
    expect(detail!.opportunities.every((o) => o.isValue)).toBe(true);

    const osimhen = detail!.opportunities.find(
      (o) => o.playerName === 'Victor Osimhen' && o.marketKey === 'player_shots_on_target'
    );
    expect(osimhen).toBeDefined();
    expect(osimhen!.iddaaOdds).toBe(2.0);
    expect(osimhen!.europeAvgOdds).toBe(1.4);
    expect(osimhen!.valuePct).toBeGreaterThan(40);
  });

  it('Fikstür yanıtı 9 hedef ligi destekler ve liglere göre gruplar', async () => {
    const fixtures = await getFixtures({
      minEdge: 5,
      reference: 'europeAvg',
    });

    expect(fixtures.groups.length).toBeGreaterThan(0);
    expect(fixtures.sourceStatus.leagues).toHaveLength(9);
    expect(fixtures.totalValueOpportunities).toBeGreaterThan(0);
  });

  it('Value Radar günün en değerli oranlarını büyükten küçüğe sıralar', async () => {
    const radar = await getValueRadar({
      minEdge: 5,
      reference: 'europeAvg',
      sort: 'edge',
    });

    expect(radar.totalCount).toBeGreaterThan(0);
    for (let i = 1; i < radar.opportunities.length; i++) {
      expect(radar.opportunities[i - 1].valuePct).toBeGreaterThanOrEqual(
        radar.opportunities[i].valuePct
      );
    }
  });
});
