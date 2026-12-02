// js/model.js birim testleri — node:test + node:assert, bağımlılık yok.  Çalıştırma: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/model.js');
const D = require('../js/data.js');
const {CASES, runCase} = require('../tools/cases.js');
const base = require('../tools/baseline.json');

const C = D.C;
const prov = id => D.P81.find(p => p.id === id);
const P = Object.assign({hane:50,egim:15,dist:35,price:6.5,ptf:4.5,kur:38,enf:40,nuf:1.5,cg:2,yil:15}, {});
const mk = o => Object.assign({}, P, o);

test('safe(): sonlu değeri korur, NaN/Infinity için varsayılan döner', () => {
  assert.equal(M.safe(5), 5);
  assert.equal(M.safe(NaN), 0);
  assert.equal(M.safe(Infinity, 7), 7);
  assert.equal(M.safe(-Infinity, -1), -1);
});

test('slopeM(): 5° altı çarpan 1, sonrası derece başına +%2', () => {
  assert.equal(M.slopeM(0), 1);
  assert.equal(M.slopeM(5), 1);
  assert.ok(Math.abs(M.slopeM(15) - 1.2) < 1e-12);
});

test('windCFRaw(): WIND_MIN altında 0, üstte 0.38 ile sınırlı', () => {
  assert.equal(M.windCFRaw(3.9), 0);
  assert.ok(M.windCFRaw(5.2) > 0);
  assert.equal(M.windCFRaw(20), 0.38);
});

test('windFeasible(): 4.0 m/s fizibil değil, 5.2 m/s fizibil', () => {
  assert.equal(M.windFeasible(4.0), false);
  assert.equal(M.windFeasible(5.2), true);
  assert.ok(M.windCFRaw(5.2) >= C.CF_MIN);
});

test('windCF(): fizibil değilse 0, fizibilse ham CF', () => {
  assert.equal(M.windCF(4.0), 0);
  assert.equal(M.windCF(5.2), M.windCFRaw(5.2));
});

test('checkWindFeasible(): düşük rüzgarda ok=false ve neden metni', () => {
  const r = M.checkWindFeasible({w: 3.5});
  assert.equal(r.ok, false);
  assert.match(r.reason, /3\.5/);
  assert.equal(M.checkWindFeasible({w: 5.8}).ok, true);
});

test('kwpH(): kWp/hane = KWH_HANE / (GHI * PR)', () => {
  assert.ok(Math.abs(M.kwpH(1800) - 3600 / (1800 * 0.75)) < 1e-12);
  assert.ok(M.kwpH(1400) > M.kwpH(1900));
});

test('kurYr(): yıl 0 kur aynı; enflasyon > USD_ENF ise kur artar (PPP)', () => {
  const p = mk({});
  assert.equal(M.kurYr(p, 0), 38);
  const expected = 38 * Math.pow(1.4 / 1.03, 5);
  assert.ok(Math.abs(M.kurYr(p, 5) - expected) < 1e-9);
  assert.ok(M.kurYr(p, 5) > M.kurYr(p, 1));
});

test('kwhHane(): tüketim artışı bileşik', () => {
  assert.equal(M.kwhHane(mk({}), 0), C.KWH_HANE);
  assert.ok(Math.abs(M.kwhHane(mk({cg: 2}), 1) - C.KWH_HANE * 1.02) < 1e-9);
});

test('calcCAPEX(): güneş ve şebeke pozitif ve sonlu', () => {
  for (const src of ['solar', 'grid']) {
    const v = M.calcCAPEX(src, mk({}), prov(7));
    assert.ok(Number.isFinite(v) && v > 0, src);
  }
});

test('calcCAPEX(): rüzgar fizibilse sonlu, değilse Infinity', () => {
  const ok = M.calcCAPEX('wind', mk({}), prov(17));   // Çanakkale 5.8 m/s
  assert.ok(Number.isFinite(ok) && ok > 0);
  assert.equal(M.calcCAPEX('wind', mk({}), prov(30)), Infinity); // Hakkari 3.2 m/s
});

test('calcCAPEX(): eğim CAPEX\'i artırır', () => {
  assert.ok(M.calcCAPEX('solar', mk({egim: 30}), prov(7)) > M.calcCAPEX('solar', mk({egim: 0}), prov(7)));
});

test('upgradeYr(): nüfus artışı 0 ve ufuk kısaysa trafo aşılmaz → null', () => {
  // Not: cg=0 modelde `p.cg||2` ile varsayılan 2'ye düşer; bu yüzden ufku kısaltıyoruz.
  assert.equal(M.upgradeYr(mk({nuf: 0, yil: 5})), null);
  assert.equal(M.upgradeYr(mk({nuf: 0, cg: 0})), M.upgradeYr(mk({nuf: 0, cg: 2})));
});

test('upgradeYr(): yüksek büyümede ufuk içinde bir yıl döner', () => {
  const y = M.upgradeYr(mk({cg: 8, nuf: 5}));
  assert.ok(Number.isInteger(y) && y >= 1 && y <= 15);
});

test('simulate(): deterministik — aynı girdi iki kez aynı çıktı', () => {
  const a = M.simulate('solar', prov(7), mk({}), 'offgrid', false, 'kamu');
  const b = M.simulate('solar', prov(7), mk({}), 'offgrid', false, 'kamu');
  assert.deepEqual(a, b);
  assert.equal(a.years.length, 15);
  assert.equal(a.error, null);
});

test('simulate(): rüzgar fizibil değilse hata yolu', () => {
  const r = M.simulate('wind', prov(30), mk({}), 'ongrid', false, 'kamu');
  assert.ok(r.error);
  assert.equal(r.capex, 0);
  assert.equal(r.npv, -1e12);
  assert.equal(r.roi, null);
  assert.deepEqual(r.years, []);
});

test('simulate(): off-grid güneşte batarya yenileme yılında extra > 0', () => {
  const r = M.simulate('solar', prov(7), mk({}), 'offgrid', false, 'kamu');
  assert.ok(r.years[C.BATT_YEAR - 1].extra > 0);
  assert.equal(r.years[0].extra, 0);
});

test('recommend(): her ilde solar/wind/grid\'den biri', () => {
  for (const pr of D.P81) {
    const r = M.recommend(pr, mk({}), 'ongrid', false, 'kamu');
    assert.ok(['solar', 'wind', 'grid'].includes(r), pr.n);
  }
});

test('recommend(): rüzgar fizibil değilse wind önerilmez', () => {
  for (const pr of D.P81.filter(p => !M.windFeasible(p.w)))
    assert.notEqual(M.recommend(pr, mk({}), 'offgrid', false, 'kamu'), 'wind');
});

test('haversineKm(): Ankara → İstanbul ≈ 350 km (±15), simetrik, aynı nokta 0', () => {
  const a = prov(6), i = prov(34);
  const d = M.haversineKm(a.la, a.lo, i.la, i.lo);
  assert.ok(Math.abs(d - 350) <= 15, String(d));
  assert.ok(Math.abs(d - M.haversineKm(i.la, i.lo, a.la, a.lo)) < 1e-9);
  assert.equal(M.haversineKm(a.la, a.lo, a.la, a.lo), 0);
});

test('regresyon: tools/baseline.json (v11 çıktıları) ile birebir aynı', () => {
  assert.equal(base.cases.length, CASES.length);
  CASES.forEach((c, i) => {
    const got = JSON.parse(JSON.stringify(runCase(M, D.P81, c)));
    assert.deepEqual(got, base.cases[i].output, `vaka #${i}`);
  });
});
