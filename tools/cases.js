// Baseline/regresyon test vakaları — v11 finansal modeli ile v12 js/model.js'in
// birebir aynı çıktıyı verdiğini doğrulamak için kullanılır (deterministik).
'use strict';
const DEF = {hane:50,egim:15,dist:35,price:6.5,ptf:4.5,kur:38,enf:40,nuf:1.5,cg:2,yil:15};
const P = o => Object.assign({}, DEF, o || {});

// ~24 elle seçilmiş vaka (il id, kaynak, sistem, yekdem, yatırımcı, parametre)
const CASES = [
  {id:7,  src:'solar', sys:'offgrid', yek:false, inv:'kamu', p:P()},
  {id:7,  src:'solar', sys:'ongrid',  yek:true,  inv:'kamu', p:P()},
  {id:17, src:'wind',  sys:'ongrid',  yek:true,  inv:'ozel', p:P({hane:120})},
  {id:17, src:'wind',  sys:'offgrid', yek:false, inv:'kamu', p:P({hane:10})},
  {id:57, src:'wind',  sys:'ongrid',  yek:false, inv:'kamu', p:P({kur:80,enf:80})},
  {id:30, src:'wind',  sys:'offgrid', yek:false, inv:'kamu', p:P()},            // fizibil değil
  {id:30, src:'grid',  sys:'offgrid', yek:false, inv:'kamu', p:P({dist:80,yil:25})},
  {id:30, src:'solar', sys:'offgrid', yek:false, inv:'ozel', p:P({egim:45,hane:300})},
  {id:6,  src:'grid',  sys:'ongrid',  yek:false, inv:'ozel', p:P({dist:1,ptf:12,price:3})},
  {id:6,  src:'grid',  sys:'ongrid',  yek:false, inv:'kamu', p:P({cg:8,nuf:5})},
  {id:34, src:'solar', sys:'ongrid',  yek:true,  inv:'kamu', p:P({yil:5})},
  {id:63, src:'solar', sys:'ongrid',  yek:true,  inv:'ozel', p:P({kur:20,enf:5})},
  {id:63, src:'wind',  sys:'ongrid',  yek:true,  inv:'ozel', p:P({nuf:-3,cg:0})},
  {id:53, src:'solar', sys:'offgrid', yek:false, inv:'kamu', p:P({price:15,yil:25})},
  {id:35, src:'wind',  sys:'ongrid',  yek:false, inv:'ozel', p:P({hane:300,egim:0})},
  {id:25, src:'grid',  sys:'offgrid', yek:true,  inv:'ozel', p:P({dist:60,nuf:-1.5})},
  {id:15, src:'solar', sys:'offgrid', yek:false, inv:'kamu', p:P({hane:75,egim:20,dist:12})},
  {id:15, src:'grid',  sys:'offgrid', yek:false, inv:'kamu', p:P({hane:75,egim:20,dist:12})},
  {id:10, src:'wind',  sys:'ongrid',  yek:true,  inv:'kamu', p:P({enf:60,kur:55})},
  {id:73, src:'solar', sys:'offgrid', yek:false, inv:'kamu', p:P({yil:10,cg:4.5})},
  {id:76, src:'wind',  sys:'offgrid', yek:false, inv:'ozel', p:P({hane:200})},
  {id:42, src:'grid',  sys:'ongrid',  yek:true,  inv:'kamu', p:P({ptf:1,price:15,yil:25})},
  {id:81, src:'solar', sys:'ongrid',  yek:false, inv:'ozel', p:P({egim:5})},
  {id:3,  src:'solar', sys:'ongrid',  yek:true,  inv:'kamu', p:P({ptf:undefined,cg:undefined})}, // || varsayılan dalları
];

// Geniş tarama: 81 il × 3 kaynak × 2 sistem × 2 yekdem × 2 yatırımcı × 3 parametre seti
const SWEEP_P = [P(), P({hane:250,egim:35,dist:70,kur:60,enf:65,nuf:3,cg:5,yil:25}), P({hane:15,egim:0,dist:3,price:12,ptf:2,kur:25,enf:10,nuf:-2,cg:0,yil:8})];
function sweep(P81){
  const out=[];
  P81.forEach(pr=>['solar','wind','grid'].forEach(src=>['offgrid','ongrid'].forEach(sys=>
    [false,true].forEach(yek=>['kamu','ozel'].forEach(inv=>SWEEP_P.forEach((p,pi)=>
      out.push({id:pr.id,src,sys,yek,inv,p,pi})))))));
  return out;
}

// Bir model API'si ile vakaları çalıştır (UI'nin yaptığı gibi effSys hesaplanır)
function runCase(M, P81, c){
  const prov = P81.find(x=>x.id===c.id);
  const effSys = c.src==='grid' ? 'ongrid' : c.sys;
  return {
    sim: M.simulate(c.src, prov, c.p, effSys, c.yek, c.inv),
    rec: M.recommend(prov, c.p, effSys, c.yek, c.inv),
    why: M.recReason(prov, c.p, effSys, c.yek, c.inv),
    wind: M.checkWindFeasible(prov),
    capex: M.calcCAPEX(c.src, c.p, prov),
    prod: M.calcProd(c.src, c.p, prov),
    upg: M.upgradeYr(c.p),
  };
}
module.exports = {CASES, sweep, runCase, DEF};
