// Refaktör SONRASI: js/model.js'i (1) tools/baseline.json'daki 24 vakaya ve tarama hash'ine,
// (2) git'teki v11 index.html'e karşı canlı olarak (assert.deepStrictEqual) karşılaştırır.
// Ayrıca 81 il ↔ poligon eşlemesini ve i18n TR metinlerinin model varsayılanıyla aynılığını kontrol eder.
//   node tools/verify.js
'use strict';
const assert = require('assert'), crypto = require('crypto'), path = require('path');
const {CASES, sweep, runCase} = require('./cases');
const base = require('./baseline.json');
const M = require('../js/model.js');
const D = require('../js/data.js');
const V11 = require('./load-v11')();
let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('  ✗ ' + msg); } };

// 1) baseline.json vakaları (JSON gidiş-dönüşü ile)
// Not: recReason metni v12'de bilinçli düzeltildi (şebeke dalı NPV'ye göre); karşılaştırma sayısal çıktılar üzerinedir.
const rt = o => JSON.parse(JSON.stringify(o));
CASES.forEach((c, i) => {
  const got = rt(runCase(M, D.P81, c));
  try { assert.deepStrictEqual(got, base.cases[i].output); }
  catch (e) { ok(false, `vaka #${i} baseline.json ile farklı`); }
});
const sw = sweep(D.P81).map(c => runCase(M, D.P81, c));
const h = crypto.createHash('sha256').update(JSON.stringify(sw)).digest('hex');
ok(h === base.sweep.sha256 && sw.length === base.sweep.count, 'tarama hash farklı');
console.log(`[1] baseline.json: ${CASES.length} vaka + ${sw.length} tarama → ${fail ? 'FARK VAR' : 'birebir aynı'} (sha256 ${h.slice(0,12)}…)`);

// 2) Canlı v11 karşılaştırması (deepStrictEqual: -0, undefined vb. dahil)
let n = 0; const f0 = fail;
assert.deepStrictEqual(D.P81, rt(V11.P81)); assert.deepStrictEqual(D.C, rt(V11.C)); assert.deepStrictEqual(D.PAREA, rt(V11.PAREA));
const sw11 = sweep(V11.P81);
CASES.concat(sw11).forEach(c => {
  n++;
  const a = runCase(M, D.P81, c), b = runCase(V11, V11.P81, c);
  try { assert.deepStrictEqual(rt(a), rt(b)); assert.strictEqual(a.sim.npv, b.sim.npv); assert.deepStrictEqual(Array.from(a.sim.years, y=>y.cum), Array.from(b.sim.years, y=>y.cum)); /* vm realm → dizileri ana realm'e kopyala */ }
  catch (e) { if (fail === f0) console.log(e.message.slice(0, 400)); ok(false, `canlı fark: ${JSON.stringify({id:c.id,src:c.src,sys:c.sys})}`); }
});
console.log(`[2] canlı v11 ↔ model.js: ${n} kombinasyon → ${fail === f0 ? 'birebir aynı' : 'FARK VAR'}`);

// 3) i18n TR çevirmeni ile recReason / checkWindFeasible = model varsayılanı (TR)
const I = require('../js/i18n.js'); I.setLang('tr', true);
const f1 = fail;
sw11.forEach(c => {
  const pr = D.P81.find(x => x.id === c.id), eff = c.src === 'grid' ? 'ongrid' : c.sys;
  ok(M.recReason(pr, c.p, eff, c.yek, c.inv, I.t) === M.recReason(pr, c.p, eff, c.yek, c.inv), 'i18n TR recReason farkı ' + c.id);
  ok(JSON.stringify(M.checkWindFeasible(pr, I.t)) === JSON.stringify(M.checkWindFeasible(pr)), 'i18n TR wind farkı ' + c.id);
});
console.log(`[3] i18n TR metinleri = model varsayılanı: ${fail === f1 ? 'evet' : 'HAYIR'}`);

// 4) i18n anahtar eşliği TR ↔ EN
const tr = Object.keys(I.DICT.tr), en = Object.keys(I.DICT.en);
const miss = tr.filter(k => !(k in I.DICT.en)).concat(en.filter(k => !(k in I.DICT.tr)).map(k => 'tr:' + k));
ok(!miss.length, 'i18n eksik anahtarlar: ' + miss.join(', '));
console.log(`[4] i18n anahtarları: TR ${tr.length} / EN ${en.length}, eksik ${miss.length}`);

// 5) 81 il ↔ poligon eşlemesi (map.js'teki aynı eşleme fonksiyonu)
const G = require('../js/geo.js');
const GM = require('../js/map.js');
const idx = GM.buildIndex(G, D.P81);
const matched = D.P81.filter(p => idx[p.id]);
const used = new Set(matched.map(p => idx[p.id]));
ok(matched.length === 81, 'eşleşmeyen iller: ' + D.P81.filter(p => !idx[p.id]).map(p => p.n).join(', '));
ok(used.size === 81, 'aynı poligon birden çok ile eşlendi');
console.log(`[5] il ↔ poligon: ${matched.length}/81 eşleşti, ${used.size} farklı poligon`);

console.log(fail ? `SONUÇ: ${fail} HATA` : 'SONUÇ: TÜM KONTROLLER GEÇTİ');
process.exit(fail ? 1 : 0);
