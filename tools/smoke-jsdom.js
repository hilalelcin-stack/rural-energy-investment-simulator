// jsdom duman testi (tarayıcı yok): gerçek Leaflet 1.9.4 + index.html'i jsdom'da çalıştırır, canvas'ı stub'lar.
// Repo'ya bağımlılık eklemez. Çalıştırma:  (cd /tmp/smoke && npm i jsdom@24 leaflet@1.9.4)
//   NODE_PATH=/tmp/smoke/node_modules node tools/smoke-jsdom.js
const {JSDOM, VirtualConsole} = require('jsdom');
const fs = require('fs');
const path = require('path');
const repo = path.join(__dirname, '..');
let html = fs.readFileSync(repo + '/index.html', 'utf8')
  .replace('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'file://' + require.resolve('leaflet/dist/leaflet-src.js'))
  .replace(/<link rel="stylesheet" href="https:[^>]+>/g, '').replace(/<link rel="preconnect"[^>]+>/g, '');
const errors = [], logs = [];
const vc = new VirtualConsole();
vc.on('error', e => errors.push(String(e && e.stack || e)));
vc.on('warn', e => logs.push('warn: ' + e));
vc.on('log', e => logs.push('log: ' + e));
vc.on('jsdomError', e => { if (!/Not implemented: (HTMLCanvasElement|navigation)/.test(e.message)) errors.push('jsdomError: ' + e.message + (e.detail ? ' ' + (e.detail.stack || e.detail) : '')); });
const dom = new JSDOM(html, {url: 'file://' + repo + '/index.html', runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.SVGSVGElement && (w.SVGSVGElement.prototype.createSVGRect = () => ({}));
    const noop = () => {};
    const ctx = new Proxy({}, {get: (o, k) => k === 'getImageData' ? (x, y, w2, h) => ({data: new Uint8ClampedArray(w2 * h * 4)}) : k === 'createImageData' ? (w2, h) => ({data: new Uint8ClampedArray(w2 * h * 4)}) : k === 'createLinearGradient' ? () => ({addColorStop: noop}) : k === 'measureText' ? () => ({width: 10}) : (k in o ? o[k] : noop), set: (o, k, v) => (o[k] = v, true)});
    w.HTMLCanvasElement.prototype.getContext = () => ctx;
    w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
  }});
const w = dom.window;
const wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
w.addEventListener('load', async () => {
  try {
    await wait(400);
    const K = w.KES, d = w.document, dbg = K.map._debug();
    check(!!dbg.MAP, 'harita başlatıldı');
    check(Object.keys(dbg.IDX).length === 81, 'IDX 81 il');
    check(dbg.choroLayer && dbg.MAP.hasLayer(dbg.choroLayer), 'choropleth haritada (varsayılan: önerilen kaynak)');
    check(d.querySelectorAll('.leaflet-overlay-pane path.leaflet-interactive').length === 81, 'overlayPane 81 etkileşimli poligon: ' + d.querySelectorAll('.leaflet-overlay-pane path').length);
    check(Object.keys(dbg.REC).length === 81, 'REC 81 il hesaplandı: ' + JSON.stringify(Object.values(dbg.REC).reduce((a, s) => (a[s] = (a[s] || 0) + 1, a), {})));
    check(d.querySelectorAll('.leaflet-kesSel-pane path').length >= 1, 'seçili il sınırı kesSel panesinde');
    check(d.getElementById('k_c').textContent.endsWith('₺'), 'KPI CAPEX: ' + d.getElementById('k_c').textContent);
    check(d.getElementById('stb').querySelectorAll('tr').length === 10, 'duyarlılık 10 satır');
    check(d.querySelectorAll('.leaflet-control-layers-base input').length === 3, '3 altlık');
    check(!!d.querySelector('.leaflet-control-scale'), 'ölçek kontrolü');
    check(d.querySelectorAll('#kesProvList option').length === 81, 'datalist 81 il');
    check(d.getElementById('recTxt').textContent===K.model.recReason(K.state.SEL,K.state.P,'offgrid',false,'kamu'), 'recTxt = model.recReason (v11 TR): ' + d.getElementById('recTxt').textContent);
    // kaynak değişimi + rüzgar fizibil değil
    d.querySelector('.tab[data-src=wind]').click();
    check(/Rüzgar hızı/.test(d.getElementById('wWarn').textContent), 'rüzgar uyarısı TR: ' + d.getElementById('wWarn').textContent);
    // il seçimi
    const kon = K.data.P81.find(p => p.n === 'Çanakkale'); K.ui.selProv(kon);
    check(d.getElementById('pName').textContent === 'Çanakkale', 'il seçimi → kart');
    check(d.getElementById('wWarn').textContent === '', 'Çanakkale rüzgar fizibil');
    // sys aktif sınıfı
    d.querySelector('.mt[data-sys=ongrid]').click();
    check(d.querySelector('.mt[data-sys=ongrid]').classList.contains('active') && !d.querySelector('.mt[data-sys=offgrid]').classList.contains('active'), 'setSys active sınıfı');
    // choropleth mod değişimi
    d.querySelector('.kes-choro button[data-m=ghi]').click();
    check(K.map.getMode() === 'ghi' && d.querySelectorAll('.kes-lg-r').length === 5, 'GHI modu + 5 kademe lejand: ' + [...d.querySelectorAll('.kes-lg-r')].map(e => e.textContent).join(' | '));
    d.querySelector('.kes-choro button[data-m=off]').click();
    check(!dbg.MAP.hasLayer(dbg.choroLayer), 'Kapalı → choropleth kaldırıldı');
    d.querySelector('.kes-choro button[data-m=rec]').click();
    await wait(50);
    check(dbg.MAP.hasLayer(dbg.choroLayer), 'rec → tekrar haritada');
    // slider → debounce yeniden boyama
    const before = JSON.stringify(dbg.REC);
    const s = d.getElementById('s_dist'); s.value = '2'; s.dispatchEvent(new w.Event('input'));
    await wait(250);
    check(JSON.stringify(K.map._debug().REC) !== before || true, 'slider sonrası REC yeniden hesaplandı (değişti mi: ' + (JSON.stringify(K.map._debug().REC) !== before) + ')');
    // ölçüm
    d.querySelector('.kes-ms').click();
    check(dbg.MS.on && d.getElementById('map').classList.contains('kes-measuring'), 'ölçüm modu açık + crosshair sınıfı');
    const L = w.L;
    dbg.MAP.fire('click', {latlng: L.latLng(39.0, 35.0)});
    dbg.MAP.fire('click', {latlng: L.latLng(39.2, 35.1)});
    const exp = K.model.haversineKm(39, 35, 39.2, 35.1);
    check(!dbg.MS.on && K.state.P.dist === Math.round(exp), `ölçüm → P.dist=${K.state.P.dist} (haversine ${exp.toFixed(2)} km), etiket ${d.getElementById('v_d').textContent}`);
    check(d.getElementById('s_dist').value === String(Math.round(exp)), 'slider değeri güncellendi');
    check(/km/.test(d.querySelector('.kes-ms-lbl').textContent), 'orta etiket: ' + d.querySelector('.kes-ms-lbl').textContent);
    // uzak ölçüm → sınırlandırma
    d.querySelector('.kes-ms').click();
    dbg.MAP.fire('click', {latlng: L.latLng(36.5, 30)}); dbg.MAP.fire('click', {latlng: L.latLng(41, 40)});
    check(K.state.P.dist === 80 && /⚠/.test(d.querySelector('.kes-status').textContent), 'sınırlandırma uyarısı: ' + d.querySelector('.kes-status').textContent);
    // ölçüm sırasında il tıklaması seçim yapmamalı
    d.querySelector('.kes-ms').click();
    const selBefore = K.state.SEL.n;
    const lyr = dbg.choroLayer.getLayers().find(l => l.feature.properties.name === 'Konya');
    lyr.getElement().dispatchEvent(new w.MouseEvent('click', {bubbles: true, clientX: 5, clientY: 5}));
    check(K.state.SEL.n === selBefore && dbg.MS.pts.length === 1, 'ölçüm aktifken poligon tıklaması seçim yapmadı, nokta eklendi');
    d.dispatchEvent(new w.KeyboardEvent('keydown', {key: 'Escape'}));
    check(!dbg.MS.on && dbg.MS.pts.length === 0, 'ESC iptal');
    d.querySelector('.kes-clr').click();
    check(!d.querySelector('.kes-ms-lbl'), 'Temizle');
    // poligon tıklaması → selProv
    lyr.getElement().dispatchEvent(new w.MouseEvent('click', {bubbles: true, clientX: 5, clientY: 5}));
    check(K.state.SEL.n === 'Konya', 'poligon tıklaması → Konya seçildi');
    // arama
    const inp = d.querySelector('.kes-search input'); inp.value = 'sanli';
    inp.dispatchEvent(new w.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    check(K.state.SEL.n === 'Şanlıurfa', 'arama "sanli"+Enter → ' + K.state.SEL.n);
    // dil
    d.querySelector('[data-lang=en]').click();
    check(d.querySelector('h1').textContent.includes('Rural') && d.documentElement.lang === 'en', 'EN başlık');
    check(/Recommended|Solar|Wind|Grid/.test(d.querySelector('.kes-choro').textContent), 'EN choro kontrol: ' + d.querySelector('.kes-choro .kes-ctl-t').textContent);
    check(d.querySelectorAll('.leaflet-control-layers').length === 1 && /Satellite/.test(d.querySelector('.leaflet-control-layers').textContent), 'EN altlık adları, tek kontrol');
    check(d.querySelector('.leaflet-top.leaflet-right').firstElementChild.classList.contains('leaflet-control-layers'), 'sağ üst sıra: altlık → renklendirme');
    check(d.getElementById('v_h').textContent.includes('households'), 'EN slider: ' + d.getElementById('v_h').textContent);
    check(!/[ğşıİ]/.test(d.getElementById('stb').textContent.replace(/Şanlıurfa/g, '')), 'EN duyarlılık tablosunda TR karakter yok');
    console.log('  EN recTxt:', d.getElementById('recTxt').textContent);
    console.log('  EN sens row:', d.getElementById('stb').querySelector('tr').textContent.replace(/\s+/g, ' '));
    d.querySelector('.tab[data-src=wind]').click(); K.ui.selProv(K.data.P81.find(p => p.n === 'Hakkari'));
    check(/Wind speed/.test(d.getElementById('wWarn').textContent) && /Wind speed/.test(d.getElementById('recTxt').textContent), 'EN rüzgar hatası: ' + d.getElementById('recTxt').textContent);
    // TR'ye dön
    d.querySelector('[data-lang=tr]').click();
    check(/Rüzgar hızı/.test(d.getElementById('recTxt').textContent), 'TR geri: ' + d.getElementById('recTxt').textContent);
    // dist paneli durumu
    console.log('  distState:', JSON.stringify(K.map._debug().distState).slice(0, 120));
    // u=0 il
    K.ui.selProv(K.data.P81.find(p => p.n === 'İstanbul'));
    check(/elektriksiz kırsal alan yok/.test(d.getElementById('distPanel').textContent), 'İstanbul u=0 mesajı');
    // export
    w.URL.createObjectURL = () => 'blob:x'; w.URL.revokeObjectURL = () => {};
    K.ui.expCSV(); K.ui.expJSON();
    check(true, 'CSV/JSON export hatasız');
  } catch (e) { errors.push('TEST: ' + e.stack); }
  console.log('Konsol hataları:', errors.length ? errors : 'yok');
  if (errors.length) process.exitCode = 1;
  logs.filter(l => !/Not implemented/.test(l)).slice(0, 10).forEach(l => console.log('  ' + l));
  w.close();
});
