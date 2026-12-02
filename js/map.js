/* js/map.js — Leaflet harita katmanı: altlıklar (Esri Topo / Esri Uydu / OSM), 81 il choropleth'i,
 * il marker'ları, seçili il sınırı, NASA VIIRS il içi ısı haritası (v11 loadDistricts mantığı aynen),
 * mesafe ölçme aracı (şebekeye mesafe), il arama, ölçek ve tam ekran (Fullscreen API).
 * Durumu KES.state'ten okur, seçim/mesafe değişikliklerini KES.ui'ye bildirir (çalışma anında çözülür).
 * İl↔poligon eşleme fonksiyonları saf olduğu için Node'da da require edilebilir (tools/verify.js).
 */
(function(root){
'use strict';
const KES=root.KES=root.KES||{};
const t=(k,v)=>(KES.i18n?KES.i18n.t(k,v):k);
const P81s=()=>KES.data.P81;

// ════════════════════════════════════
// İL ↔ POLİGON EŞLEME (saf)
// ════════════════════════════════════
// GeoJSON'daki farklı yazımlar → P81 adı (normalize edilmiş hâlde)
const ALIAS={afyon:'afyonkarahisar',icel:'mersin','k.maras':'kahramanmaras',kmaras:'kahramanmaras'};
const FOLD={ğ:'g',ş:'s',ı:'i',ö:'o',ü:'u',ç:'c',â:'a',î:'i',û:'u'};
function normName(s){
  return String(s||'').replace(/İ/g,'i').replace(/I/g,'ı').toLowerCase()
    .replace(/[ğşıöüçâîû]/g,c=>FOLD[c]).normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
}
// { il id → feature }. Öncelik: normalize isim (+ALIAS) → properties.id (plaka) → 5 harf öneki.
function buildIndex(geo,P81){
  const idx={},used=new Set();
  if(!geo||!Array.isArray(geo.features))return idx;
  const byName={};
  P81.forEach(p=>{byName[normName(p.n)]=p});
  const feats=geo.features.filter(f=>f&&f.geometry);
  feats.forEach(f=>{
    const pr=f.properties||{};
    let nm=normName(pr.name||pr.NAME||pr.il||'');
    if(ALIAS[nm])nm=ALIAS[nm];
    const p=byName[nm];
    if(p&&!idx[p.id]){idx[p.id]=f;used.add(f)}
  });
  feats.forEach(f=>{
    if(used.has(f))return;
    const id=parseInt((f.properties||{}).id,10);
    if(id>=1&&id<=81&&!idx[id]){idx[id]=f;used.add(f)}
  });
  P81.forEach(p=>{
    if(idx[p.id])return;
    const k=normName(p.n).substring(0,5);
    const f=feats.find(x=>!used.has(x)&&normName((x.properties||{}).name).startsWith(k));
    if(f){idx[p.id]=f;used.add(f)}
  });
  return idx;
}
// Türkçe karakter duyarsız il arama: tam eşleşme > önek > içerir
function findProvs(q){
  const n=normName(q);if(!n)return[];
  const P81=P81s();
  const ex=P81.filter(p=>normName(p.n)===n);
  const pre=P81.filter(p=>!ex.includes(p)&&normName(p.n).startsWith(n));
  const inc=P81.filter(p=>!ex.includes(p)&&!pre.includes(p)&&normName(p.n).includes(n));
  return ex.concat(pre,inc);
}

// ════════════════════════════════════
// DURUM
// ════════════════════════════════════
let MAP=null,MLG=null,layersCtl=null,choroCtl=null,toolsCtl=null,vLegendCtl=null;
const BASE={};
let GEO=null,IDX={},FEAT2PROV=new Map(),geoFailed=false;
let choroLayer=null,choroMode='rec',choroKey='',choroTimer=null,recKey='',REC={};
let activePL=null,distLG=null,distReq=0,distState={kind:'msg',key:'dist.hint'};
const MS={on:false,pts:[],layers:[],tmp:null,status:null};

const REC_COL={solar:'#e6a817',wind:'#58a6ff',grid:'#8b949e'};
const PAL={
  ghi:['#fff3c4','#fcd581','#f5a742','#e0702b','#b33a1d'],
  wind:['#e0f3f8','#abd9e9','#74add1','#4575b4','#313695'],
  une:['#fee5d9','#fcae91','#fb6a4a','#de2d26','#a50f15']
};
const FIELD={ghi:'ghi',wind:'w',une:'u'};
const DEC={ghi:0,wind:1,une:0};
function valRange(mode){
  const v=P81s().map(p=>p[FIELD[mode]]);
  return{min:Math.min(...v),max:Math.max(...v)};
}
function classOf(mode,v){
  const r=valRange(mode),span=(r.max-r.min)||1;
  return Math.max(0,Math.min(4,Math.floor((v-r.min)/span*5)));
}

// ════════════════════════════════════
// BAŞLATMA
// ════════════════════════════════════
function init(){
  if(typeof L==='undefined')throw new Error('Leaflet yüklenemedi');
  MAP=L.map('map',{zoomControl:true,maxZoom:18}).setView([39,35],5.8);
  // Katman sırası: tile(200) < choropleth(overlayPane 400) < VIIRS(450) < seçili sınır(460) < ölçüm(470) < marker(600)
  // Üst panelerdeki SVG kökleri alttaki choropleth'in fare olaylarını engellemesin diye pointer-events:none.
  [['kesViirs',450],['kesSel',460],['kesMeas',470]].forEach(([n,z])=>{
    const p=MAP.createPane(n);p.style.zIndex=z;p.style.pointerEvents='none';
  });
  const blank='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScAAAAAElFTkSuQmCC';
  // Esri World Topo Map: kabartma + yükselti renklendirmesi + Türkçe yer adları (v11 varsayılanı)
  BASE.topo=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',{
    attribution:'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community',
    maxNativeZoom:17,maxZoom:18,keepBuffer:4,crossOrigin:true,errorTileUrl:blank});
  BASE.sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{
    attribution:'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    maxNativeZoom:18,maxZoom:18,keepBuffer:4,crossOrigin:true,errorTileUrl:blank});
  BASE.osm=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    maxZoom:18,keepBuffer:4,errorTileUrl:blank});
  BASE.topo.addTo(MAP);
  MLG=L.layerGroup().addTo(MAP);
  L.control.scale({metric:true,imperial:false,position:'bottomleft'}).addTo(MAP);
  addToolsControl();
  addVLegend();
  MAP.on('click',e=>{if(MS.on)msAdd(e.latlng)});
  MAP.on('mousemove',e=>{if(MS.on&&MS.pts.length===1&&MS.tmp)MS.tmp.setLatLngs([MS.pts[0],e.latlng])});
  document.addEventListener('keydown',e=>{if((e.key==='Escape'||e.key==='Esc')&&MS.on)msClear()});
  ['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,onFS));
  setupGeo();
  buildTopRight();
  buildMk();
  if(KES.i18n)KES.i18n.onChange(onLang);
}

function invalidate(){if(MAP)MAP.invalidateSize()}

// ════════════════════════════════════
// GEOJSON — önce gömülü js/geo.js, yoksa yerel dosya, sonra CDN; hepsi başarısızsa choropleth devre dışı
// ════════════════════════════════════
function setupGeo(){
  if(KES.geo&&Array.isArray(KES.geo.features)){useGeo(KES.geo,false);return}
  const urls=['data/tr-provinces.geojson','https://cdn.jsdelivr.net/gh/cihadturhan/tr-geojson@master/geo/tr-cities-utf8.json'];
  (async()=>{
    for(const u of urls){
      try{
        const r=await fetch(u);if(!r.ok)continue;
        const j=await r.json();
        if(j&&Array.isArray(j.features)){useGeo(j,true);return}
      }catch(e){/* sonraki kaynağı dene */}
    }
    console.warn('Province GeoJSON yüklenemedi');
    geoFailed=true;renderChoroCtl();
    const S=KES.state;if(S&&S.SEL)loadDistricts(S.SEL,null);
  })();
}
function useGeo(g,async){
  GEO=g;IDX=buildIndex(g,P81s());FEAT2PROV=new Map();
  P81s().forEach(p=>{if(IDX[p.id])FEAT2PROV.set(IDX[p.id],p)});
  const miss=P81s().filter(p=>!IDX[p.id]);
  if(miss.length)console.warn('Poligonu eşleşmeyen iller:',miss.map(p=>p.n).join(', '));
  addGeoAttr();
  buildChoro();
  if(async){
    renderChoroCtl();buildMk();
    const S=KES.state;if(S&&S.SEL)showProv(S.SEL,{fly:false});
  }
}
function addGeoAttr(){if(MAP)MAP.attributionControl.addAttribution('İl sınırları &copy; OpenStreetMap katkıcıları (ODbL)')}
function findFeat(prov){return(prov&&IDX[prov.id])||null}

// ════════════════════════════════════
// CHOROPLETH
// ════════════════════════════════════
function chorActive(){return!!(choroLayer&&choroMode!=='off')}
function fillFor(p){
  if(choroMode==='rec')return REC_COL[REC[p.id]]||'#30363d';
  return PAL[choroMode][classOf(choroMode,p[FIELD[choroMode]])];
}
function choroStyle(f){
  const p=FEAT2PROV.get(f);
  return{fillColor:p?fillFor(p):'#30363d',fillOpacity:p?0.55:0.15,color:'#0e1117',weight:0.7,opacity:0.75};
}
function choroTip(p){
  let v;
  if(choroMode==='ghi')v=`GHI: ${p.ghi} ${t('u.ghi')}`;
  else if(choroMode==='wind')v=`${t('card.w')}: ${p.w} m/s`;
  else if(choroMode==='une')v=t('ch.tt.une',{u:p.u});
  else v=t('ch.tt.rec',{s:t('src.'+(REC[p.id]||'solar'))});
  return`<b>${p.n}</b><br>${v}`;
}
function buildChoro(){
  if(!MAP||!GEO)return;
  choroLayer=L.geoJSON(GEO,{
    style:choroStyle,
    onEachFeature:(f,lyr)=>{
      const p=FEAT2PROV.get(f);if(!p)return;
      lyr.bindTooltip(()=>choroTip(p),{sticky:true,direction:'top',offset:[0,-8],className:'kes-tt'});
      lyr.on('mouseover',()=>{if(chorActive())lyr.setStyle({weight:2,color:'#ffffff',opacity:0.9})});
      lyr.on('mouseout',()=>{if(choroLayer)choroLayer.resetStyle(lyr)});
      // Ölçüm aktifken il seçimi yok; olay haritaya kabarcıklanır → ölçüm noktası eklenir
      lyr.on('click',()=>{if(MS.on)return;if(KES.ui)KES.ui.selProv(p)});
    }
  });
  choroKey='';paintChoro();
}
function computeRec(){
  const S=KES.state,M=KES.model;if(!S||!S.P||!M)return false;
  const c=KES.ui?KES.ui.ctx():null;if(!c)return false;
  const key=JSON.stringify([c.P,c.effSys,c.yek,c.INV]);
  if(key===recKey)return false;
  recKey=key;REC={};
  P81s().forEach(p=>{REC[p.id]=M.recommend(p,c.P,c.effSys,c.yek,c.INV)});
  return true;
}
// render() içinden çağrılır — 150 ms debounce; harita/geo hazır değilse sessizce çık
function scheduleChoro(){
  if(!MAP||!choroLayer)return;
  clearTimeout(choroTimer);
  choroTimer=setTimeout(paintChoro,150);
}
function paintChoro(){
  if(!MAP||!choroLayer)return;
  if(choroMode==='off'){
    if(MAP.hasLayer(choroLayer))MAP.removeLayer(choroLayer);
    choroKey='off';return;
  }
  const changed=choroMode==='rec'?computeRec():false;
  const key=choroMode+'|'+(choroMode==='rec'?recKey:'');
  const onMap=MAP.hasLayer(choroLayer);
  if(!onMap)choroLayer.addTo(MAP);
  if(key===choroKey&&!changed&&onMap)return; // gereksiz yeniden boyama yok
  choroKey=key;
  choroLayer.setStyle(choroStyle);
}
function setChoroMode(m){
  if(m===choroMode)return;
  choroMode=m;choroKey='';
  paintChoro();renderChoroCtl();buildMk();
}

// Sağ üst: altlık seçici + renklendirme kontrolü (dil değişince sırayı koruyarak yeniden kurulur)
function buildTopRight(){
  if(!MAP)return;
  if(layersCtl)layersCtl.remove();
  if(choroCtl)choroCtl.remove();
  const bl={};
  bl[t('bl.topo')]=BASE.topo;bl[t('bl.sat')]=BASE.sat;bl[t('bl.osm')]=BASE.osm;
  layersCtl=L.control.layers(bl,null,{position:'topright',collapsed:true}).addTo(MAP);
  choroCtl=L.control({position:'topright'});
  choroCtl.onAdd=()=>{
    const d=L.DomUtil.create('div','kes-ctl kes-choro');
    L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);
    return d;
  };
  choroCtl.addTo(MAP);
  renderChoroCtl();
}
function renderChoroCtl(){
  if(!choroCtl)return;
  const d=choroCtl.getContainer();if(!d)return;
  const dis=!GEO;
  const modes=['ghi','wind','une','rec','off'];
  let h=`<div class="kes-ctl-t">${t('ch.title')}</div><div class="kes-seg">`;
  h+=modes.map(m=>`<button type="button" data-m="${m}" class="${m===choroMode&&!dis?'active':''}"${dis?' disabled':''}>${t('ch.'+m)}</button>`).join('');
  h+='</div>';
  if(dis){
    h+=geoFailed?`<div class="kes-ctl-note">${t('ch.nogeo')}</div>`:'<div class="kes-ctl-note">…</div>';
  } else if(choroMode!=='off'){
    h+=`<div class="kes-lg"><div class="kes-lg-t">${t('ch.lg.'+choroMode)}</div>`;
    if(choroMode==='rec'){
      ['solar','wind','grid'].forEach(s=>{h+=`<div class="kes-lg-r"><i style="background:${REC_COL[s]}"></i>${t('src.'+s)}</div>`});
    } else {
      const r=valRange(choroMode),st=(r.max-r.min)/5,dc=DEC[choroMode];
      for(let i=0;i<5;i++){
        const a=(r.min+st*i).toFixed(dc),b=(i===4?r.max:r.min+st*(i+1)).toFixed(dc);
        h+=`<div class="kes-lg-r"><i style="background:${PAL[choroMode][i]}"></i>${a} – ${b}</div>`;
      }
    }
    h+='</div>';
  }
  d.innerHTML=h;
  d.querySelectorAll('button[data-m]').forEach(b=>b.addEventListener('click',()=>setChoroMode(b.getAttribute('data-m'))));
}

// ════════════════════════════════════
// MARKER'LAR — sadece nokta (altlık zaten il adlarını yazıyor)
// ════════════════════════════════════
function ghiColor(g){
  const k=Math.min(1,Math.max(0,(g-1300)/650));
  return`rgba(${Math.round(20+k*220)},${Math.round(80+k*110)},${Math.round(230-k*195)},0.9)`;
}
function buildMk(){
  if(!MAP||!MLG)return;
  const S=KES.state,selId=S&&S.SEL?S.SEL.id:null,dim=chorActive();
  MLG.clearLayers();
  P81s().forEach(p=>{
    const sel=p.id===selId,sz=sel?13:(dim?5:7);
    const icon=L.divIcon({className:'',iconSize:[sz,sz],iconAnchor:[sz/2,sz/2],html:`
      <div style="width:${sz}px;height:${sz}px;border-radius:50%;
        background:${sel?'#e6a817':ghiColor(p.ghi)};opacity:${sel?1:(dim?0.55:1)};
        border:${sel?'2.5px solid #fff':(dim?'1px solid rgba(255,255,255,0.45)':'1.5px solid rgba(255,255,255,0.6)')};
        box-shadow:${sel?'0 0 0 3px rgba(230,168,23,0.35),0 2px 8px rgba(0,0,0,0.5)':'0 1px 3px rgba(0,0,0,0.35)'};
        cursor:pointer"></div>`});
    L.marker([p.la,p.lo],{icon,zIndexOffset:sel?1000:0}).on('click',()=>{if(!MS.on&&KES.ui)KES.ui.selProv(p)})
      .bindTooltip(t('mk.tt',{n:p.n,ghi:p.ghi,w:p.w,cl:p.cl}),{direction:'top',offset:[0,-10]})
      .addTo(MLG);
  });
}

// ════════════════════════════════════
// SEÇİLİ İL — sınır + VIIRS
// ════════════════════════════════════
function showProv(p,opt){
  if(!MAP)return;
  buildMk();
  if(!opt||opt.fly!==false)MAP.flyTo([p.la,p.lo],8,{duration:1.0});
  const feat=findFeat(p);
  showBoundary(feat);
  if(GEO||geoFailed)loadDistricts(p,feat);   // geo hâlâ yükleniyorsa useGeo() tekrar çağıracak
}
function showBoundary(feat){
  if(activePL){try{MAP.removeLayer(activePL)}catch(e){}}activePL=null;
  if(!feat)return;
  activePL=L.geoJSON(feat,{pane:'kesSel',interactive:false,style:{fillColor:'transparent',fillOpacity:0,color:'#e6a817',weight:2.5,dashArray:'5,4'}}).addTo(MAP);
}

// VIIRS lejandı (harita içi kontrol → tam ekranda da görünür)
function addVLegend(){
  vLegendCtl=L.control({position:'bottomright'});
  vLegendCtl.onAdd=()=>{const d=L.DomUtil.create('div','legend');d.style.display='none';return d};
  vLegendCtl.addTo(MAP);
  renderVLegend();
}
function renderVLegend(){
  const d=vLegendCtl&&vLegendCtl.getContainer();if(!d)return;
  d.innerHTML=`<div class="legend-t">${t('lg.title')}</div>
    <div class="legend-row"><div class="lsq" style="background:transparent;border:1px dashed #888"></div><span>${t('lg.el')}</span></div>
    <div class="legend-row"><div class="lsq" style="background:#f0d68a"></div><span>${t('lg.1')}</span></div>
    <div class="legend-row"><div class="lsq" style="background:#e09040"></div><span>${t('lg.2')}</span></div>
    <div class="legend-row"><div class="lsq" style="background:#c25a30"></div><span>${t('lg.3')}</span></div>
    <div class="legend-row"><div class="lsq" style="background:#8e2820"></div><span>${t('lg.4')}</span></div>`;
}
function showVLegend(on){const d=vLegendCtl&&vLegendCtl.getContainer();if(d)d.style.display=on?'block':'none'}

// İl içi panel durumu (dil değişince yeniden çizilebilsin diye anahtarlarla saklanır)
function setDist(st){distState=st;renderDist()}
function renderDist(){
  const dp=document.getElementById('distPanel');if(!dp)return;
  const s=distState;
  if(s.kind==='msg'){
    dp.innerHTML=`<div style="font-size:.62rem;color:${s.color||'var(--mu)'}">${t(s.key)}</div>`;
  } else if(s.kind==='err'){
    const why=s.tile?t('dist.tile',s.tile):s.msg;
    dp.innerHTML=`<div style="font-size:.62rem;color:#f85149">${t('dist.err')}<br><span style="color:var(--mu)">${t('dist.err.why',{msg:why})}</span><br>${t('dist.err.net')}</div>`;
  } else if(s.kind==='table'){
    renderDistTable(dp,s.rows,s.prov,s.totalUne);
  }
}

// ════════════════════════════════════════════════════════════════════
// İL İÇİ BÖLGESEL ISI HARİTASI — NASA VIIRS Black Marble gece ışıkları
// ════════════════════════════════════════════════════════════════════
// VERİ KAYNAĞI: NASA GIBS · VIIRS Black Marble (Suomi NPP uydusu, DNB
// sensörü, ~500m çözünürlük, 2016 yıllık kompozit). Bu veri, kırsal
// elektrifikasyon araştırmalarında elektriklendirme oranını tahmin
// etmek için dünya çapında kullanılan kanıtlanmış bir uydu gözlem
// metodolojisidir (ör. Elvidge 2013, Min 2014, Falchetta 2019).
//
// YÖNTEM:
//   1) İlin sınırını Web Mercator tile koordinatlarına çevir.
//   2) Kapsayan VIIRS tile'larını NASA GIBS'ten paralel yükle.
//   3) İl çokgenini canvas üzerinde maske olarak çiz.
//   4) İçerideki her piksel için uydudan ölçülen parlaklığı oku;
//      karanlık (255 − parlaklık) elektriksizlik göstergesidir.
//   5) Karanlığı il içinde normalize et ve dört seviyeli paletle boya
//      (Düşük → Orta → Yüksek → Çok Yüksek). Aydınlık şehir çekirdeği
//      otomatik olarak boyasız kalır = elektrikli.
//   6) Boyalı pikseller toplam alanı, ilin resmî elektriksiz toplamına
//      (PAREA × u/100) ölçeklenir.
//
// GARANTİLER:
//   • Veri gerçek uydu gözlemi (varsayım değil)
//   • Math.random / RNG yok → aynı il aynı sonucu verir
//   • Sınırın dışına taşma yok (canvas maskeleme)
// v12: önceki ilin katmanı her durumda kaldırılır; hızlı il değişiminde eski istek sonucu atılır.
function mainRing(geom){
  if(geom.type==='Polygon')return geom.coordinates[0];
  return geom.coordinates.reduce((a,b)=>b[0].length>a[0].length?b:a)[0];
}
async function loadDistricts(prov,feat){
  const req=++distReq;
  if(distLG){try{MAP.removeLayer(distLG)}catch(e){}}distLG=null;
  showVLegend(false);
  if(prov.u===0){setDist({kind:'msg',key:'dist.none',color:'var(--gr)'});return}
  if(!feat||!feat.geometry){setDist({kind:'msg',key:'dist.nobound'});return}
  const ring=mainRing(feat.geometry);
  if(!ring||ring.length<4){setDist({kind:'msg',key:'dist.badbound'});return}
  const areaOfficial=KES.data.PAREA[prov.id]||8000;
  const totalUne=areaOfficial*prov.u/100;

  // İl bbox
  let minLo=Infinity,maxLo=-Infinity,minLa=Infinity,maxLa=-Infinity;
  for(const c of ring){
    if(c[0]<minLo)minLo=c[0]; if(c[0]>maxLo)maxLo=c[0];
    if(c[1]<minLa)minLa=c[1]; if(c[1]>maxLa)maxLa=c[1];
  }

  setDist({kind:'msg',key:'dist.loading'});

  // Web Mercator tile koordinatları (Black Marble max zoom 8)
  const zoom=8;
  const lonToTx=lon=>(lon+180)/360*(1<<zoom);
  const latToTy=lat=>{
    const s=Math.sin(lat*Math.PI/180);
    return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*(1<<zoom);
  };
  const txToLon=tx=>tx/(1<<zoom)*360-180;
  const tyToLat=ty=>{
    const n=Math.PI-2*Math.PI*ty/(1<<zoom);
    return 180/Math.PI*Math.atan(0.5*(Math.exp(n)-Math.exp(-n)));
  };

  const txMin=Math.floor(lonToTx(minLo));
  const txMax=Math.ceil(lonToTx(maxLo));
  const tyMin=Math.floor(latToTy(maxLa));
  const tyMax=Math.ceil(latToTy(minLa));

  const W=(txMax-txMin)*256;
  const H=(tyMax-tyMin)*256;
  if(W<=0||H<=0||W*H>4500000){setDist({kind:'msg',key:'dist.bbox',color:'#e6a817'});return}

  // VIIRS tile'larını paralel yükle
  const srcCv=document.createElement('canvas');
  srcCv.width=W;srcCv.height=H;
  const srcCtx=srcCv.getContext('2d');

  const loadTile=(tx,ty)=>new Promise((res,rej)=>{
    const img=new Image();
    img.crossOrigin='anonymous';
    img.onload=()=>{srcCtx.drawImage(img,(tx-txMin)*256,(ty-tyMin)*256);res();};
    img.onerror=()=>{const e=new Error(`Tile ${zoom}/${ty}/${tx}`);e.tile={z:zoom,y:ty,x:tx};rej(e)};
    img.src=`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${zoom}/${ty}/${tx}.png`;
  });

  const promises=[];
  for(let ty=tyMin;ty<tyMax;ty++){
    for(let tx=txMin;tx<txMax;tx++){
      promises.push(loadTile(tx,ty));
    }
  }

  let srcData;
  try{
    await Promise.all(promises);
    if(req!==distReq)return;
    srcData=srcCtx.getImageData(0,0,W,H).data;
  }catch(e){
    if(req!==distReq)return;
    setDist({kind:'err',tile:e.tile||null,msg:e.message});
    return;
  }

  // İl çokgen maskesi
  const mk=document.createElement('canvas');
  mk.width=W;mk.height=H;
  const mctx=mk.getContext('2d');
  mctx.fillStyle='#fff';
  const pxX=lon=>(lonToTx(lon)-txMin)*256;
  const pxY=lat=>(latToTy(lat)-tyMin)*256;
  mctx.beginPath();
  mctx.moveTo(pxX(ring[0][0]),pxY(ring[0][1]));
  for(let i=1;i<ring.length;i++)mctx.lineTo(pxX(ring[i][0]),pxY(ring[i][1]));
  mctx.closePath();mctx.fill();
  const mData=mctx.getImageData(0,0,W,H).data;

  // Uydu parlaklığını oku → karanlık (elektriksizlik) skoru hesapla
  // ÖNEMLI: il içinde değil, GERÇEK PARLAKLIĞA göre eşik uygulanır.
  // Top-%u en karanlık piksel boyanır (ilin resmî elektriksiz oranı).
  // Böylece Konya gibi parlak iller az boyalı, Hakkari gibi karanlık
  // iller geniş boyalı çıkar — yani gerçek elektrifikasyon örüntüsü.
  const darkArr=new Float32Array(W*H);
  const insideDarks=[];
  for(let i=0;i<W*H;i++){
    if(mData[i*4+3]===0)continue;
    const p=i*4;
    const brightness=(srcData[p]+srcData[p+1]+srcData[p+2])/3;
    const dark=255-brightness;
    darkArr[i]=dark;
    insideDarks.push(dark);
  }
  if(!insideDarks.length){setDist({kind:'msg',key:'dist.empty'});return}
  // Top-%u eşiği: insideDarks azalan sıralandığında, u/100 oranındaki indekse karşılık gelen değer
  insideDarks.sort((a,b)=>b-a); // azalan (karanlıktan açığa)
  const cutIdx=Math.max(1,Math.min(insideDarks.length-1,Math.floor(insideDarks.length*(prov.u/100))));
  const threshold=insideDarks[cutIdx]; // bu değerin üstündeki pikseller boyanır
  const maxDark=insideDarks[0]; // en karanlık
  const range=Math.max(maxDark-threshold,1e-6);
  // Yumuşak kenar bandı (eşik geçişinde alpha fade-in)
  const softBand=Math.max(2,range*0.15);
  const fadeStart=threshold-softBand;

  // 4-seviyeli muted palet — boyalı bölge içinde Düşük → Çok Yüksek
  function getColor(d){
    if(d<fadeStart)return null;
    let tInt,tEdge;
    if(d>=threshold){
      tInt=Math.min(1,(d-threshold)/range);
      tEdge=1;
    } else {
      tInt=0;
      tEdge=(d-fadeStart)/softBand;
    }
    let R,G,B,A;
    if(tInt<0.33){
      const k=tInt/0.33;
      R=240+(224-240)*k; G=214+(144-214)*k; B=138+(64-138)*k; A=0.32+(0.50-0.32)*k;
    } else if(tInt<0.66){
      const k=(tInt-0.33)/0.33;
      R=224+(194-224)*k; G=144+(90-144)*k; B=64+(48-64)*k; A=0.50+(0.66-0.50)*k;
    } else {
      const k=(tInt-0.66)/0.34;
      R=194+(142-194)*k; G=90+(40-90)*k; B=48+(32-48)*k; A=0.66+(0.80-0.66)*k;
    }
    return {R:Math.round(R),G:Math.round(G),B:Math.round(B),A:A*tEdge};
  }

  // Çıktı kanvas
  const cv=document.createElement('canvas');
  cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');
  const img=ctx.createImageData(W,H);
  const data=img.data;
  for(let i=0;i<W*H;i++){
    if(mData[i*4+3]===0)continue;
    const c=getColor(darkArr[i]);
    if(!c)continue;
    const p=i*4;
    data[p]=c.R;data[p+1]=c.G;data[p+2]=c.B;data[p+3]=Math.round(c.A*255);
  }
  ctx.putImageData(img,0,0);

  // Hafif blur + maskeyi yeniden uygula
  const tmp=document.createElement('canvas');
  tmp.width=W;tmp.height=H;
  tmp.getContext('2d').putImageData(img,0,0);
  ctx.clearRect(0,0,W,H);
  ctx.filter='blur(1.5px)';
  ctx.drawImage(tmp,0,0);
  ctx.filter='none';
  ctx.globalCompositeOperation='destination-in';
  ctx.drawImage(mk,0,0);
  ctx.globalCompositeOperation='source-over';

  // Leaflet image overlay (choropleth'in üstünde, seçili sınırın altında)
  if(req!==distReq)return;
  const url=cv.toDataURL();
  const bounds=[[tyToLat(tyMax),txToLon(txMin)],[tyToLat(tyMin),txToLon(txMax)]];
  distLG=L.imageOverlay(url,bounds,{opacity:0.92,interactive:false,pane:'kesViirs',
    attribution:'VIIRS Black Marble: NASA GIBS'});
  distLG.addTo(MAP);
  showVLegend(true);

  // Tablo — yön bölgelerine göre boyalı (>= threshold) piksel sayım dağılımı
  const cLa=prov.la,cLo=prov.lo;
  const byDir=[0,0,0,0,0,0,0,0];
  let coloredN=0,electN=0;
  for(let y=0;y<H;y++){
    for(let x=0;x<W;x++){
      const idx=y*W+x;
      if(mData[idx*4+3]===0)continue;
      if(darkArr[idx]<threshold){electN++;continue;}
      coloredN++;
      const lat=tyToLat(y/256+tyMin);
      const lon=txToLon(x/256+txMin);
      const ang=((Math.atan2(lon-cLo,lat-cLa)*180/Math.PI)+360)%360;
      byDir[Math.round(ang/45)%8]++;
    }
  }
  // Toplam elektriksiz alanı yön gruplarına piksel oranında paylaştır
  const rows=[];
  if(electN>0)rows.push({dir:-1,une:Math.round(areaOfficial-totalUne),electrified:true});
  byDir.forEach((n,i)=>{
    if(n===0)return;
    rows.push({dir:i,une:coloredN>0?Math.round(totalUne*n/coloredN):0});
  });
  // Boyasız önce, sonra elektriksiz alana göre azalan (eşitlikte yön sırası — v11 ile aynı kararlı sıralama)
  rows.sort((a,b)=>{
    if(a.electrified&&!b.electrified)return -1;
    if(b.electrified&&!a.electrified)return 1;
    return b.une-a.une;
  });
  setDist({kind:'table',rows,prov,totalUne});
}

function renderDistTable(dp,rows,prov,totalUne){
  dp.innerHTML=`
    <div style="font-size:.58rem;color:var(--mu);margin-bottom:4px;display:flex;justify-content:space-between;gap:6px">
      <b style="color:var(--acc)">${t('dist.tt',{n:prov.n})}</b>
      <span style="color:var(--sub)">${t('dist.src')}</span>
    </div>
    <table class="dt">
      <thead><tr><th>${t('dist.th1')}</th><th>${t('dist.th2')}</th><th>${t('dist.th3')}</th></tr></thead>
      <tbody>${rows.map(r=>{
        if(r.electrified){
          return`<tr style="opacity:0.6"><td style="font-size:.58rem;font-style:italic">${t('dist.lit',{n:prov.n})}</td><td style="color:var(--gr)">${t('dist.litv',{v:r.une.toLocaleString()})}</td><td style="color:var(--mu)">~%${100-prov.u}</td></tr>`;
        }
        const pct=totalUne>0?Math.round(r.une/totalUne*100):0;
        const c=pct>=22?'#8e2820':pct>=14?'#c25a30':pct>=7?'#e09040':'#c5a76a';
        return`<tr><td style="font-size:.58rem"><b>${prov.n} – ${t('dir.'+r.dir)}</b></td><td style="color:${c};font-weight:600">${r.une.toLocaleString()}</td><td style="color:${c}">${pct}%</td></tr>`;
      }).join('')}</tbody>
    </table>
    <div style="font-size:.56rem;color:var(--sub);margin-top:4px">${t('dist.foot',{u:prov.u,r:100-prov.u})}</div>`;
}

// ════════════════════════════════════
// ARAÇLAR (sol üst): il arama + mesafe ölçme + tam ekran
// ════════════════════════════════════
function addToolsControl(){
  toolsCtl=L.control({position:'topleft'});
  toolsCtl.onAdd=()=>{
    const d=L.DomUtil.create('div','kes-ctl kes-tools');
    const names=P81s().map(p=>p.n).sort((a,b)=>a.localeCompare(b,'tr'));
    d.innerHTML=`
      <div class="kes-search"><input type="text" list="kesProvList" autocomplete="off" spellcheck="false" data-i18n-ph="sr.ph" data-i18n-title="sr.title">
        <datalist id="kesProvList">${names.map(n=>`<option value="${n}"></option>`).join('')}</datalist></div>
      <div class="kes-btns">
        <button type="button" class="kes-ms" data-i18n="ms.btn" data-i18n-title="ms.title"></button>
        <button type="button" class="kes-clr" data-i18n="ms.clear"></button>
        <button type="button" class="kes-fs" data-i18n-title="fs.title">⛶</button>
      </div>
      <div class="kes-status" style="display:none"></div>`;
    L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);
    const inp=d.querySelector('input');
    const go=p=>{if(!p||!KES.ui)return;inp.value=p.n;inp.classList.remove('kes-bad');inp.blur();KES.ui.selProv(p)};
    inp.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Enter'){
        e.preventDefault();
        const m=findProvs(inp.value)[0];
        if(m)go(m);else{inp.classList.add('kes-bad');inp.title=t('sr.none')}
      }
    });
    inp.addEventListener('input',()=>{inp.classList.remove('kes-bad');inp.title=t('sr.title')});
    // Datalist'ten seçim → tam (Türkçe duyarsız) eşleşmede hemen git
    inp.addEventListener('change',()=>{
      const m=findProvs(inp.value)[0];
      if(m&&normName(m.n)===normName(inp.value))go(m);
    });
    d.querySelector('.kes-ms').addEventListener('click',msStart);
    d.querySelector('.kes-clr').addEventListener('click',msClear);
    const fs=d.querySelector('.kes-fs');
    const el=document.getElementById('map');
    if(!(el.requestFullscreen||el.webkitRequestFullscreen))fs.style.display='none';
    fs.addEventListener('click',toggleFS);
    if(KES.i18n)KES.i18n.apply(d);
    return d;
  };
  toolsCtl.addTo(MAP);
}

// --- Mesafe ölçme ---
function msSetStatus(st){
  MS.status=st;
  const d=toolsCtl&&toolsCtl.getContainer();if(!d)return;
  const el=d.querySelector('.kes-status');
  const msb=d.querySelector('.kes-ms');if(msb)msb.classList.toggle('active',MS.on);
  if(!st){el.style.display='none';el.textContent='';return}
  el.style.display='block';
  el.className='kes-status'+(st.warn?' warn':'');
  el.textContent=st.lines.map(l=>t(l.key,l.vars)).join(' ');
}
function msStart(){
  if(!MAP)return;
  msClear();
  MS.on=true;
  MAP.getContainer().classList.add('kes-measuring');
  MAP.doubleClickZoom.disable();
  MS.tmp=L.polyline([],{pane:'kesMeas',interactive:false,color:'#39d0d8',weight:2,dashArray:'4,4',opacity:0.8}).addTo(MAP);
  MS.layers.push(MS.tmp);
  msSetStatus({lines:[{key:'ms.s1'}]});
}
function msEnd(){
  MS.on=false;
  if(MAP){MAP.getContainer().classList.remove('kes-measuring');MAP.doubleClickZoom.enable()}
}
function msClear(){
  msEnd();
  MS.layers.forEach(l=>{try{MAP.removeLayer(l)}catch(e){}});
  MS.layers=[];MS.pts=[];MS.tmp=null;
  msSetStatus(null);
}
function msAdd(ll){
  const first=MS.pts.length===0;
  MS.pts.push(ll);
  const pt=L.circleMarker(ll,{pane:'kesMeas',interactive:false,radius:6,weight:2,color:'#fff',
    fillColor:first?'#3fb950':'#58a6ff',fillOpacity:1}).addTo(MAP);
  pt.bindTooltip(t(first?'ms.p1':'ms.p2'),{permanent:true,direction:first?'left':'right',offset:[first?-8:8,0],className:'kes-tt'});
  MS.layers.push(pt);
  if(first){msSetStatus({lines:[{key:'ms.s2'}]});return}
  // 2. nokta → mesafe
  const[a,b]=MS.pts;
  if(MS.tmp){MAP.removeLayer(MS.tmp);MS.layers=MS.layers.filter(l=>l!==MS.tmp);MS.tmp=null}
  const line=L.polyline([a,b],{pane:'kesMeas',interactive:false,color:'#39d0d8',weight:3,opacity:0.95}).addTo(MAP);
  MS.layers.push(line);
  const km=KES.model.haversineKm(a.lat,a.lng,b.lat,b.lng);
  const mid=L.latLng((a.lat+b.lat)/2,(a.lng+b.lng)/2);
  const lbl=L.marker(mid,{pane:'kesMeas',interactive:false,keyboard:false,
    icon:L.divIcon({className:'kes-ms-lbl',html:`<span>${km.toFixed(1)} km</span>`,iconSize:null})}).addTo(MAP);
  MS.layers.push(lbl);
  msEnd();
  const r=KES.ui?KES.ui.setDistKm(km):{d:Math.round(km),clamped:false};
  const lines=[{key:'ms.res',vars:{km:km.toFixed(1),d:r.d}}];
  if(r.clamped)lines.push({key:'ms.clamp',vars:{km:km.toFixed(1),d:r.d}});
  msSetStatus({lines,warn:r.clamped});
}

// --- Tam ekran (eklentisiz, Fullscreen API) ---
function toggleFS(){
  const el=document.getElementById('map');
  const cur=document.fullscreenElement||document.webkitFullscreenElement;
  try{
    if(cur){(document.exitFullscreen||document.webkitExitFullscreen).call(document)}
    else{
      const req=el.requestFullscreen||el.webkitRequestFullscreen;
      const pr=req&&req.call(el);
      if(pr&&pr.catch)pr.catch(()=>{});
    }
  }catch(e){console.warn('Fullscreen desteklenmiyor',e)}
}
function onFS(){
  const cur=document.fullscreenElement||document.webkitFullscreenElement;
  const d=toolsCtl&&toolsCtl.getContainer();
  if(d){const b=d.querySelector('.kes-fs');if(b)b.classList.toggle('active',!!cur)}
  setTimeout(invalidate,50);
}

// ════════════════════════════════════
// DİL DEĞİŞİMİ
// ════════════════════════════════════
function onLang(){
  if(!MAP)return;
  buildTopRight();
  const d=toolsCtl&&toolsCtl.getContainer();
  if(d&&KES.i18n)KES.i18n.apply(d);
  msSetStatus(MS.status);
  MS.layers.forEach(l=>{
    if(l instanceof L.CircleMarker&&l.getTooltip())l.setTooltipContent(t(l.options.fillColor==='#3fb950'?'ms.p1':'ms.p2'));
  });
  renderVLegend();renderDist();buildMk();
}

KES.map={init,invalidate,showProv,scheduleChoro,findFeat,findProvs,normName,buildIndex,
  getMode:()=>choroMode,setChoroMode,
  _debug:()=>({MAP,MS,REC,IDX,choroLayer,distState})}; // test/hata ayıklama için
if(typeof module!=='undefined'&&module.exports)module.exports={normName,buildIndex,findProvs,ALIAS};
})(typeof window!=='undefined'?window:globalThis);
