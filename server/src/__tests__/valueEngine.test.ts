import { describe, expect, it } from 'vitest';
import {
  formatPlayerPropLabelTr,
  milestoneToOverLine,
  overLineToMilestone,
  parseIddaaPlayerSelection,
  playersMatch,
  teamsMatch,
} from '../engine/normalize.js';
import { resetOddsTrackerForTests, trackOddsMovement } from '../engine/oddsTracker.js';
import { getPlayerFormSummary } from '../engine/playerFormEngine.js';
import { calculateValueMetrics, computeFairProbability } from '../engine/valueCalculator.js';
import { parseIddaaEvent, parseIddaaMarkets } from '../providers/iddaaProvider.js';
import { americanToDecimal, ingestKambiBetOffers } from '../providers/kambiPinnacleProvider.js';
import { resolveTeamLogoUrl, resolveTeamShortCode } from '../providers/teamLogosProvider.js';
import { getFixtures, getMatchDetail, getValueRadar } from '../services/radarService.js';

describe('Normalize Engine (Takım, Oyuncu, Market Eşiği)', () => {
  it('Türkçe ve Avrupa takım isimlerini doğru eşleştirir, benzer farklı takımları reddeder', () => {
    expect(teamsMatch('Galatasaray', 'Galatasaray SK')).toBe(true);
    expect(teamsMatch('Başakşehir', 'Istanbul Basaksehir')).toBe(true);
    expect(teamsMatch('Bayern Münih', 'FC Bayern Munich')).toBe(true);
    expect(teamsMatch('Paris Saint-Germain', 'PSG')).toBe(true);
    expect(teamsMatch('Galatasaray', 'Fenerbahçe')).toBe(false);
    expect(teamsMatch('Manchester City', 'Manchester United')).toBe(false);
    expect(teamsMatch('Inter', 'Inter Miami')).toBe(false);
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
    expect(parseIddaaPlayerSelection('Victor Osimhen 2+')).toEqual({
      playerName: 'Victor Osimhen',
      milestone: 2,
      line: 1.5,
    });
    const label = formatPlayerPropLabelTr('shots_on_target', 'Victor Osimhen', 1.5);
    expect(label.selectionLabelTr).toBe('Victor Osimhen · 2+ İsabetli Şut');
    expect(label.europeMarketLabel).toBe('Player Shots on Target Over 1.5');
  });
});

describe('Iddaa Live Parser Regresyon Testleri', () => {
  it('il=true ama s=0 olan başlamamış maçı LIVE olarak işaretlemez', () => {
    const futureEpochSec = Math.floor(Date.now() / 1000) + 7200;
    const ev = parseIddaaEvent({
      i: 3339197,
      hn: 'Beşiktaş',
      an: 'Galatasaray',
      sid: 1,
      s: 0,
      il: true,
      d: futureEpochSec,
      m: [],
    });

    expect(ev).not.toBeNull();
    expect(ev!.isLive).toBe(false);
  });

  it('s=1 ve başlama saati geçmiş maçı LIVE olarak işaretler', () => {
    const pastEpochSec = Math.floor(Date.now() / 1000) - 1800;
    const ev = parseIddaaEvent({
      i: 3269102,
      hn: 'Fenerbahçe',
      an: 'Trabzonspor',
      sid: 1,
      s: 1,
      il: true,
      d: pastEpochSec,
      m: [],
    });

    expect(ev).not.toBeNull();
    expect(ev!.isLive).toBe(true);
  });

  it('Yan marketleri (1. Yarı st=60, Kombo st=7, Takım st=603/604) asla Maç Toplam Gol (st=101) ile karıştırmaz', () => {
    const markets = parseIddaaMarkets(
      [
        // 1. Yari 2.5 Alt/Ust (st=60) — YANLISLIKLA totals 2.5 uzerine yazmamali!
        { t: 2, st: 60, s: 1, sov: '2.5', o: [{ no: 1, odd: 1.05, n: 'Alt' }, { no: 2, odd: 5.27, n: 'Üst' }] },
        // MS + 2.5 Alt/Ust kombo (st=7) — YANLISLIKLA totals 2.5 uzerine yazmamali!
        { t: 2, st: 7, s: 1, sov: '2.5', o: [{ no: 1, odd: 5.56, n: '1 ve Alt' }, { no: 2, odd: 4.52, n: '0 ve Alt' }] },
        // Gercek Mac Toplam 2.5 Alt/Ust (st=101)
        { t: 2, st: 101, s: 1, sov: '2.5', o: [{ no: 1, odd: 2.05, n: 'Alt' }, { no: 2, odd: 1.62, n: 'Üst' }] },
        // Kapali/askida market (s=0) — reddedilmeli!
        { t: 1, st: 1, s: 0, o: [{ no: 1, odd: 9.99, n: '1' }] },
        // Acik Mac Sonucu (t=1, st=1, s=1)
        { t: 1, st: 1, s: 1, o: [{ no: 1, odd: 2.01, n: '1' }, { no: 2, odd: 3.4, n: '0' }, { no: 3, odd: 2.73, n: '2' }] },
        // KG Var/Yok (t=2, st=89)
        { t: 2, st: 89, s: 1, o: [{ no: 1, odd: 1.43, n: 'Var' }, { no: 2, odd: 2.18, n: 'Yok' }] },
        // Oyuncu Kaleyi Bulan Sut (t=2, st=799)
        { t: 2, st: 799, s: 1, o: [{ no: 1, odd: 2.0, n: 'Victor Osimhen 2+' }] },
      ],
      'Beşiktaş',
      'Galatasaray'
    );

    const over25 = markets.find((m) => m.canonicalKey === 'totals::2.5::over');
    expect(over25?.odds).toBe(1.62);

    const ms1 = markets.find((m) => m.canonicalKey === 'h2h::home');
    expect(ms1?.odds).toBe(2.01);

    const bttsYes = markets.find((m) => m.canonicalKey === 'btts::yes');
    expect(bttsYes?.odds).toBe(1.43);

    const osimhenSot = markets.find((m) => m.canonicalKey === 'shots_on_target::v_osimhen::1.5::over');
    expect(osimhenSot?.odds).toBe(2.0);
    expect(osimhenSot?.selectionLabelTr).toBe('Victor Osimhen · 2+ İsabetli Şut');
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

  it('Fikstür yanıtı 9 hedef ligi destekler, liglere göre gruplar ve takvimde Dün olmaz', async () => {
    const fixtures = await getFixtures({
      minEdge: 0,
      reference: 'europeAvg',
    });

    expect(fixtures.groups.length).toBeGreaterThan(0);
    expect(fixtures.sourceStatus.leagues).toHaveLength(9);
    expect(fixtures.totalValueOpportunities).toBeGreaterThan(0);
    expect(fixtures.availableDates.some((d) => d.label === 'Dün')).toBe(false);
    expect(fixtures.availableDates[0].label).toBe('Bugün');
  });

  it('minEdge=0 iken Avrupa oranından küçük bir farkla bile yüksek olan oranlar değerli sayılır', () => {
    const now = new Date().toISOString();
    const metrics = calculateValueMetrics({
      iddaaOdds: 1.82,
      bookmakers: [
        { bookmakerKey: 'bet365', bookmakerName: 'Bet365', isSharp: false, odds: 1.8, updatedAt: now },
      ],
      reference: 'europeAvg',
      minEdgePct: 0,
    });
    expect(metrics.isValue).toBe(true);
    expect(metrics.activeValuePct).toBeCloseTo(1.11, 1);
  });

  it('Value Radar günün en değerli oranlarını büyükten küçüğe sıralar ve droppingOnly filtresi çalışır', async () => {
    const radar = await getValueRadar({
      minEdge: 0,
      reference: 'europeAvg',
      sort: 'edge',
    });

    expect(radar.totalCount).toBeGreaterThan(0);
    for (let i = 1; i < radar.opportunities.length; i++) {
      expect(radar.opportunities[i - 1].valuePct).toBeGreaterThanOrEqual(
        radar.opportunities[i].valuePct
      );
    }

    const dropping = await getValueRadar({
      minEdge: 0,
      reference: 'europeAvg',
      sort: 'edge',
      droppingOnly: true,
    });
    expect(dropping.totalCount).toBeGreaterThan(0);
    expect(dropping.opportunities.every((o) => o.oddsMovement?.isSharpDrop === true)).toBe(true);
    expect(dropping.opportunities[0].iddaaMatchCode).toBeTruthy();
  });

  it('OddsTracker Avrupa oranındaki sert düşüşü algılar', () => {
    resetOddsTrackerForTests();
    const first = trackOddsMovement({
      id: 'test-match::osimhen-sot',
      currentEuropeAvgOdds: 1.8,
      currentIddaaOdds: 2.0,
    });
    expect(first?.isSharpDrop).toBe(false);

    const second = trackOddsMovement({
      id: 'test-match::osimhen-sot',
      currentEuropeAvgOdds: 1.4,
      currentIddaaOdds: 2.0,
    });
    expect(second?.openingEuropeAvgOdds).toBe(1.8);
    expect(second?.europeChangePct).toBeLessThanOrEqual(-20);
    expect(second?.isSharpDrop).toBe(true);
  });

  it('PlayerFormEngine bilinen oyuncu için son 5 maç form özeti üretir', () => {
    const form = getPlayerFormSummary({
      playerName: 'Victor Osimhen',
      marketKey: 'player_shots_on_target',
      line: 1.5,
      fairProbability: 0.67,
    });
    expect(form).toBeDefined();
    expect(form!.last5Values).toHaveLength(5);
    expect(form!.threshold).toBe(2);
    expect(form!.hitCount).toBe(4);
    expect(form!.hitRatePct).toBe(80);
    expect(form!.isEstimated).toBe(false);
  });

  it('Takım logolarını ve doğru kısaltmaları (BJK, GS) çözer', () => {
    expect(resolveTeamShortCode('Besiktas JK')).toBe('BJK');
    expect(resolveTeamShortCode('Galatasaray')).toBe('GS');
    expect(resolveTeamLogoUrl('Besiktas JK')).toContain('espncdn.com');
    expect(resolveTeamLogoUrl('Galatasaray')).toContain('espncdn.com');
  });

  it('Pinnacle Amerikan oranını ve Kambi (Unibet) oyuncu bahislerini doğru ayrıştırır', () => {
    expect(americanToDecimal(-111)).toBeCloseTo(1.9, 2);
    expect(americanToDecimal(300)).toBe(4);

    const map = new Map();
    ingestKambiBetOffers(
      map,
      'Beşiktaş',
      'Galatasaray',
      [
        {
          criterion: { englishLabel: 'Full Time' },
          outcomes: [
            { englishLabel: '1', odds: 2040, status: 'OPEN' },
            { englishLabel: 'X', odds: 3400, status: 'OPEN' },
            { englishLabel: '2', odds: 3350, status: 'OPEN' },
          ],
        },
        {
          criterion: { englishLabel: "Player's shots on target (Settled using Opta data)" },
          outcomes: [
            { englishLabel: 'Over', participant: 'Victor Osimhen', odds: 1400, line: 1500, status: 'OPEN' },
          ],
        },
      ],
      new Date().toISOString()
    );

    expect(map.get('h2h::home')?.bookmakers[0]?.odds).toBe(2.04);
    expect(map.get('shots_on_target::v_osimhen::1.5::over')?.bookmakers[0]?.odds).toBe(1.4);
  });

  it('OddsTracker yeni büro eklendiğinde sahte düşüş üretmez, ortak büroları karşılaştırır', () => {
    resetOddsTrackerForTests();
    const now = new Date().toISOString();
    trackOddsMovement({
      id: 'test-match::h2h::home',
      currentEuropeAvgOdds: 2.2,
      currentIddaaOdds: 2.3,
      bookmakers: [
        { bookmakerKey: 'unibet_kambi', bookmakerName: 'Unibet', isSharp: false, odds: 2.2, updatedAt: now },
      ],
    });

    // Pinnacle sonradan 2.00 ile katilsa bile Unibet hala 2.20 oldugu icin sahte dusus olmamali
    const second = trackOddsMovement({
      id: 'test-match::h2h::home',
      currentEuropeAvgOdds: 2.1,
      currentIddaaOdds: 2.3,
      bookmakers: [
        { bookmakerKey: 'unibet_kambi', bookmakerName: 'Unibet', isSharp: false, odds: 2.2, updatedAt: now },
        { bookmakerKey: 'pinnacle', bookmakerName: 'Pinnacle', isSharp: true, odds: 2.0, updatedAt: now },
      ],
    });
    expect(second?.europeChangePct).toBe(0);

    // Gercek dusus oldugunda (Unibet 2.20 -> 1.98, Pinnacle 2.00 -> 1.80) her ikisi uzerinden -10% algilanir
    const third = trackOddsMovement({
      id: 'test-match::h2h::home',
      currentEuropeAvgOdds: 1.89,
      currentIddaaOdds: 2.3,
      bookmakers: [
        { bookmakerKey: 'unibet_kambi', bookmakerName: 'Unibet', isSharp: false, odds: 1.98, updatedAt: now },
        { bookmakerKey: 'pinnacle', bookmakerName: 'Pinnacle', isSharp: true, odds: 1.8, updatedAt: now },
      ],
    });
    expect(third?.europeChangePct).toBe(-10);
    expect(third?.isSharpDrop).toBe(true);
  });
});
