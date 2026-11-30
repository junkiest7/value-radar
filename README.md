# Value Radar

Maçkolik tarzı tarih/lig fikstürü ile **iddaa.com (Türkiye)** ve **Avrupa bahis piyasası** oranlarını tüm marketlerde (Oyuncu Özel Bahisleri, Maç Sonucu, Gol Alt/Üst, KG Var/Yok, Korner, Kart, Handikap) karşılaştırıp yalnızca **İddaa'da daha değerli (+EV) olan oranları** yakalayan iPhone uygulaması.

## Kapsanan 9 Lig
- 🇹🇷 Trendyol Süper Lig
- 🏆 UEFA Şampiyonlar Ligi
- 🟠 UEFA Avrupa Ligi
- 🟢 UEFA Konferans Ligi
- 🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League
- 🇪🇸 La Liga
- 🇮🇹 Serie A
- 🇩🇪 Bundesliga
- 🇫🇷 Ligue 1

## Proje Yapısı
- `shared/types.ts` — Backend ve iPhone uygulaması arasındaki ortak TypeScript veri sözleşmesi.
- `server/` — Node.js 22 (TypeScript) + Express + Zod + Vitest:
  - `src/engine/normalize.ts` — Takım/oyuncu fuzzy eşleştirme ve eşik dönüşümü (`2+ İsabetli Şut ↔ Over 1.5`).
  - `src/engine/valueCalculator.ts` — Marj arındırma (De-Vig No-Vig Fair Odds), +% Değer/+EV ve Çeyrek Kelly hesaplayıcı.
  - `src/providers/iddaaProvider.ts` — `iddaa.com` bülten adaptörü (erişim kısıtında otomatik fallback).
  - `src/providers/europeOddsProvider.ts` — Ücretsiz **The Odds API v4** (500 kredi/ay) adaptörü + maç detayında on-demand oyuncu bahisleri.
  - `src/providers/mockDataProvider.ts` — API anahtarı olmadan hemen çalışan 9 ligli gerçekçi simülasyon verisi.
- `mobile/` — React Native + Expo SDK 58 (Expo Router) iPhone uygulaması:
  - **Fikstür** — Tarih şeridi, 9 lig filtresi, takım/oyuncu arama ve her maçta en yüksek değerli oran rozeti.
  - **Maç Detayı** — Varsayılan olarak yalnızca değerli oranları gösterir, genişletilebilir Avrupa büro kırılımı + İddaa kural farkı uyarısı.
  - **Value Radar** — Günün En Değerli Oranları tarayıcısı (kategori, lig, minimum +% eşiği ve sıralama filtreleri).
  - **Ayarlar & Kaynaklar** — Referans piyasa seçici (Avrupa Ort. / Sharp-Pinnacle / En Düşük Avrupa), kasa Kelly simülatörü ve canlı API kota durumu.

## Hızlı Başlangıç

### 1. Backend'i Başlat
```bash
cd server
npm install
cp .env.example .env
# (Opsiyonel) Ücretsiz The Odds API anahtarınızı .env içine THE_ODDS_API_KEY=... olarak ekleyin
npm run dev
```
> Anahtar vermeden hemen 9 ligli gerçekçi demo verisiyle (örn. Galatasaray - Beşiktaş · Victor Osimhen 2+ İsabetli Şut: Avrupa 1.40 vs İddaa 2.00) çalışır.

### 2. iPhone Uygulamasını Başlat
```bash
cd mobile
npm install
npx expo start --tunnel
```
QR kodu iPhone'unuzdaki **Expo Go** ile okutun.

> **Sorumlu Kullanım (18+):** Value Radar yalnızca piyasa oranlarını istatistiksel olarak karşılaştırır; kazanç garantisi vermez.
