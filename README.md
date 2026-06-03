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
