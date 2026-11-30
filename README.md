# Value Radar

Maçkolik tarzı tarih/lig fikstürü ile **iddaa.com (Türkiye)** ve **Avrupa bahis piyasası** oranlarını tüm marketlerde (Oyuncu Özel Bahisleri, Maç Sonucu, Gol Alt/Üst, KG Var/Yok, Korner, Kart, Handikap) karşılaştırıp yalnızca **İddaa'da daha değerli (+EV) olan oranları** yakalayan **iPhone PWA & Native (Expo)** uygulaması.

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

## iPhone'da Çalıştırma Yöntemleri

### 1. En Kolay & Ücretsiz: PWA (Ana Ekrana Ekle — Önerilen)
Apple Developer hesabı (\$99/yıl) veya bilgisayarın açık kalması gerekmez.
1. Bu repoyu **Render.com**'a (`New +` → `Blueprint` → `junkiest7/value-radar`) tek tıkla ücretsiz deploy et. ([render.yaml](./render.yaml) hem PWA'yı hem backend API'yi tek HTTPS URL'de otomatik derler.)
2. Render'ın verdiği `https://value-radar.onrender.com` adresini **iPhone Safari**'de aç.
3. Alt ortadaki **Paylaş (⬆)** butonuna bas → **"Ana Ekrana Ekle"** seç → **Ekle**.
4. Artık iPhone ana ekranında kendi ikonuyla, adres çubuğu olmadan tam ekran (`standalone`) native uygulama gibi açılır.

### 2. Yerel Bilgisayarda PWA Testi
```bash
cd mobile && npm install && npm run export:web
cd ../server && npm install && npm run dev
```
Tarayıcıdan `http://localhost:4100` (veya aynı Wi-Fi'daki iPhone Safari'den `http://<BILGISAYAR_IP>:4100`) açabilirsin.

### 3. Expo Go ile Hızlı Test
```bash
cd server && npm install && npm run dev
# İkinci terminalde:
cd mobile && npm install && npx expo start --tunnel
```
Çıkan QR kodu iPhone'daki **Expo Go** ile okut.

### 4. Expo Go Harici Native iOS Kurulumu
- **EAS Build / TestFlight:** `eas build --platform ios` ile gerçek `.ipa` üretip TestFlight üzerinden yükleyebilirsin *(Apple Developer hesabı gerektirir)*.
- **AltStore / Sideloadly / Xcode (Mac):** Ücretsiz Apple ID ile 7 günlük imzalı native kurulum yapılabilir.

---

## Canlı Avrupa Oranları (Ücretsiz 500 Kredi/Ay)
`server/.env` dosyasına (veya Render Environment Variables bölümüne) [The Odds API](https://the-odds-api.com) üzerinden alacağın ücretsiz anahtarı ekle:
```env
THE_ODDS_API_KEY=senin_api_anahtarin
```
> Anahtar olmadan hemen 9 ligli gerçekçi demo verisiyle (örn. Galatasaray - Beşiktaş · Victor Osimhen 2+ İsabetli Şut: Avrupa 1.40 vs İddaa 2.00) çalışır.

> **Sorumlu Kullanım (18+):** Value Radar yalnızca piyasa oranlarını istatistiksel olarak karşılaştırır; kazanç garantisi vermez.
