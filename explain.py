#!/usr/bin/env python3
"""The explanation screen, in English and Hindi, for the borrower and a human reviewer.

    python explain.py --input testcases/cases.jsonl --output screen.html --case PF-001 PF-007

Writes one web page that works offline. Without --case it shows the first 12 cases. Standard library only. Any truth block
in the input is ignored."""
import argparse
import json
import os

from features import by_month, credits_used, loans_found
from features_extra import passes_through
from run import MODEL, estimate

HERE = os.path.dirname(os.path.abspath(__file__))


def summary(case, model):
    income, lower, emi, new = estimate(case, model)
    months, used = by_month(case), credits_used(case)
    names = [m[0]['date'][:7] for m in months]
    first, last = (int(x) for x in (names[0].replace('-', ''), names[-1].replace('-', '')))
    span = (last // 100 - first // 100) * 12 + last % 100 - first % 100 + 1
    bars = [{'m': n, 'work': round(sum(t['amount'] for t, ok, _ in used if ok and t['date'][:7] == n)),
             'other': round(sum(t['amount'] for t, ok, _ in used if not ok and t['date'][:7] == n))} for n in names]
    row = lambda t, why='': {'d': t['date'], 'a': t['amount'], 'n': t['narration'], 'mode': t['mode'], 'why': why}
    work = sorted((t for t, ok, _ in used if ok), key=lambda t: (-t['amount'], t['date']))
    other = sorted(((t, 'back' if 'reversal' in w else 'word') for t, ok, w in used if not ok), key=lambda x: (-x[0]['amount'], x[0]['date']))
    out, debits = passes_through(case)
    return {'id': case['case_id'], 'through': out >= 0.7 and debits >= 0.7, 'from': min(t['date'] for t in case['transactions']), 'to': max(t['date'] for t in case['transactions']),
            'months': len(names), 'missing': span - len(names), 'stops': int(max(t['date'] for t in months[-1])[8:]) < 25,
            'income': round(income), 'lower': round(lower), 'emi': round(emi), 'new': round(new), 'bars': bars,
            'work': [row(t, 'big' if t['amount'] > 1.2 * income else '') for t in work[:5]], 'nwork': len(work), 'other': [row(t, w) for t, w in other[:5]], 'nother': len(other),
            'loans': [{'a': a, 'd': d} for a, d in loans_found(case)],
            'cash': round(100 * sum(t['amount'] for t in work if t['mode'] == 'CASH') / max(1, sum(t['amount'] for t in work)))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--case', nargs='*', help='case_ids to show')
    a = ap.parse_args()
    with open(MODEL, encoding='utf-8') as f:
        model = json.load(f)
    with open(a.input, encoding='utf-8') as f:
        cases = {c['case_id']: c for c in (json.loads(x) for x in f if x.strip())}
    pick = a.case or list(cases)[:12]
    gone = [p for p in pick if p not in cases]
    if gone:
        raise SystemExit('not in the input: ' + ', '.join(gone))
    with open(os.path.join(HERE, 'screen_template.html'), encoding='utf-8') as f:
        page = f.read()
    data = json.dumps([summary(cases[p], model) for p in pick], ensure_ascii=False).replace('<', '\\u003c')
    with open(a.output, 'w', encoding='utf-8', newline='\n') as f:
        f.write(page.replace('/*DATA*/[]', data))
    print('wrote', len(pick), 'case(s) to', a.output)


if __name__ == '__main__':
    main()
