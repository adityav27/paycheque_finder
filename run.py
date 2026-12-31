#!/usr/bin/env python3
"""PS-01 estimator.   python run.py --input cases.jsonl --output predictions.csv
Standard library only, no network, same input gives the same output."""
import argparse
import csv
import json
import math
import os
from math import fsum as sum          # exact, so that every Python version gives the same result

from features import existing_emi, features
from features_extra import extra, passes_through

MODEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models', 'income.json')
SHARES = [0.10 + 0.005 * i for i in range(61)]          # shares of the middle estimate that can be offered as EMI


def tree(nodes, x):
    i = 0
    while True:
        f, cut, left, right, value = nodes[i]
        if f < 0:
            return value
        i = left if x[f] <= cut else right


def predict(model, x):
    return model['base'] + sum(tree(t, x) for t in model['trees'])


def points(models, x):
    """Seven points of the likely income range (5% to 95%), as log(income / credits)."""
    return sorted(predict(q, x) for q in models)


def best_share(q, at, stretch):
    """The share of the middle estimate with the least expected penalty over the whole range (over-lending counts three times).
    The range is widened by 'stretch', because real cases differ from the ones we trained on."""
    z = [(v - q[3]) * stretch for v in q]
    z = [z[0] - max(0.05, z[1] - z[0]) * 1.8 - 0.03] + z + [z[-1] + max(0.05, z[-1] - z[-2]) * 1.8 + 0.03]
    p = [0.0] + list(at) + [1.0]
    for i in range(len(z)):
        z[i] = z[i] + i * 1e-6 if i == 0 else max(z[i - 1], z[i] + i * 1e-6)

    def chance_below(v):
        j = min(max(len([e for e in z if e <= v]), 1), len(z) - 1)
        return min(1.0, max(0.0, p[j - 1] + (p[j] - p[j - 1]) * (v - z[j - 1]) / (z[j] - z[j - 1])))
    risk = [3 * chance_below(math.log(k / 0.40)) + 1 - chance_below(math.log(k / 0.20)) for k in SHARES]
    risk = [risk[0]] + risk + [risk[-1]]                # smooth over neighbours, so tiny changes do not flip the choice
    smooth = [round((risk[i - 1] + risk[i] + risk[i + 1]) / 3, 12) for i in range(1, len(risk) - 1)]
    return SHARES[smooth.index(min(smooth))]


def estimate(case, m):
    old, total = features(case)
    x = old + extra(case, total)
    broad = [sum(v) / 2 for v in zip(*(points(q, x) for q in m['broad']))]          # trained on all worlds
    own = [sum(v) / 2 for v in zip(*(points(q, x) for q in m['specialist']))]       # trained on our first generator only
    weight = m['specialist_weight'] / (1 + math.exp(-predict(m['gate'], x)))        # how much the statement looks like that generator
    q = [a * (1 - weight) + b * weight for a, b in zip(broad, own)]
    income = total * math.exp(q[3])
    lower = min(income, total * math.exp(q[1]) * m['lower_margin'])
    emi = income * best_share(q, m['points'], m['stretch'])
    out, debits = passes_through(case)
    if out >= 0.7 and debits >= 0.7:                    # customers' money passing through: only what stays can be income
        income = total * max(1 - out, 0.10)
        lower, emi = min(lower, 0.55 * income), min(emi, 0.24 * income)
    return income, lower, existing_emi(case), emi


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', required=True)
    a = ap.parse_args()
    with open(MODEL, encoding='utf-8') as f:
        m = json.load(f)
    with open(a.input, encoding='utf-8') as f, open(a.output, 'w', newline='', encoding='utf-8') as out:
        w = csv.writer(out)
        w.writerow(['case_id', 'stable_monthly_income', 'income_lower_bound', 'existing_emi', 'max_emi'])
        for line in f:
            if line.strip():
                c = json.loads(line)
                w.writerow([c['case_id']] + ['%.2f' % v for v in estimate(c, m)])


if __name__ == '__main__':
    main()
