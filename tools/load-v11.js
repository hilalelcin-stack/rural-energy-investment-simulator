// v11 tek dosya index.html'in <script> bloğunu Node vm içinde (DOM/Leaflet stub'larıyla)
// çalıştırıp saf model fonksiyonlarını döndürür. Kaynak: git commit dff918d (v11).
'use strict';
const vm = require('vm');
const {execSync} = require('child_process');
const path = require('path');
module.exports = function loadV11(){
  const repo = path.join(__dirname, '..');
  const html = execSync('git show dff918d:index.html', {cwd: repo, encoding: 'utf8', maxBuffer: 1 << 24});
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('v11 script bloğu bulunamadı');
  const noop = () => {};
  const el = () => ({style:{}, classList:{add:noop,remove:noop}, textContent:'', innerHTML:'', checked:false});
  const ctx = {
    console, Math, JSON, isFinite, isNaN, parseInt, parseFloat, Object, Array, Promise,
    document: {addEventListener: noop, getElementById: el, querySelectorAll: () => [], createElement: el},
    window: {addEventListener: noop, devicePixelRatio: 1},
    L: {}, fetch: () => Promise.reject(new Error('no fetch')), setTimeout: noop,
  };
  vm.createContext(ctx);
  vm.runInContext(m[1] + '\n;globalThis.__API={simulate,recommend,recReason,checkWindFeasible,calcCAPEX,calcProd,upgradeYr,calcRev,calcExtra,P81,PAREA,C};', ctx, {filename: 'index_v11.js'});
  return ctx.__API;
};
