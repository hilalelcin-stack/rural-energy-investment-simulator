/* js/i18n.js — TR/EN dil desteği. KES.i18n.t(key,vars) şablonlu çeviri ({ad} yer tutucuları),
 * setLang('tr'|'en') dili değiştirip DOM'daki data-i18n / data-i18n-html / data-i18n-title /
 * data-i18n-ph öznitelikli öğeleri günceller ve onChange dinleyicilerini çağırır.
 * Seçim localStorage'da saklanır (try/catch). Varsayılan TR. İl ve iklim adları çevrilmez.
 * Node'da require edilebilir (DOM'a yalnızca tarayıcıda dokunur) — tools/verify.js kullanır.
 */
(function(root){
'use strict';
const KES=root.KES=root.KES||{};
const LS_KEY='kes.lang';

const DICT={
tr:{
  'app.title':'Kırsal Enerji Simülatörü v12',
  'hdr.h1':'⚡ Kırsal Enerji Yatırım ve Karar Destek Simülatörü',
  'hdr.sub':'Türkiye 81 İl · Güneş / Rüzgar / Şebeke · NASA POWER + ERA5 + EPDK 2024 + YEKDEM',
  'hdr.lang':'Dil',
  'map.title':'Türkiye Fiziki Haritası — İl Seçimi & Elektriksiz Bölgeler',
  'rec.title':'📊 Öneri Gerekçesi',
  'src.title':'Kaynak & Sistem',
  'src.solar':'☀️ Güneş','src.wind':'💨 Rüzgar','src.grid':'🔌 Şebeke',
  'inv.kamu':'🏛 Kamu','inv.ozel':'🏗 Özel',
  'inv.title':'Yatırımcı: Kamu (tüm satış geliri) / Özel (fiyat − PTF marjı)',
  'yek.lbl':'<b>YEKDEM</b> — 10 yıl devlet alım garantisi (On-Grid) · Güneş 0.133$/kWh · Rüzgar 0.073$/kWh',
  'sd.solar':'GHI\'ye göre boyutlandırılır. Off-Grid: batarya degradasyonu (%2.5/yıl, yr1-9) + yr10 yenileme. On-Grid: fazla üretim şebekeye satılır.',
  'sd.wind':'[FIX] CF<%15 → fizibil değil. Tam sayı türbin (Math.ceil). Fazla kapasite On-Grid\'de satılır.',
  'sd.grid':'%60 USD malzeme + %40 TL işçilik. Kur artışı şebekeyi de etkiler. Tüketim artışı şebeke kapasite aşımını öne çeker.',
  'note.grid':'💡 Kur artışı şebekeyi de etkiler (%60 USD). Tüketim artışı trafo kapasite aşımını öne çeker.',
  'ctl.title':'Kontrol Değişkenleri',
  'sl.hane':'Hane Sayısı','sl.egim':'Arazi Eğimi','sl.dist':'Şebekeye Mesafe','sl.price':'Elektrik Satış Fiyatı',
  'sl.ptf':'PTF — Toptan Maliyet','sl.kur':'Dolar/TL Kuru','sl.kur.n':'(PPP ile büyür)','sl.enf':'Yıllık Enflasyon',
  'sl.nuf':'Nüfus Artış Oranı','sl.cg':'Tüketim Artışı','sl.cg.n':'(elektrifikasyon)','sl.yil':'Analiz Süresi',
  'sl.dist.hint':'📏 Haritadaki "Mesafe Ölç" aracıyla da ayarlanabilir.',
  'u.hane':'hane','u.yil':'yıl','u.pyil':'%/yıl',
  'res.title':'Simülasyon Sonuçları',
  'kpi.capex':'Başlangıç Yatırımı','kpi.roi':'Geri Dönüş Süresi','kpi.npv':'Net Bugünkü Değer',
  'kpi.rev1':'1. Yıl Geliri','kpi.prod':'Yıllık Üretim (MWh)','kpi.rec':'Optimum Kaynak','kpi.nf':'Fizibil Değil',
  'tip.capex':'CAPEX: Güneş/Rüzgar = USD×kur(y0). Şebeke = %60 USD×kur + %40 TL. Kur artınca her ikisi pahalanır.',
  'tip.roi':'Geri Dönüş Süresi. Off-Grid güneşte 10. yıl batarya yenileme + yıllık %2.5 kapasite düşüşü dahil.',
  'tip.npv':'NPV: Nominal nakit akışı Fisher ile indirgenir (rNom=(1+%8)×(1+enf)-1). Kur PPP ile büyür: kurYr=kur×((1+enf)/1.03)^yr.',
  'tip.rec':'Tüm kaynaklar NPV ile karşılaştırılır. Rüzgar CF<%15 → fizibilite dışı. NaN/Infinity koruması aktif.',
  'npv.title':'NPV Eğrisi','chart.be':'kâra geçiş →',
  'sens.title':'Duyarlılık Analizi',
  'sens.info':'💡 Her satırda yalnızca bir faktör değiştirilir. Kur artışı hem güneş/rüzgar hem şebeke maliyetini artırır. Tüketim artışı şebeke kapasite aşım yılını öne çeker. Rüzgar CF<%15 → fizibilite dışı gösterilir.',
  'th.sc':'Senaryo','th.ch':'Değişim','th.ap':'Uygulanan','th.capex':'CAPEX','th.roi':'Geri Dönüş','th.npv':'NPV','th.res':'Sonuç',
  'sc.base':'Baz Senaryo','sc.fx':'Döviz Krizi','sc.fx.d':'Kur +%25','sc.inf':'Enflasyon Şoku','sc.inf.d':'Enfl. +20p',
  'sc.ptf':'PTF Artışı','sc.ptf.d':'PTF +2 TL','sc.pop':'Nüfus Patlaması','sc.pop.d':'+3%/yıl',
  'sc.cg':'Tüketim Artışı','sc.cg.d':'Elekf. +3%','sc.slope':'Sarp Arazi','sc.slope.d':'Eğim +15°',
  'sc.far':'Uzak Köy','sc.far.d':'Mesafe ×2','sc.cloud':'Bulutlu Yıl','sc.cloud.d':'GHI -%10',
  'sc.yek':'YEKDEM','sc.yek.d':'Garanti','sc.yek.uv':'0.133$/kWh·10y','sc.base.uv':'{h}h,{e}°,{d}km',
  'st.ok':'✅ Kârlı','st.long':'⚠ Uzun','st.loss':'❌ Zararlı',
  'dur.y':'y','dur.m':'ay',
  'card.cl':'İklim','card.el':'Rakım','card.ghi':'GHI (NASA)','card.w':'Rüzgar (ERA5)','card.t':'Arazi','card.kwp':'Panel ihtiyacı',
  'u.ghi':'kWh/m²/yıl','u.kwph':'kWp/hane',
  'terr.1':'Düz','terr.2':'Engebeli','terr.3':'Dağlık',
  'une.t':'kırsal hanede şebeke elektriği yok · il sınırı içi gösterilmektedir',
  'une.ok':'✅ Tüm kırsal hanelere şebeke ulaşmış',
  'err.capex':'CAPEX hesaplanamadı','err.calc':'Hesaplama hatası',
  // model metinleri (model.js MSG_TR ile birebir aynı olmalı)
  'wind.low':'Rüzgar hızı {w} m/s — minimum eşiğin ({min} m/s) altında.',
  'wind.cf':'Rüzgar CF %{cf} — ticari eşiğin (%{min}) altında. Bu ilde rüzgar fizibil değildir.',
  'rec.solar.kwp':"{n}'de {kwp} kWp/hane gerekli (GHI {ghi}).",
  'rec.solar.far':'Şebeke {d} km uzak → hat {gc} > güneş {sc}.',
  'rec.solar.npv':'Güneş NPV ({snpv}) > şebeke ({gnpv}).',
  'rec.solar.off':'Off-Grid: batarya degradasyonu (%2.5/yıl) + 10. yıl yenileme dahil.',
  'rec.grid.npv':'Şebeke NPV ({gnpv}) > güneş ({snpv}).',
  'rec.grid.cost':'Hat maliyeti {gc} < güneş {sc}.',
  'rec.grid.upg':'Uyarı: {y}. yılda trafo kapasitesi aşılacak (tüketim artışı dahil).',
  'rec.wind':'Rüzgar CF %{cf} — NPV {wnpv} en yüksek.',
  'rec.yek':'YEKDEM aktif: ilk {n} yıl garantili fiyat.',
  'rec.none':'Parametreleri ayarlayın.',
  // harita
  'mk.tt':'<b>{n}</b> · GHI: {ghi} · Rüzgar: {w} m/s · {cl}',
  'bl.topo':'Esri Topoğrafik','bl.sat':'Esri Uydu','bl.osm':'OpenStreetMap',
  'ch.title':'Renklendir','ch.ghi':'Güneş (GHI)','ch.wind':'Rüzgar (m/s)','ch.une':'Elektriksiz %','ch.rec':'Önerilen Kaynak','ch.off':'Kapalı',
  'ch.lg.ghi':'GHI (kWh/m²/yıl)','ch.lg.wind':'Rüzgar hızı (m/s)','ch.lg.une':'Elektriksiz kırsal hane (%)','ch.lg.rec':'Önerilen kaynak (mevcut parametreler)',
  'ch.nogeo':'İl sınırları yüklenemedi — renklendirme devre dışı.',
  'ch.tt.rec':'Önerilen: {s}','ch.tt.une':'Elektriksiz kırsal hane: %{u}',
  'ms.btn':'📏 Mesafe Ölç','ms.clear':'Temizle','ms.title':'Şebekeye mesafeyi haritada ölç',
  'ms.s1':'1) Köy/yerleşim noktasına tıklayın (ESC: iptal)','ms.s2':'2) En yakın şebeke/trafo noktasına tıklayın (ESC: iptal)',
  'ms.res':'Ölçülen: {km} km → Şebekeye Mesafe = {d} km',
  'ms.clamp':'⚠ Ölçülen {km} km aralık dışı (1–80 km) → Şebekeye Mesafe = {d} km olarak sınırlandı.',
  'ms.p1':'Köy / yerleşim','ms.p2':'Şebeke / trafo',
  'sr.ph':'İl ara…','sr.none':'Eşleşme yok','sr.title':'İl ara (Türkçe karakter duyarsız) — Enter: ilk eşleşme',
  'fs.title':'Tam ekran',
  'lg.title':'Elektriksiz Yoğunluk','lg.el':'Elektrikli','lg.1':'Düşük','lg.2':'Orta','lg.3':'Yüksek','lg.4':'Çok Yüksek',
  'dist.hint':'İle tıklayınca ilçe bilgisi görünür',
  'dist.none':'✅ Bu ilde elektriksiz kırsal alan yok',
  'dist.nobound':'İl sınırı yüklenemedi.','dist.badbound':'İl sınırı geçersiz.',
  'dist.loading':'⏳ NASA VIIRS gece ışıkları yükleniyor...','dist.bbox':'İl sınırı bbox bilgisi uygun değil.',
  'dist.err':'⚠ NASA VIIRS verisi yüklenemedi.','dist.err.why':'Sebep: {msg}.','dist.err.net':'İnternet bağlantınızı kontrol edin.',
  'dist.tile':'Tile {z}/{y}/{x} yüklenemedi','dist.empty':'İl sınırı boş.',
  'dist.tt':'Elektriksiz Bölgeler — Yön Dağılımı ({n})','dist.src':'NASA VIIRS Black Marble · en karanlık %u kadarı',
  'dist.th1':'Bölge (İl – Yön)','dist.th2':'Elektriksiz km²','dist.th3':'İl payı',
  'dist.lit':'{n} – Aydınlık alanlar (elektrikli)','dist.litv':'{v} km² elektrikli',
  'dist.foot':'İl, NASA VIIRS gece ışıkları uydu verisinin en karanlık %{u} pikselleri boyanır (= ilin resmî elektriksiz oranı). Geri kalan {r}% alan aydınlık → elektrikli kabul edilir. Boyalı bölge içinde 4 yoğunluk seviyesi (Düşük → Çok Yüksek) gerçek karanlık derinliğine göre dağıtılır. Yöntem deterministiktir, rastgelelik içermez.',
  'dir.0':'Kuzey','dir.1':'Kuzeydoğu','dir.2':'Doğu','dir.3':'Güneydoğu','dir.4':'Güney','dir.5':'Güneybatı','dir.6':'Batı','dir.7':'Kuzeybatı',
  // dışa aktarım (CSV etiketleri)
  'csv.prov':'İl','csv.wind':'Rüzgar','csv.src':'Kaynak','csv.sys':'Sistem','csv.inv':'Yatırımcı','csv.on':'Açık','csv.off':'Kapalı',
  'csv.hane':'Hane','csv.egim':'Eğim','csv.dist':'Mesafe','csv.price':'Fiyat','csv.kur':'Kur0','csv.enf':'Enflasyon',
  'csv.nuf':'Nüfus','csv.cg':'TüketimArtış','csv.yil':'Süre','csv.roi':'GeriDönüş',
  'csv.hdr':'Yıl,Gelir,Bakım,EkMaliyet,İsk.Nakit,Küm.NPV'
},
en:{
  'app.title':'Rural Energy Simulator v12',
  'hdr.h1':'⚡ Rural Energy Investment & Decision-Support Simulator',
  'hdr.sub':'Türkiye 81 Provinces · Solar / Wind / Grid · NASA POWER + ERA5 + EPDK 2024 + YEKDEM',
  'hdr.lang':'Language',
  'map.title':'Türkiye Physical Map — Province Selection & Unelectrified Areas',
  'rec.title':'📊 Recommendation Rationale',
  'src.title':'Source & System',
  'src.solar':'☀️ Solar','src.wind':'💨 Wind','src.grid':'🔌 Grid',
  'inv.kamu':'🏛 Public','inv.ozel':'🏗 Private',
  'inv.title':'Investor: Public (full sales revenue) / Private (price − PTF margin)',
  'yek.lbl':'<b>YEKDEM</b> — 10-year state feed-in guarantee (On-Grid) · Solar 0.133$/kWh · Wind 0.073$/kWh',
  'sd.solar':'Sized by GHI. Off-Grid: battery degradation (2.5%/yr, yr1-9) + yr10 replacement. On-Grid: surplus is sold to the grid.',
  'sd.wind':'[FIX] CF<15% → not feasible. Whole turbines (Math.ceil). Surplus capacity is sold On-Grid.',
  'sd.grid':'60% USD materials + 40% TRY labour. Exchange-rate rises affect the grid too. Consumption growth brings grid capacity overrun forward.',
  'note.grid':'💡 Exchange-rate rises affect the grid too (60% USD). Consumption growth brings transformer overload forward.',
  'ctl.title':'Control Variables',
  'sl.hane':'Households','sl.egim':'Terrain Slope','sl.dist':'Distance to Grid','sl.price':'Electricity Sale Price',
  'sl.ptf':'PTF — Wholesale Cost','sl.kur':'USD/TRY Rate','sl.kur.n':'(grows with PPP)','sl.enf':'Annual Inflation',
  'sl.nuf':'Population Growth','sl.cg':'Consumption Growth','sl.cg.n':'(electrification)','sl.yil':'Analysis Period',
  'sl.dist.hint':'📏 Can also be set with the map\'s "Measure Distance" tool.',
  'u.hane':'households','u.yil':'yr','u.pyil':'%/yr',
  'res.title':'Simulation Results',
  'kpi.capex':'Initial Investment','kpi.roi':'Payback Period','kpi.npv':'Net Present Value',
  'kpi.rev1':'Year-1 Revenue','kpi.prod':'Annual Production (MWh)','kpi.rec':'Optimal Source','kpi.nf':'Not Feasible',
  'tip.capex':'CAPEX: Solar/Wind = USD×rate(y0). Grid = 60% USD×rate + 40% TRY. Both get more expensive as the rate rises.',
  'tip.roi':'Payback period. Off-Grid solar includes year-10 battery replacement + 2.5%/yr capacity loss.',
  'tip.npv':'NPV: nominal cash flow discounted with Fisher (rNom=(1+8%)×(1+inf)-1). Rate grows with PPP: rateYr=rate×((1+inf)/1.03)^yr.',
  'tip.rec':'All sources are compared by NPV. Wind CF<15% → infeasible. NaN/Infinity guard active.',
  'npv.title':'NPV Curve','chart.be':'break-even →',
  'sens.title':'Sensitivity Analysis',
  'sens.info':'💡 Only one factor changes per row. A higher exchange rate raises both solar/wind and grid costs. Consumption growth brings the grid capacity-overrun year forward. Wind CF<15% is shown as infeasible.',
  'th.sc':'Scenario','th.ch':'Change','th.ap':'Applied','th.capex':'CAPEX','th.roi':'Payback','th.npv':'NPV','th.res':'Result',
  'sc.base':'Base Case','sc.fx':'Currency Crisis','sc.fx.d':'Rate +25%','sc.inf':'Inflation Shock','sc.inf.d':'Infl. +20pp',
  'sc.ptf':'PTF Increase','sc.ptf.d':'PTF +2 TRY','sc.pop':'Population Boom','sc.pop.d':'+3%/yr',
  'sc.cg':'Consumption Growth','sc.cg.d':'Electr. +3%','sc.slope':'Steep Terrain','sc.slope.d':'Slope +15°',
  'sc.far':'Remote Village','sc.far.d':'Distance ×2','sc.cloud':'Cloudy Year','sc.cloud.d':'GHI -10%',
  'sc.yek':'YEKDEM','sc.yek.d':'Guarantee','sc.yek.uv':'0.133$/kWh·10y','sc.base.uv':'{h}hh,{e}°,{d}km',
  'st.ok':'✅ Profitable','st.long':'⚠ Long','st.loss':'❌ Loss-making',
  'dur.y':'y','dur.m':'mo',
  'card.cl':'Climate','card.el':'Elevation','card.ghi':'GHI (NASA)','card.w':'Wind (ERA5)','card.t':'Terrain','card.kwp':'Panel need',
  'u.ghi':'kWh/m²/yr','u.kwph':'kWp/household',
  'terr.1':'Flat','terr.2':'Rolling','terr.3':'Mountainous',
  'une.t':'of rural households have no grid electricity · shown within the province boundary',
  'une.ok':'✅ The grid reaches all rural households',
  'err.capex':'CAPEX could not be calculated','err.calc':'Calculation error',
  'wind.low':'Wind speed {w} m/s — below the minimum threshold ({min} m/s).',
  'wind.cf':'Wind CF {cf}% — below the commercial threshold ({min}%). Wind is not feasible in this province.',
  'rec.solar.kwp':'{n} needs {kwp} kWp/household (GHI {ghi}).',
  'rec.solar.far':'Grid is {d} km away → line {gc} > solar {sc}.',
  'rec.solar.npv':'Solar NPV ({snpv}) > grid ({gnpv}).',
  'rec.solar.off':'Off-Grid: battery degradation (2.5%/yr) + year-10 replacement included.',
  'rec.grid.npv':'Grid NPV ({gnpv}) > solar ({snpv}).',
  'rec.grid.cost':'Line cost {gc} < solar {sc}.',
  'rec.grid.upg':'Warning: transformer capacity will be exceeded in year {y} (incl. consumption growth).',
  'rec.wind':'Wind CF {cf}% — highest NPV {wnpv}.',
  'rec.yek':'YEKDEM active: guaranteed price for the first {n} years.',
  'rec.none':'Adjust the parameters.',
  'mk.tt':'<b>{n}</b> · GHI: {ghi} · Wind: {w} m/s · {cl}',
  'bl.topo':'Esri Topographic','bl.sat':'Esri Satellite','bl.osm':'OpenStreetMap',
  'ch.title':'Color by','ch.ghi':'Solar (GHI)','ch.wind':'Wind (m/s)','ch.une':'Unelectrified %','ch.rec':'Recommended Source','ch.off':'Off',
  'ch.lg.ghi':'GHI (kWh/m²/yr)','ch.lg.wind':'Wind speed (m/s)','ch.lg.une':'Unelectrified rural households (%)','ch.lg.rec':'Recommended source (current parameters)',
  'ch.nogeo':'Province boundaries could not be loaded — choropleth disabled.',
  'ch.tt.rec':'Recommended: {s}','ch.tt.une':'Unelectrified rural households: {u}%',
  'ms.btn':'📏 Measure Distance','ms.clear':'Clear','ms.title':'Measure the distance to the grid on the map',
  'ms.s1':'1) Click the village/settlement (ESC: cancel)','ms.s2':'2) Click the nearest grid/transformer point (ESC: cancel)',
  'ms.res':'Measured: {km} km → Distance to Grid = {d} km',
  'ms.clamp':'⚠ Measured {km} km is out of range (1–80 km) → Distance to Grid clamped to {d} km.',
  'ms.p1':'Village / settlement','ms.p2':'Grid / transformer',
  'sr.ph':'Search province…','sr.none':'No match','sr.title':'Search province (diacritic-insensitive) — Enter: first match',
  'fs.title':'Fullscreen',
  'lg.title':'Unelectrified Intensity','lg.el':'Electrified','lg.1':'Low','lg.2':'Medium','lg.3':'High','lg.4':'Very High',
  'dist.hint':'Click a province to see district details',
  'dist.none':'✅ No unelectrified rural area in this province',
  'dist.nobound':'Province boundary could not be loaded.','dist.badbound':'Province boundary is invalid.',
  'dist.loading':'⏳ Loading NASA VIIRS night lights...','dist.bbox':'Province bounding box is not usable.',
  'dist.err':'⚠ NASA VIIRS data could not be loaded.','dist.err.why':'Reason: {msg}.','dist.err.net':'Check your internet connection.',
  'dist.tile':'Tile {z}/{y}/{x} could not be loaded','dist.empty':'Province boundary is empty.',
  'dist.tt':'Unelectrified Areas — Directional Breakdown ({n})','dist.src':'NASA VIIRS Black Marble · darkest u%',
  'dist.th1':'Area (Province – Direction)','dist.th2':'Unelectrified km²','dist.th3':'Share',
  'dist.lit':'{n} – Lit areas (electrified)','dist.litv':'{v} km² electrified',
  'dist.foot':'The darkest {u}% of NASA VIIRS night-light pixels in the province are shaded (= the official unelectrified share). The remaining {r}% is lit → treated as electrified. Within the shaded area, 4 intensity levels (Low → Very High) follow the actual darkness depth. The method is deterministic, with no randomness.',
  'dir.0':'North','dir.1':'Northeast','dir.2':'East','dir.3':'Southeast','dir.4':'South','dir.5':'Southwest','dir.6':'West','dir.7':'Northwest',
  'csv.prov':'Province','csv.wind':'Wind','csv.src':'Source','csv.sys':'System','csv.inv':'Investor','csv.on':'On','csv.off':'Off',
  'csv.hane':'Households','csv.egim':'Slope','csv.dist':'Distance','csv.price':'Price','csv.kur':'Rate0','csv.enf':'Inflation',
  'csv.nuf':'Population','csv.cg':'ConsumptionGrowth','csv.yil':'Period','csv.roi':'Payback',
  'csv.hdr':'Year,Revenue,Maintenance,Extra,Disc.Cash,Cum.NPV'
}};

let LANG='tr';
const listeners=[];

function fmt(s,v){return String(s).replace(/\{(\w+)\}/g,(m,k)=>v&&k in v?String(v[k]):m)}
function t(key,vars){
  const d=DICT[LANG];
  const s=(d&&key in d)?d[key]:(key in DICT.tr?DICT.tr[key]:key);
  return fmt(s,vars);
}
function getLang(){return LANG}

// DOM'daki statik metinleri güncelle
function apply(scope){
  if(typeof document==='undefined')return;
  const r=scope||document;
  r.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.getAttribute('data-i18n'))});
  r.querySelectorAll('[data-i18n-html]').forEach(el=>{el.innerHTML=t(el.getAttribute('data-i18n-html'))});
  r.querySelectorAll('[data-i18n-title]').forEach(el=>{el.title=t(el.getAttribute('data-i18n-title'))});
  r.querySelectorAll('[data-i18n-ph]').forEach(el=>{el.placeholder=t(el.getAttribute('data-i18n-ph'))});
  if(!scope){
    document.documentElement.lang=LANG;
    document.title=t('app.title');
    r.querySelectorAll('[data-lang]').forEach(b=>b.classList.toggle('active',b.getAttribute('data-lang')===LANG));
  }
}

// silent: DOM/localStorage/dinleyicilere dokunma (Node testleri)
function setLang(lang,silent){
  LANG=DICT[lang]?lang:'tr';
  if(silent)return;
  try{root.localStorage&&root.localStorage.setItem(LS_KEY,LANG)}catch(e){}
  apply();
  listeners.forEach(fn=>{try{fn(LANG)}catch(e){console.error(e)}});
}
function onChange(fn){listeners.push(fn)}
function init(){
  let l='tr';
  try{const s=root.localStorage&&root.localStorage.getItem(LS_KEY);if(s&&DICT[s])l=s}catch(e){}
  LANG=l;apply();
}

KES.i18n={t,setLang,getLang,apply,onChange,init,DICT};
if(typeof module!=='undefined'&&module.exports)module.exports=KES.i18n;
})(typeof window!=='undefined'?window:globalThis);
