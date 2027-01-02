/* Does the browser model give the same answers as the submitted Python one?
     node tests/parity.js <cases.jsonl> <predictions.csv written by run.py>  [more pairs]
   Needs only Node, no packages. */
const fs = require('fs'), path = require('path'), PF = require('../js/engine.js');
global.window = {};
require('../data/model.js');
const model = window.PF_MODEL;
let bad = 0, n = 0;
for (let i = 2; i + 1 < process.argv.length; i += 2) {
  const want = new Map(fs.readFileSync(process.argv[i + 1], 'utf8').trim().split(/\r?\n/).slice(1).map(l => [l.split(',')[0], l]));
  const t0 = Date.now();
  let here = 0;
  for (const line of fs.readFileSync(process.argv[i], 'utf8').split('\n')) if (line.trim()) {
    const c = JSON.parse(line), d = PF.decide(PF.read(c, model), model);
    const got = [c.case_id, d.income, d.lower, d.emi, d.max].map(v => typeof v === 'number' ? v.toFixed(2) : v).join(',');
    n++; here++;
    if (got !== want.get(c.case_id)) { if (bad++ < 5) console.log('browser', got, '\npython ', want.get(c.case_id)); }
  }
  console.log(path.basename(process.argv[i]) + ':', here, 'people,', Date.now() - t0, 'ms');
}
if (!n) { console.error('Nothing was compared. Usage: node tests/parity.js <cases.jsonl> <predictions.csv> [more pairs]'); process.exit(1); }
console.log(bad ? bad + ' of ' + n + ' differ' : 'all ' + n + ' identical');
process.exit(bad ? 1 : 0);
