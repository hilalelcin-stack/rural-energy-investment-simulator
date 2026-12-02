> English first · [Türkçe açıklama aşağıda](#kırsal-enerji-yatırım-ve-karar-destek-simülasyonu)

# Rural Energy Investment and Decision-Support Simulator

A browser-based decision-support tool for rural electrification in all 81 provinces of Türkiye. For a selected province and village profile it compares three options, grid extension, off-grid/on-grid solar and wind, using a deterministic finance model (CAPEX, NPV, ROI/payback, sensitivity) and an interactive GIS map. Distances measured on the map feed straight into the grid-extension cost. No build step, no backend: open `index.html`.

![Screenshot](docs/screenshot.png)

## Features

- **Finance model**: CAPEX, 15-25 year discounted cash flow, NPV, payback, per-province recommendation with a plain-language reason, sensitivity scenarios, CSV/JSON export.
- **81-province choropleth** with four colour modes (solar GHI, wind speed, unelectrified households %, recommended source) plus "off". The recommendation layer re-runs the model for every province when sliders change.
- **On-map distance measurement**: click the village, then the nearest grid point; the haversine distance (rounded, clamped to 1-80 km) is written into the model's grid distance and the results update. Esc cancels.
- **Base-map switcher**: Esri World Topo (default), Esri World Imagery, OpenStreetMap.
- **Province search** (diacritic-insensitive, 81-item datalist), **scale bar**, **fullscreen** (Fullscreen API).
- **Province-level VIIRS heat map** of night-time lights for the selected province.
- **TR / EN interface**, remembered in `localStorage`.

## Architecture

Plain scripts loaded in order (no ES modules, no bundler), so the app also works from `file://`. Everything lives under the `window.KES` namespace.

```
index.html          page shell; loads Leaflet 1.9.4 (unpkg) then the scripts below
css/style.css       styles
js/i18n.js          TR/EN dictionary, t(key), setLang(), data-i18n DOM updates
js/data.js          P81 (81 provinces), PAREA (areas), C (model constants)
js/geo.js           province boundary polygons embedded as JS (generated; fetch() is blocked on file://)
js/model.js         pure, deterministic model functions; also require()-able in Node
js/map.js           Leaflet layers: base maps, choropleth, selection, VIIRS, measure tool, search, scale, fullscreen
js/ui.js            state, render(), sliders, KPIs, NPV canvas chart, sensitivity table, export, language toggle
data/tr-provinces.geojson   source GeoJSON that js/geo.js was generated from
tests/model.test.js unit tests (node:test)
tools/              verify.js (v11 equivalence), baseline.js/json, cases.js, smoke-jsdom.js (headless smoke test)
```

## Method

All financial calculations are deterministic: no random number generator, same input gives the same output. The model was moved from v11 unchanged and is checked against v11 by `tools/verify.js`. Key constants (`C` in `js/data.js`):

| Assumption | Value |
|---|---|
| Solar performance ratio (PR) | 0.75 |
| Solar CAPEX / maintenance | 921 USD/kWp / 1.5 % of CAPEX per year |
| Off-grid battery | 35 % of CAPEX, replaced in year 10; 2.5 %/yr capacity degradation |
| Wind turbine | 50 kW, 65,789 USD each, 2.5 % maintenance |
| Wind feasibility | speed >= 4.0 m/s and capacity factor >= 15 % (CF capped at 38 %); otherwise infeasible |
| Grid extension | per-km materials (USD) + labour (TRY), transformer; 3.5 % maintenance; transformer upgrade when demand exceeds 125 % of initial |
| Discounting | Fisher nominal rate from 8 % real rate and the scenario inflation |
| FX path | PPP: `kur * ((1+inflation)/(1+3 %))^year` |
| Feed-in (YEKDEM) | solar 0.133 / wind 0.073 USD/kWh for the first 10 years |
| Demand | 3,600 kWh/household/year, with population and consumption growth |
| Terrain | CAPEX multiplier `1 + 0.02 * max(0, slope - 5)` |

## Data sources and attribution

- NASA POWER: solar irradiance (GHI)
- ERA5: wind speed
- NASA GIBS, VIIRS Black Marble (2016-01-01 composite): night-time lights
- EPDK 2024: electricity tariffs
- YEKDEM: feed-in tariff reference
- Province boundaries: (c) OpenStreetMap contributors, ODbL 1.0, via [cihadturhan/tr-geojson](https://github.com/cihadturhan/tr-geojson); coordinates rounded to 4 decimals
- Base maps: Esri World Topo / World Imagery; OpenStreetMap tiles. Map engine: Leaflet 1.9.4

## How to run

Open `index.html` in a browser (double-click is enough). An internet connection is needed for Leaflet, base-map tiles, Google Fonts and the NASA VIIRS layer.

## How to test

Requires Node.js 20+; no dependencies.

```
npm test                        # or: node --test tests/*.test.js
node tools/verify.js            # v11 equivalence, i18n key parity, 81/81 province-polygon matching
```

`tools/smoke-jsdom.js` is an optional headless smoke test and needs `jsdom` and `leaflet` installed outside the repo (see the file header).

## Limitations

- Inputs are province-level averages; local conditions can differ substantially.
- The VIIRS night-light layer is a single 2016 composite.
- Costs and tariffs are indicative.
- This is a planning aid, not investment advice.
- License: no license file yet.

---

# Kırsal Enerji Yatırım ve Karar Destek Simülasyonu

Türkiye'nin 81 ilinde kırsal elektriklendirme için tarayıcıda çalışan bir karar destek aracıdır. Seçilen il ve köy profili için şebeke uzatımı, güneş (off-grid/on-grid) ve rüzgarı deterministik bir finans modeliyle (CAPEX, NPV, geri dönüş, duyarlılık) ve etkileşimli bir harita ile karşılaştırır. Haritada ölçülen mesafe doğrudan şebeke maliyetine yansır. Derleme adımı ve sunucu yoktur: `index.html` dosyasını açmanız yeterlidir.

![Ekran görüntüsü](docs/screenshot.png)

## Özellikler

- **Finans modeli**: CAPEX, 15-25 yıllık iskontolu nakit akışı, NPV, geri dönüş, gerekçeli kaynak önerisi, duyarlılık senaryoları, CSV/JSON dışa aktarım.
- **81 il choropleth katmanı**, dört renklendirme (güneş GHI, rüzgar hızı, elektriksiz hane %, önerilen kaynak) ve "kapalı". Öneri katmanı, kaydırıcılar değişince her il için modeli yeniden çalıştırır.
- **Haritada mesafe ölçme**: önce köy, sonra en yakın şebeke noktası tıklanır; haversine mesafesi (yuvarlanır, 1-80 km ile sınırlı) modelin şebeke mesafesine yazılır ve sonuçlar güncellenir. Esc ile iptal.
- **Altlık seçici**: Esri World Topo (varsayılan), Esri World Imagery, OpenStreetMap.
- **İl arama** (Türkçe karakterden bağımsız), **ölçek çubuğu**, **tam ekran** (Fullscreen API).
- Seçili il için **VIIRS gece ışığı ısı haritası**.
- **TR / EN arayüz**; seçim `localStorage` içinde saklanır.

## Mimari

Sıralı düz `<script>` dosyaları (ES module ve bundler yok), bu yüzden `file://` ile de çalışır. Her şey `window.KES` ad alanı altındadır. Dosya ağacı için yukarıdaki "Architecture" bölümüne bakın; kısaca: `js/model.js` saf hesap fonksiyonları, `js/data.js` il verisi ve sabitler, `js/map.js` harita, `js/ui.js` arayüz, `js/i18n.js` dil, `js/geo.js` gömülü il sınırları, `tests/` birim testleri, `tools/` doğrulama araçları.

## Yöntem

Tüm finansal hesaplamalar deterministiktir; rastgele sayı üretici kullanılmaz, aynı girdi aynı çıktıyı verir. Model v11'den değiştirilmeden taşınmıştır ve `tools/verify.js` ile v11'e karşı doğrulanır. Ana varsayımlar: güneş PR 0,75; off-grid batarya CAPEX'in %35'i, 10. yılda yenilenir, yılda %2,5 kapasite kaybı; rüzgar için rüzgar hızı >= 4,0 m/s ve kapasite faktörü >= %15 (üst sınır %38); iskonto Fisher ilişkisiyle %8 reel oran ve senaryo enflasyonundan türetilen nominal oran; kur ÖGP (PPP) yoluyla enflasyon farkına göre gider; YEKDEM ilk 10 yıl. Tüm değerler yukarıdaki tabloda ve `js/data.js` içindeki `C` nesnesindedir.

## Veri kaynakları ve atıf

NASA POWER (GHI), ERA5 (rüzgar), NASA GIBS VIIRS Black Marble 2016 (gece ışıkları), EPDK 2024 (tarifeler), YEKDEM (alım garantisi). İl sınırları: (c) OpenStreetMap katkıcıları, ODbL 1.0, [cihadturhan/tr-geojson](https://github.com/cihadturhan/tr-geojson) üzerinden. Altlıklar: Esri World Topo / World Imagery ve OpenStreetMap. Harita motoru: Leaflet 1.9.4.

## Çalıştırma

`index.html` dosyasını tarayıcıda açın. Leaflet, altlık karoları, Google Fonts ve NASA VIIRS katmanı için internet bağlantısı gerekir.

## Test

Node.js 20+ gerekir, bağımlılık yoktur: `npm test` (veya `node --test tests/*.test.js`). v11 denkliği ve 81/81 il-poligon eşlemesi için `node tools/verify.js`.

## Sınırlamalar

İl düzeyinde ortalama veriler kullanılır; VIIRS katmanı tek bir 2016 kompozitidir; maliyet ve tarifeler gösterge niteliğindedir; bu araç yatırım tavsiyesi değildir. Lisans: henüz lisans dosyası yok.
