# Kırsal Enerji Simülatörü v12 — Geliştirme Spesifikasyonu

Repo: /home/claude/repo (git, branch `v12-gis`). Mevcut tek dosya: `index.html` (v11, 1130 satır).
Amaç: Projenin amacı (kırsal elektrifikasyon karar destek) DEĞİŞMEYECEK. Finansal model (C sabitleri,
simulate/calcCAPEX/calcRev/recommend vb.) davranış olarak AYNEN korunacak — aynı girdi aynı çıktıyı
vermeli (deterministik, RNG yok). Sadece yapı, harita/GIS katmanı ve dil desteği geliştiriliyor.

## 1. Dosya yapısı (ES module DEĞİL — çift tıkla file:// ile açılmalı; sıralı <script src> kullan)
```
index.html
css/style.css
js/i18n.js      # TR/EN sözlük + t(key) + setLang(); data-i18n attribute'ları ile DOM güncelleme
js/data.js      # P81, PAREA, DCNT, C (sabitler) — window.KES.data
js/model.js     # tüm saf hesap fonksiyonları (kwhHane, kurYr, slopeM, windCF*, kwpH, safe,
                #   calcCAPEX, upgradeYr, solarProdWithDeg, calcRev, calcExtra, calcProd,
                #   checkWindFeasible, simulate, recommend, recReason, haversineKm)
                #   Sonunda: if (typeof module!=='undefined') module.exports = {...}  → Node testleri için
                #   model.js tarayıcıda window.KES.model, Node'da require edilebilir olmalı; data.js'e
                #   bağımlılığı parametre/global üzerinden çöz (Node'da require('./data.js') ile).
js/map.js       # Leaflet: altlıklar, choropleth, il marker'ları, sınır, VIIRS ısı haritası (mevcut
                #   loadDistricts mantığı aynen taşınır), mesafe ölçme aracı, arama, ölçek, tam ekran
js/ui.js        # state, render(), slider'lar, KPI, NPV grafiği (canvas), duyarlılık tablosu, CSV/JSON export
data/tr-provinces.geojson  # (bkz. §5)
```

## 2. GIS özellikleri (öncelik sırasıyla)

### 2a. 81 il choropleth katmanı
- Tüm il poligonları doldurulur. Harita üstünde küçük bir kontrol (sağ üst, L.control ile özel):
  "Renklendir: Güneş (GHI) | Rüzgar (m/s) | Elektriksiz % | Önerilen Kaynak | Kapalı".
- GHI/rüzgar/elektriksiz: sürekli (sequential) palet + lejant (min–max, 5 kademe).
- Önerilen Kaynak: her il için `recommend(prov, P, effSys, yek, INV)` çağrılır → güneş=#e6a817 (amber),
  rüzgar=#58a6ff (mavi), şebeke=#8b949e (gri). Slider'lar değişince (render içinde) choropleth
  yeniden boyanır (debounce 150 ms; 81 il × 3 simülasyon hızlıdır ama gereksiz tekrar yapma).
- Hover: il adı + değer tooltip; tıklama: selProv(p) (mevcut davranış).
- Seçili il: mevcut kesikli amber sınır üstte kalır. VIIRS ısı haritası seçili ilde mevcut gibi çalışmaya
  devam eder (choropleth'in üstünde). Choropleth aktifken marker noktaları küçülür/opaklığı düşer.
- Poligon–il eşlemesi: mevcut findFeat mantığı (id veya normalize isim) — 81'inin de eşleştiğini
  Node ile doğrula (geojson'u oku, P81 ile eşle, eşleşmeyen varsa isim eşleme tablosu ekle).

### 2b. Haritada mesafe ölçme (şebekeye mesafe)
- "📏 Mesafe Ölç" butonu (harita kontrolü). Aktifken imleç crosshair; 1. tık = köy/yerleşim,
  2. tık = en yakın şebeke/trafo noktası. İki marker + polyline + ortadaki etiket "xx.x km".
- Haversine ile km hesapla, `P.dist` = Math.round(km) (slider aralığı 1–80 ile sınırla; aşarsa
  uyarı notu göster), slider ve etiket güncellenir, render() çağrılır. Kaynak "Şebeke" değilse de
  P.dist güncellenir (şebeke CAPEX karşılaştırmasında kullanılıyor).
- "Temizle" ile ölçüm kaldırılır; ESC iptal. Ölçüm aktifken il tıklaması tetiklenmesin.

### 2c. Altlık seçici + arama + ölçek + tam ekran
- L.control.layers ile altlıklar: Esri World Topo (mevcut, varsayılan), Esri World Imagery (uydu),
  OpenStreetMap standart. Attribution doğru olsun.
- İl arama: kontrol içinde <input list> (datalist 81 il, Türkçe karakter duyarsız eşleme);
  seçince selProv + flyTo. Enter ile ilk eşleşme.
- L.control.scale({metric:true, imperial:false}).
- Tam ekran: plugin kullanma; Fullscreen API ile (#map kabını requestFullscreen) + resize'da
  invalidateSize. Küçük bir ⛶ butonu.

## 3. TR/EN dil desteği
- Header'da "TR | EN" toggle. localStorage'da hatırla (try/catch ile).
- Tüm statik metinler data-i18n ile; dinamik metinler (recReason, tooltip'ler, tablo başlıkları,
  KPI etiketleri, duyarlılık senaryo adları, uyarılar, lejant) t() üzerinden. Sayı formatı aynı kalsın
  (₺, M/B kısaltmaları). İklim adları (cl) ve il adları çevrilmez.
- Varsayılan TR.

## 4. Kod kalitesi
- 'use strict'; global kirliliği `window.KES` namespace'i altında topla.
- Mevcut ölü kod temizlenir: activeVL, buildGeom stub, kullanılmayan `.merkez` dalı, DCNT kullanılmıyorsa
  kaldır (kullanılıyorsa bırak). setSys'teki class yönetimi düzelt (active sınıfı tutarlı).
- Hata yolları: GeoJSON yüklenemezse choropleth kontrolü devre dışı + not; VIIRS yüklenemezse mevcut mesaj.
- Her dosyanın başında 3–5 satırlık açıklama. Yorumlar Türkçe kalabilir.
- `node --check js/*.js` temiz; tarayıcı konsolunda hata yok.

## 5. GeoJSON
- Kaynak: https://cdn.jsdelivr.net/gh/cihadturhan/tr-geojson@master/geo/tr-cities-utf8.json
- Lisansı kontrol et (repo LICENSE). İzin veriyorsa `data/tr-provinces.geojson` olarak vendor'la
  (gerekirse koordinatları 4 ondalığa yuvarlayarak küçült) ve kodda önce yerel dosya, 404/CORS
  (file:// altında fetch başarısız olabilir!) olursa CDN'e düş. NOT: file:// altında fetch çoğu
  tarayıcıda engellenir → vendor'lanan veriyi `js/geo.js` içinde `window.KES.geo = {...}` olarak
  JS dosyası halinde gömmek daha güvenli; bunu tercih et. Attribution README'ye yazılacak (Sonnet).

## 6. Teslim
- Çalışma bitince: `git add -A && git commit` (branch v12-gis), push YAPMA.
- Kısa rapor: değişen dosyalar, 81 il eşleme sonucu, bilinen sınırlamalar, test edilemeyen kısımlar.
