> 🇬🇧 English summary below · 🇹🇷 [Türkçe açıklama](#kırsal-enerji-yatırım-ve-karar-destek-simülasyonu)

# Rural Energy Investment and Decision-Support Simulator

A decision-support tool for rural electrification covering all 81 provinces of Türkiye. For a selected province it compares three technologies: grid extension, off-grid solar and wind.

## Data sources
- NASA POWER: solar irradiance (GHI)
- ERA5: wind speed
- NASA VIIRS Black Marble: nighttime lights
- EPDK 2024: electricity tariffs
- YEKDEM: feed-in tariff reference

## Method
All financial calculations (CAPEX, NPV, ROI, payback period) are deterministic. No random number generator is used, so the same input always gives the same output.

## How to run
Open `index.html` in a browser. An internet connection is needed for the NASA nighttime-lights map layer. The interface is in Turkish.

---

# Kırsal Enerji Yatırım ve Karar Destek Simülasyonu

Türkiye'nin 81 ilini kapsayan, kırsal elektriklendirme için
teknoloji seçimi (şebeke uzatımı / off-grid güneş / rüzgar)
karar destek aracı.

## Veri kaynakları
- NASA POWER — güneşlenme (GHI)
- ERA5 — rüzgar hızı
- NASA VIIRS Black Marble — gece ışıkları
- EPDK 2024 — elektrik tarifeleri
- YEKDEM — alım garantisi referansı

## Yöntem
Tüm finansal hesaplamalar (CAPEX, NPV, ROI, geri dönüş) 
deterministiktir; rastgele sayı üretici (RNG) kullanılmaz.
Aynı girdi her zaman aynı çıktıyı verir.

## Çalıştırma
index.html dosyasını tarayıcıda açın. NASA gece ışıkları 
verisi için internet bağlantısı gerekir.
