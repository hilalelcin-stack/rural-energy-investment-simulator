# Changelog

## v12 (branch `v12-gis`)

### Added
- 81-province choropleth (GHI, wind, unelectrified %, recommended source) with legend and hover tooltips.
- On-map distance measurement that sets the grid distance (clamped to 1-80 km); Esc cancels.
- Base-map switcher (Esri Topo, Esri Imagery, OpenStreetMap), province search, scale bar, fullscreen.
- TR/EN interface with `localStorage` persistence.
- Embedded province boundaries (`js/geo.js`, from `data/tr-provinces.geojson`; OpenStreetMap contributors, ODbL).
- Unit tests (`tests/model.test.js`), v11-equivalence tooling (`tools/`), `package.json` test script.
- Bilingual README with architecture, method and attribution.

### Changed
- Single-file `index.html` (v11) split into `css/style.css` and `js/{i18n,data,geo,model,map,ui}.js`; plain scripts, no ES modules, works from `file://`; globals gathered under `window.KES`.
- Inline `onclick` handlers replaced with `addEventListener`.
- `js/model.js` is usable in Node via `require`; text-producing functions accept an optional translator.

### Removed
- Dead code: `activeVL`, `buildGeom` stub, unused `.merkez` branch, unused `DCNT` table; `setSys` active-class handling fixed.

### Unchanged
- Financial model behaviour: identical output to v11 for the same input (checked by `tools/verify.js`).

## v11
- Single-file `index.html` simulator: finance model, Leaflet map with NASA VIIRS province heat map, Turkish UI.
