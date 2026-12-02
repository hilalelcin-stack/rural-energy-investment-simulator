// Refaktör ÖNCESİ çalıştırılır: v11 modelinin çıktısını tools/baseline.json'a yazar.
//   node tools/baseline.js
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const loadV11 = require('./load-v11');
const {CASES, sweep, runCase} = require('./cases');
const M = loadV11();
const cases = CASES.map(c => ({input: c, output: runCase(M, M.P81, c)}));
const sw = sweep(M.P81).map(c => runCase(M, M.P81, c));
const sweepHash = crypto.createHash('sha256').update(JSON.stringify(sw)).digest('hex');
const out = {generated: new Date().toISOString(), source: 'git dff918d:index.html (v11)', cases, sweep: {count: sw.length, sha256: sweepHash}};
fs.writeFileSync(path.join(__dirname, 'baseline.json'), JSON.stringify(out, null, 1));
console.log(`baseline.json: ${cases.length} vaka + ${sw.length} tarama (sha256 ${sweepHash.slice(0,12)}…)`);
