/* js/ui.js — Arayüz: durum (KES.state), render(), kaynak/sistem/yatırımcı seçimi, kaydırıcılar,
 * KPI kartları, NPV grafiği (canvas), duyarlılık tablosu, il kartı, CSV/JSON dışa aktarım, dil düğmesi.
 * Hesaplar KES.model'den, metinler KES.i18n.t()'den gelir; harita işleri KES.map'e devredilir.
 * Olaylar addEventListener ile bağlanır (satır içi onclick yok). Açılış: window 'load'.
 */
(function(root){
'use strict';
const KES=root.KES=root.KES||{};
const M=KES.model,D=KES.data,I=KES.i18n;
const t=(k,v)=>I.t(k,v);
const $=id=>document.getElementById(id);

// ════════════════════════════════════
// STATE
// ════════════════════════════════════
const S=KES.state={
  SEL:D.P81[6],SRC:'solar',SYS:'offgrid',INV:'kamu',
  P:{hane:50,egim:15,dist:35,price:6.5,ptf:4.5,kur:38,enf:40,nuf:1.5,cg:2,yil:15},
  LAST:null
};
function yekOn(){const y=$('yek');return!!(y&&y.checked)}
function effSys(){return S.SRC==='grid'?'ongrid':S.SYS}
// Harita (choropleth) için anlık bağlam
function ctx(){return{SEL:S.SEL,P:S.P,SRC:S.SRC,SYS:S.SYS,INV:S.INV,yek:yekOn(),effSys:effSys()}}

// ════════════════════════════════════
// BİÇİMLENDİRME
// ════════════════════════════════════
function fm(n){const a=Math.abs(n);if(a>=1e6)return(n/1e6).toFixed(2)+' M';if(a>=1e3)return(n/1e3).toFixed(0)+' B';return n.toFixed(0)}
function fr(m){
  const y=t('dur.y'),mo=t('dur.m');
  if(!m)return'>'+S.P.yil+y;
  return m>=12?`${Math.floor(m/12)}${y}${m%12?' '+m%12+mo:''}`.trim():m+mo;
}
// Model hata metni (v11'de TR sabit) → aktif dile çevir
function errText(res,prov){
  if(S.SRC==='wind'){const w=M.checkWindFeasible(prov||S.SEL,t);if(!w.ok)return w.reason}
  if(res.error===M.ERR_CAPEX)return t('err.capex');
  if(res.error===M.ERR_CALC)return t('err.calc');
  return res.error;
}

// ════════════════════════════════════
// KAYDIRICILAR
// ════════════════════════════════════
const SL={
  hane:{id:'v_h',f:v=>v+' '+t('u.hane')},
  egim:{id:'v_e',f:v=>v+'%'},
  dist:{id:'v_d',f:v=>v+' km'},
  price:{id:'v_p',f:v=>v+' ₺/kWh'},
  ptf:{id:'v_ptf',f:v=>v+' ₺/kWh'},
  kur:{id:'v_k',f:v=>v+' ₺/$'},
  enf:{id:'v_enf',f:v=>v+'%'},
  nuf:{id:'v_n',f:v=>(v>0?'+':'')+v.toFixed(1)+t('u.pyil')},
  cg:{id:'v_cg',f:v=>(v>0?'+':'')+v.toFixed(1)+t('u.pyil')},
  yil:{id:'v_y',f:v=>v+' '+t('u.yil')}
};
function updLabel(k){const e=$(SL[k].id);if(e)e.textContent=SL[k].f(S.P[k])}
function updLabels(){Object.keys(SL).forEach(updLabel)}
function upd(k,v){S.P[k]=parseFloat(v);updLabel(k);render()}

// Haritadaki mesafe ölçümünden: km → P.dist (1–80 aralığına sınırlı)
function setDistKm(km){
  const r=Math.round(km),d=Math.min(80,Math.max(1,r));
  S.P.dist=d;
  const s=$('s_dist');if(s)s.value=d;
  updLabel('dist');render();
  return{d,clamped:d!==r};
}

// ════════════════════════════════════
// KAYNAK / SİSTEM / YATIRIMCI
// ════════════════════════════════════
function setSrc(src){
  S.SRC=src;
  document.querySelectorAll('.tab[data-src]').forEach(b=>b.classList.toggle('active',b.getAttribute('data-src')===src));
  $('sdesc').textContent=t('sd.'+src);
  $('rd_dist').style.display=src==='grid'?'block':'none';
  $('sysRow').style.display=src==='grid'?'none':'flex';
  chkWind();render();
}
function setSys(sys){
  S.SYS=sys;
  document.querySelectorAll('.mt[data-sys]').forEach(b=>b.classList.toggle('active',b.getAttribute('data-sys')===sys));
  const yr=$('yekRow');
  if(sys==='offgrid'){yr.classList.add('ydis');$('yek').checked=false;}
  else yr.classList.remove('ydis');
  render();
}
function updInvBtn(){
  const btn=$('invBtn');
  btn.textContent=t('inv.'+S.INV);
  btn.classList.toggle('ozel',S.INV==='ozel');
}
function togInv(){S.INV=S.INV==='kamu'?'ozel':'kamu';updInvBtn();render()}

function chkWind(){
  const w=M.checkWindFeasible(S.SEL,t);
  $('wWarn').innerHTML=S.SRC==='wind'&&!w.ok?`<div class="warn">⚠ ${w.reason}</div>`:'';
  $('gNote').innerHTML=S.SRC==='grid'?`<div class="note">${t('note.grid')}</div>`:'';
}

// ════════════════════════════════════
// İL KARTI + SEÇİM
// ════════════════════════════════════
function updCard(){
  const p=S.SEL;
  $('pName').textContent=p.n;
  $('pDet').innerHTML=`
    <div class="pi">${t('card.cl')} <span>${p.cl}</span></div>
    <div class="pi">${t('card.el')} <span>~${p.el} m</span></div>
    <div class="pi">${t('card.ghi')} <span>${p.ghi} ${t('u.ghi')}</span></div>
    <div class="pi">${t('card.w')} <span>${p.w} m/s</span></div>
    <div class="pi">${t('card.t')} <span>${t('terr.'+p.t)}</span></div>
    <div class="pi">${t('card.kwp')} <span>${M.kwpH(p.ghi).toFixed(2)} ${t('u.kwph')}</span></div>`;
  $('uneDiv').innerHTML=p.u>0
    ?`<div class="une"><div class="une-n">%${p.u}</div><div class="une-t">${t('une.t')}</div></div>`
    :`<div class="une-ok">${t('une.ok')}</div>`;
}
function selProv(p){
  if(!p)return;
  S.SEL=p;
  updCard();
  if(KES.map)KES.map.showProv(p);
  chkWind();render();
}

// ════════════════════════════════════
// NPV GRAFİĞİ
// ════════════════════════════════════
function drawChart(res){
  const wrap=$('cw'),cv=$('nc');
  const dpr=window.devicePixelRatio||1,W=wrap.clientWidth||700,H=wrap.clientHeight||155;
  cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';
  const ctx=cv.getContext('2d');if(!ctx)return;
  ctx.scale(dpr,dpr);ctx.clearRect(0,0,W,H);
  const pd={l:68,r:14,t:12,b:25};
  const gW=W-pd.l-pd.r,gH=H-pd.t-pd.b,data=res.years.map(y=>y.cum);
  if(!data.length)return;
  const C=D.C,P=S.P;
  const minV=Math.min(-res.capex,...data)*1.06,maxV=Math.max(...data,0)*1.06,rng=maxV-minV||1;
  const xp=i=>pd.l+(i/(Math.max(data.length-1,1)))*gW,yp=v=>pd.t+(1-(v-minV)/rng)*gH;
  for(let k=0;k<=4;k++){
    const yy=pd.t+(k/4)*gH,vv=maxV-(k/4)*rng;
    ctx.strokeStyle='#21262d';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pd.l,yy);ctx.lineTo(W-pd.r,yy);ctx.stroke();
    ctx.fillStyle='#6e7681';ctx.font='9.5px Inter,sans-serif';ctx.textAlign='right';ctx.fillText(fm(vv)+'₺',pd.l-3,yy+3);
  }
  if(minV<0&&maxV>0){
    const zy=yp(0);ctx.save();ctx.strokeStyle='rgba(230,168,23,0.4)';ctx.lineWidth=1;ctx.setLineDash([5,4]);
    ctx.beginPath();ctx.moveTo(pd.l,zy);ctx.lineTo(W-pd.r,zy);ctx.stroke();ctx.restore();
    ctx.fillStyle='rgba(230,168,23,0.75)';ctx.font='9.5px Inter,sans-serif';ctx.textAlign='left';ctx.fillText(t('chart.be'),pd.l+4,zy-4);
  }
  const es=effSys();
  if(S.SRC==='solar'&&es==='offgrid'&&C.BATT_YEAR<=P.yil){
    const bx=xp(C.BATT_YEAR-1);
    ctx.save();ctx.strokeStyle='rgba(248,81,73,0.45)';ctx.lineWidth=1;ctx.setLineDash([3,3]);
    ctx.beginPath();ctx.moveTo(bx,pd.t);ctx.lineTo(bx,H-pd.b);ctx.stroke();ctx.restore();
    ctx.fillStyle='rgba(248,81,73,0.8)';ctx.font='8px Inter,sans-serif';ctx.textAlign='center';ctx.fillText('🔋Y10',bx,pd.t+8);
  }
  if(S.SRC==='grid'&&res.uYr&&res.uYr<=P.yil){
    const ux=xp(res.uYr-1);
    ctx.save();ctx.strokeStyle='rgba(88,166,255,0.45)';ctx.lineWidth=1;ctx.setLineDash([3,3]);
    ctx.beginPath();ctx.moveTo(ux,pd.t);ctx.lineTo(ux,H-pd.b);ctx.stroke();ctx.restore();
    ctx.fillStyle='rgba(88,166,255,0.8)';ctx.font='8px Inter,sans-serif';ctx.textAlign='center';ctx.fillText('⚡Upg',ux,pd.t+8);
  }
  const gr=ctx.createLinearGradient(0,pd.t,0,H-pd.b);
  gr.addColorStop(0,'rgba(230,168,23,0.18)');gr.addColorStop(1,'rgba(230,168,23,0.02)');
  ctx.beginPath();ctx.moveTo(xp(0),yp(data[0]));
  data.forEach((v,i)=>ctx.lineTo(xp(i),yp(v)));
  ctx.lineTo(xp(data.length-1),yp(minV));ctx.lineTo(xp(0),yp(minV));ctx.closePath();ctx.fillStyle=gr;ctx.fill();
  ctx.beginPath();ctx.strokeStyle='#e6a817';ctx.lineWidth=2;ctx.lineJoin='round';
  data.forEach((v,i)=>i===0?ctx.moveTo(xp(i),yp(v)):ctx.lineTo(xp(i),yp(v)));ctx.stroke();
  const step=Math.ceil(data.length/8);
  data.forEach((v,i)=>{
    if(i%step!==0&&i!==data.length-1)return;
    ctx.beginPath();ctx.arc(xp(i),yp(v),3,0,Math.PI*2);ctx.fillStyle=v>=0?'#3fb950':'#f85149';ctx.fill();
    ctx.fillStyle='#8b949e';ctx.font='9.5px Inter,sans-serif';ctx.textAlign='center';ctx.fillText('Y'+res.years[i].yr,xp(i),H-pd.b+10);
  });
}

// ════════════════════════════════════
// DUYARLILIK ANALİZİ
// ════════════════════════════════════
function getSc(){
  const P=S.P,SEL=S.SEL;
  return[
  {l:t('sc.base'),d:'—',uv:t('sc.base.uv',{h:P.hane,e:P.egim,d:P.dist}),fp:p=>({...p}),gF:1},
  {l:t('sc.fx'),d:t('sc.fx.d'),uv:`${(P.kur*1.25).toFixed(0)} ₺/$`,fp:p=>({...p,kur:p.kur*1.25}),gF:1},
  {l:t('sc.inf'),d:t('sc.inf.d'),uv:`%${Math.min(P.enf+20,80)}`,fp:p=>({...p,enf:Math.min(p.enf+20,80)}),gF:1},
  {l:t('sc.ptf'),d:t('sc.ptf.d'),uv:`${((P.ptf||4.5)+2).toFixed(1)} ₺`,fp:p=>({...p,ptf:(p.ptf||4.5)+2}),gF:1},
  {l:t('sc.pop'),d:t('sc.pop.d'),uv:`+${(P.nuf+3).toFixed(1)}%`,fp:p=>({...p,nuf:p.nuf+3}),gF:1},
  {l:t('sc.cg'),d:t('sc.cg.d'),uv:`${(P.cg+3).toFixed(1)}${t('u.pyil')}`,fp:p=>({...p,cg:(p.cg||2)+3}),gF:1},
  {l:t('sc.slope'),d:t('sc.slope.d'),uv:`${Math.min(P.egim+15,45)}°`,fp:p=>({...p,egim:Math.min(p.egim+15,45)}),gF:1},
  {l:t('sc.far'),d:t('sc.far.d'),uv:`${Math.min(P.dist*2,80)} km`,fp:p=>({...p,dist:Math.min(p.dist*2,80)}),gF:1},
  {l:t('sc.cloud'),d:t('sc.cloud.d'),uv:`${Math.round(SEL.ghi*0.9)} kWh/m²`,fp:p=>p,gF:0.9},
  {l:t('sc.yek'),d:t('sc.yek.d'),uv:t('sc.yek.uv'),fp:p=>p,gF:1,yF:true},
]}

function buildSens(base){
  const yek=yekOn(),es=effSys();
  let h='';
  getSc().forEach(sc=>{
    const mp=sc.fp(S.P),mprov=sc.gF!==1?{...S.SEL,ghi:Math.round(S.SEL.ghi*sc.gF)}:S.SEL;
    const yOn=(sc.yF&&es==='ongrid')?true:yek;
    const r=M.simulate(S.SRC,mprov,mp,es,yOn,S.INV);
    if(r.error){
      h+=`<tr><td><b>${sc.l}</b></td><td style="color:var(--mu);font-size:.6rem">${sc.d}</td>
        <td style="color:var(--tl);font-size:.61rem">${sc.uv}</td>
        <td colspan="4" style="color:var(--rd);font-size:.6rem">⚠ ${errText(r,mprov)}</td></tr>`;
      return;
    }
    const cd=base.capex>0?Math.round((r.capex-base.capex)/base.capex*100):0;
    const rd=(r.roi&&base.roi)?r.roi-base.roi:null;
    const st=r.npv>0?(r.roi&&r.roi<=mp.yil*12?t('st.ok'):t('st.long')):t('st.loss');
    h+=`<tr>
      <td><b>${sc.l}</b></td>
      <td style="color:var(--mu);font-size:.6rem">${sc.d}</td>
      <td style="color:var(--tl);font-size:.61rem">${sc.uv}</td>
      <td>${fm(r.capex)}₺ <span style="color:${cd>0?'#f85149':'#3fb950'};font-size:.58rem">${cd>=0?'+':''}${cd}%</span></td>
      <td>${fr(r.roi)}${rd!==null?` <span style="color:${rd>0?'#f85149':rd<0?'#3fb950':'var(--mu)'};font-size:.58rem">${rd>0?'+':''}${rd}${t('dur.m')}</span>`:''}</td>
      <td class="${r.npv>=0?'pos':'neg'}">${r.npv>=0?'+':''}${fm(r.npv)}₺</td>
      <td style="font-size:.66rem">${st}</td></tr>`;
  });
  $('stb').innerHTML=h;
}

// ════════════════════════════════════
// RENDER
// ════════════════════════════════════
let chartTimer=null;
function render(){
  if(!S.SEL)return;
  const yek=yekOn(),es=effSys();
  const res=M.simulate(S.SRC,S.SEL,S.P,es,yek,S.INV);S.LAST=res;
  const recLbl=t('src.'+M.recommend(S.SEL,S.P,es,yek,S.INV));
  const ne=$('k_n');
  if(res.error){
    $('k_c').textContent='—';
    $('k_r').textContent='—';
    ne.textContent=t('kpi.nf');ne.style.color='var(--rd)';
    $('k_v').textContent='—';
    $('k_pr').textContent='—';
    $('k_rec').textContent=recLbl;
    $('recTxt').textContent=errText(res);
    buildSens({capex:0,roi:null,npv:-1e12,years:[]});
  } else {
    $('k_c').textContent=fm(res.capex)+'₺';
    $('k_r').textContent=fr(res.roi);
    ne.style.color=res.npv>=0?'var(--gr)':'var(--rd)';
    ne.textContent=(res.npv>=0?'+':'')+fm(res.npv)+'₺';
    $('k_v').textContent=fm(res.rev1)+'₺';
    $('k_pr').textContent=res.prod+' MWh';
    $('k_rec').textContent=recLbl;
    $('recTxt').textContent=M.recReason(S.SEL,S.P,es,yek,S.INV,t);
    buildSens(res);
  }
  clearTimeout(chartTimer);chartTimer=setTimeout(()=>drawChart(S.LAST),20); // hata durumunda eski eğriyi temizler
  if(KES.map)KES.map.scheduleChoro();
}

// ════════════════════════════════════
// İPUCU BALONU
// ════════════════════════════════════
function tip(el){
  const b=$('tipEl');
  if(b._s===el&&b.style.display==='block'){b.style.display='none';return}
  const r=el.getBoundingClientRect();
  b.textContent=t(el.getAttribute('data-tip'));
  b.style.left=Math.max(10,r.left-238)+'px';b.style.top=r.top+'px';b.style.display='block';b._s=el;
}

// ════════════════════════════════════
// DIŞA AKTARIM
// ════════════════════════════════════
function download(blob,name){
  const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(blob),download:name});
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function expCSV(){
  const L=S.LAST;if(!L)return;
  const yek=yekOn(),es=effSys(),P=S.P,SEL=S.SEL;
  const BOM='﻿';
  const m=[['#Kırsal Enerji v12'],[t('csv.prov'),SEL.n],['GHI',SEL.ghi],[t('csv.wind'),SEL.w],
    [t('csv.src'),S.SRC],[t('csv.sys'),es],[t('csv.inv'),S.INV],['YEKDEM',yek?t('csv.on'):t('csv.off')],
    [t('csv.hane'),P.hane],[t('csv.egim'),P.egim],[t('csv.dist'),P.dist],[t('csv.price'),P.price],['PTF',P.ptf||4.5],
    [t('csv.kur'),P.kur],[t('csv.enf'),P.enf],[t('csv.nuf'),P.nuf],[t('csv.cg'),P.cg||2],[t('csv.yil'),P.yil],
    ['CAPEX',L.capex],[t('csv.roi'),fr(L.roi)],['NPV',L.npv],[''],
    [t('csv.hdr')]
  ].map(r=>r.join(',')).join('\n');
  const rows=L.years.map(y=>[y.yr,y.rev,y.maint,y.extra,y.disc,y.cum].join(',')).join('\n');
  download(new Blob([BOM+m+'\n'+rows],{type:'text/csv;charset=utf-8'}),`enerji_${SEL.n}_${S.SRC}.csv`);
}
function expJSON(){
  const L=S.LAST;if(!L)return;
  const yek=yekOn(),es=effSys(),P=S.P,SEL=S.SEL;
  const blob=new Blob([JSON.stringify({
    meta:{il:SEL.n,lat:SEL.la,lon:SEL.lo,ghi:SEL.ghi,ruzgar:SEL.w,iklim:SEL.cl,
      model:'v12:CF_filter,batt_deg,cg_slider,NaN_guard,deterministik_alan_orantili_dagitim,no_RNG',
      dil:I.getLang(),tarih:new Date().toISOString()},
    girdiler:{enerji:S.SRC,sistem:es,yatirimci:S.INV,yekdem:yek,hane:P.hane,egim:P.egim,
      mesafe:P.dist,fiyat:P.price,ptf:P.ptf||4.5,kur0:P.kur,enflasyon:P.enf,
      nufus:P.nuf,tuketim_artis:P.cg||2,sure:P.yil},
    ciktilar:{capex:L.capex,geri_donus:fr(L.roi),npv:L.npv,
      yil1_gelir:L.rev1,uretim_mwh:L.prod,upgrade_yil:L.uYr||null},
    yillik:L.years
  },null,2)],{type:'application/json'});
  download(blob,`enerji_${SEL.n}_${S.SRC}.json`);
}

// ════════════════════════════════════
// OLAY BAĞLAMA + AÇILIŞ
// ════════════════════════════════════
function bind(){
  document.querySelectorAll('.tab[data-src]').forEach(b=>b.addEventListener('click',()=>setSrc(b.getAttribute('data-src'))));
  document.querySelectorAll('.mt[data-sys]').forEach(b=>b.addEventListener('click',()=>setSys(b.getAttribute('data-sys'))));
  $('invBtn').addEventListener('click',togInv);
  $('yek').addEventListener('change',render);
  document.querySelectorAll('input[type=range][data-k]').forEach(r=>{
    r.addEventListener('input',()=>upd(r.getAttribute('data-k'),r.value));
  });
  document.querySelectorAll('.kh[data-tip]').forEach(k=>k.addEventListener('click',()=>tip(k)));
  document.addEventListener('click',e=>{if(!e.target.classList||!e.target.classList.contains('kh'))$('tipEl').style.display='none'});
  $('btnCSV').addEventListener('click',expCSV);
  $('btnJSON').addEventListener('click',expJSON);
  document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>I.setLang(b.getAttribute('data-lang'))));
  I.onChange(()=>{
    $('tipEl').style.display='none';
    $('sdesc').textContent=t('sd.'+S.SRC);
    updLabels();updInvBtn();updCard();chkWind();render();
  });
}

function start(){
  I.init();
  bind();
  // Kaydırıcıları durumla eşitle (tarayıcı form geri yüklemesine karşı)
  Object.keys(SL).forEach(k=>{const r=$('s_'+k);if(r)r.value=S.P[k]});
  $('yek').checked=false;
  updLabels();updInvBtn();updCard();
  try{
    KES.map.init();
    // Harita kabı yerleşimi tamamlandıktan sonra boyutu yeniden hesaplat ("gri tile" sorunu)
    setTimeout(()=>KES.map.invalidate(),300);
    KES.map.showProv(S.SEL,{fly:false});
  }catch(e){
    console.error('Harita başlatılamadı:',e);
    const m=$('map');if(m)m.innerHTML='<div class="map-err">⚠ Leaflet / harita yüklenemedi.</div>';
  }
  setSys('offgrid');
  setSrc('solar');            // render() burada çağrılır
  window.addEventListener('resize',()=>{if(KES.map)KES.map.invalidate();if(S.LAST)drawChart(S.LAST)});
}

KES.ui={render,selProv,setDistKm,ctx,setSrc,setSys,togInv,expCSV,expJSON,drawChart};
if(document.readyState==='complete')start();else window.addEventListener('load',start);
})(window);
