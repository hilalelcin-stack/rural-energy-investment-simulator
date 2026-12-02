/* js/model.js — Saf finansal/teknik model (DOM yok, RNG yok, deterministik).
 * v11 index.html'deki hesap fonksiyonlarının birebir taşınmış hâlidir; aynı girdi → aynı çıktı
 * (tools/verify.js ile v11'e karşı doğrulanır). Tarayıcıda window.KES.model, Node'da require('./model.js').
 * Metin üreten iki fonksiyon (checkWindFeasible, recReason) isteğe bağlı bir çevirmen `tf(key,vars)`
 * alır; verilmezse v11 ile aynı Türkçe metni üretir.
 */
(function(root){
'use strict';
const KES=root.KES=root.KES||{};
const DATA=(typeof module!=='undefined'&&module.exports&&typeof require==='function')
  ? require('./data.js') : KES.data;
const C=DATA.C;

// Varsayılan (TR) metin şablonları — i18n.js'teki TR sözlüğüyle aynı anahtar/metin.
const MSG_TR={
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
  'rec.none':'Parametreleri ayarlayın.'
};
function fmt(s,v){return String(s).replace(/\{(\w+)\}/g,(m,k)=>v&&k in v?String(v[k]):m)}
function trDefault(key,vars){return fmt(MSG_TR[key]!==undefined?MSG_TR[key]:key,vars)}

// [YENİ] Tüketim artışıyla hane başı yıllık kWh
function kwhHane(p,yr){
  return C.KWH_HANE*Math.pow(1+(p.cg||2)/100,yr);
}

function kurYr(p,yr){return p.kur*Math.pow((1+p.enf/100)/(1+C.USD_ENF),yr)}
function slopeM(s){return 1+Math.max(0,s-5)*0.02}

// [FIX #3] windCF ile fizibilite filtresi ayrıldı
function windCFRaw(ws){
  if(ws<C.WIND_MIN)return 0;
  return Math.min(0.38,Math.pow(ws/11,3)*2.0);
}
function windFeasible(ws){
  const cf=windCFRaw(ws);
  return cf>=C.CF_MIN; // CF<%15 → fizibil değil
}
function windCF(ws){
  if(!windFeasible(ws))return 0;
  return windCFRaw(ws);
}

function kwpH(ghi){return C.KWH_HANE/(ghi*C.SOLAR_PR)}

// [FIX] NaN/Infinity koruması
function safe(v,def=0){return isFinite(v)&&!isNaN(v)?v:def}

function calcCAPEX(src,p,prov){
  try{
    const sm=slopeM(p.egim);
    if(src==='solar') return safe(p.hane*kwpH(prov.ghi)*C.SOLAR_USD*p.kur*sm);
    if(src==='wind'){
      const cf=windCF(prov.w);
      if(cf===0)return Infinity;
      const n=Math.ceil((p.hane*C.KWH_HANE/(cf*8760))/C.TBN_KW);
      return safe(n*C.TBN_USD*p.kur*sm);
    }
    return safe(((p.dist*C.GRID_KM_USD+C.GRID_TRAFO_USD)*p.kur+(p.dist*C.GRID_KM_TL+C.GRID_TRAFO_TL))*sm);
  }catch(e){return Infinity}
}

// [FIX #4] Tüketim artışı + kapasite aşım yılı
function upgradeYr(p){
  const initDem=p.hane*C.KWH_HANE;
  const cap=initDem*C.TRAFO_CAP;
  for(let yr=1;yr<=p.yil;yr++){
    const dem=p.hane*Math.pow(1+p.nuf/100,yr)*kwhHane(p,yr);
    if(dem>cap)return yr;
  }
  return null;
}

// [FIX #4] Batarya degradasyonu: off-grid güneş kapasitesi yıllık düşer
function solarProdWithDeg(prov,p,h,yr){
  const capFixed=prov.ghi*C.SOLAR_PR*kwpH(prov.ghi)*p.hane;
  const degradedCap=capFixed*Math.pow(1-C.BATT_DEG,Math.min(yr,C.BATT_YEAR-1));
  const dem=h*kwhHane(p,yr);
  return Math.min(degradedCap,dem);
}

function calcRev(src,p,prov,yr,sys,yekOn,inv){
  try{
    const kur=kurYr(p,yr);
    const prNom=p.price*Math.pow(1+p.enf/100,yr);
    const h=p.hane*Math.pow(1+p.nuf/100,yr);
    const annDem=h*kwhHane(p,yr);

    if(src==='solar'){
      const pF=prov.ghi*C.SOLAR_PR*kwpH(prov.ghi)*p.hane;
      if(sys==='offgrid'){
        // [FIX #4] batarya degradasyonu
        const eff=solarProdWithDeg(prov,p,h,yr);
        return safe(eff*prNom);
      }
      const self=Math.min(pF,annDem),excess=Math.max(0,pF-annDem);
      const yp=yekOn&&yr<=C.YEK_YR?C.YEK_S*kur:prNom*0.7;
      return safe(self*prNom+excess*yp);
    }
    if(src==='wind'){
      const cf=windCF(prov.w);if(cf===0)return 0;
      const n=Math.ceil((p.hane*C.KWH_HANE/(cf*8760))/C.TBN_KW);
      const tP=n*C.TBN_KW*cf*8760;
      if(sys==='ongrid'){
        const self=Math.min(tP,annDem),ex=Math.max(0,tP-annDem);
        const yp=yekOn&&yr<=C.YEK_YR?C.YEK_W*kur:prNom*0.7;
        return safe(self*prNom+ex*yp);
      }
      return safe(Math.min(tP,annDem)*prNom);
    }
    const ptfNom=(p.ptf||4.5)*Math.pow(1+p.enf/100,yr);
    if(inv==='kamu') return safe(annDem*prNom);
    return safe(annDem*(prNom-ptfNom));
  }catch(e){return 0}
}

function calcExtra(src,capex,p,yr,sys){
  let ex=0;
  if(src==='solar'&&sys==='offgrid'&&yr===C.BATT_YEAR)
    ex+=safe(capex/p.kur*C.BATT_RATIO*kurYr(p,yr));
  if(src==='grid'&&yr===upgradeYr(p))
    ex+=safe((C.GRID_TRAFO_USD*kurYr(p,yr)+C.GRID_TRAFO_TL)*Math.pow(1+p.enf/100,yr));
  return ex;
}

function calcProd(src,p,prov){
  if(src==='solar') return safe(prov.ghi*C.SOLAR_PR*kwpH(prov.ghi)*p.hane/1000,0);
  if(src==='wind'){const cf=windCF(prov.w);if(cf===0)return 0;
    const n=Math.ceil((p.hane*C.KWH_HANE/(cf*8760))/C.TBN_KW);return safe(n*C.TBN_KW*cf*8760/1000,0);}
  return safe(p.hane*C.KWH_HANE/1000,0);
}

// [FIX #3] Rüzgar fizibilite kontrolü — CF<%15 → fizibil değil
// tf: isteğe bağlı çevirmen (key,vars)→string; yoksa TR.
function checkWindFeasible(prov,tf){
  const T=tf||trDefault;
  if(prov.w<C.WIND_MIN)return{ok:false,reason:T('wind.low',{w:prov.w,min:C.WIND_MIN})};
  const cf=windCFRaw(prov.w);
  if(cf<C.CF_MIN)return{ok:false,reason:T('wind.cf',{cf:(cf*100).toFixed(1),min:(C.CF_MIN*100).toFixed(0)})};
  return{ok:true};
}

// Hata metinleri v11 ile aynı kalır (TR); arayüz bunları i18n ile çevirir.
const ERR_CAPEX='CAPEX hesaplanamadı',ERR_CALC='Hesaplama hatası';

function simulate(src,prov,p,sys,yekOn,inv){
  try{
    if(src==='wind'){
      const chk=checkWindFeasible(prov);
      if(!chk.ok)return{capex:0,roi:null,npv:-1e12,rev1:0,prod:0,years:[],uYr:null,error:chk.reason};
    }
    const capex=calcCAPEX(src,p,prov);
    if(!isFinite(capex)||capex<=0)return{capex:0,roi:null,npv:-1e12,rev1:0,prod:0,years:[],uYr:null,error:ERR_CAPEX};
    const rNom=safe((1+C.REAL_DISC)*(1+p.enf/100)-1,0.5);
    const uYr=src==='grid'?upgradeYr(p):null;
    const effSys=src==='grid'?'ongrid':sys;
    let cum=-capex,roi=null;const yrs=[];
    for(let yr=1;yr<=p.yil;yr++){
      const rev=calcRev(src,p,prov,yr,effSys,yekOn,inv);
      const maint=safe(capex*(src==='wind'?C.TBN_MAINT:src==='grid'?C.GRID_MAINT:C.SOLAR_MAINT)*Math.pow(1+p.enf/100,yr));
      const extra=calcExtra(src,capex,p,yr,effSys);
      const disc=safe((rev-maint-extra)/Math.pow(1+rNom,yr));
      cum=safe(cum+disc);
      if(roi===null&&cum>=0)roi=yr*12;
      yrs.push({yr,rev:Math.round(rev),maint:Math.round(maint),extra:Math.round(extra),disc:Math.round(disc),cum:Math.round(cum)});
    }
    return{capex:Math.round(capex),roi,npv:Math.round(cum),
      rev1:Math.round(calcRev(src,p,prov,1,effSys,yekOn,inv)),
      prod:Math.round(calcProd(src,p,prov)*10)/10,years:yrs,uYr,error:null};
  }catch(e){return{capex:0,roi:null,npv:-1e12,rev1:0,prod:0,years:[],uYr:null,error:ERR_CALC};}
}

function recommend(prov,p,sys,yekOn,inv){
  const opts=['solar','grid'];
  if(checkWindFeasible(prov).ok)opts.push('wind');
  const best=opts.reduce((b,s)=>{
    const r=simulate(s,prov,p,sys,yekOn,inv);
    return(!b||r.npv>b.npv)?{s,npv:r.npv}:b;
  },null);
  return (best&&best.s)||'solar';
}

// tf: isteğe bağlı çevirmen (key,vars)→string; yoksa v11 ile aynı TR metni.
function recReason(prov,p,sys,yekOn,inv,tf){
  const T=tf||trDefault;
  const sr=simulate('solar',prov,p,sys,yekOn,inv);
  const gr=simulate('grid',prov,p,sys,yekOn,inv);
  const wchk=checkWindFeasible(prov,T);
  const wr=wchk.ok?simulate('wind',prov,p,sys,yekOn,inv):null;
  const rec=recommend(prov,p,sys,yekOn,inv);
  const f=n=>Math.abs(n)>=1e6?(n/1e6).toFixed(1)+' M₺':(n/1e3).toFixed(0)+' B₺';
  const pts=[];
  if(rec==='solar'){
    pts.push(T('rec.solar.kwp',{n:prov.n,kwp:kwpH(prov.ghi).toFixed(2),ghi:prov.ghi}));
    if(p.dist>25&&gr.capex>sr.capex)pts.push(T('rec.solar.far',{d:p.dist,gc:f(gr.capex),sc:f(sr.capex)}));
    else pts.push(T('rec.solar.npv',{snpv:f(sr.npv),gnpv:f(gr.npv)}));
    if(!wchk.ok)pts.push(wchk.reason);
    if(sys==='offgrid')pts.push(T('rec.solar.off'));
  } else if(rec==='grid'){
    pts.push(T('rec.grid.npv',{gnpv:f(gr.npv),snpv:f(sr.npv)}));
    if(gr.capex<sr.capex)pts.push(T('rec.grid.cost',{gc:f(gr.capex),sc:f(sr.capex)}));
    if(gr.uYr)pts.push(T('rec.grid.upg',{y:gr.uYr}));
  } else if(wr){
    pts.push(T('rec.wind',{cf:(windCF(prov.w)*100).toFixed(0),wnpv:f(wr.npv)}));
  }
  if(yekOn&&sys==='ongrid')pts.push(T('rec.yek',{n:C.YEK_YR}));
  return pts.join(' ')||T('rec.none');
}

// İki nokta arası büyük çember mesafesi (km) — mesafe ölçme aracı için
function haversineKm(lat1,lon1,lat2,lon2){
  const R=6371.0088,rad=Math.PI/180;
  const dLa=(lat2-lat1)*rad,dLo=(lon2-lon1)*rad;
  const a=Math.sin(dLa/2)**2+Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin(dLo/2)**2;
  return 2*R*Math.asin(Math.min(1,Math.sqrt(a)));
}

const API={kwhHane,kurYr,slopeM,windCFRaw,windFeasible,windCF,kwpH,safe,calcCAPEX,upgradeYr,
  solarProdWithDeg,calcRev,calcExtra,calcProd,checkWindFeasible,simulate,recommend,recReason,
  haversineKm,MSG_TR,ERR_CAPEX,ERR_CALC};
KES.model=API;
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
