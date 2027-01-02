#!/usr/bin/env python3
"""PS-01 estimator.   python run.py --input cases.jsonl --output predictions.csv
Standard library only, no network, same input gives the same output.
Everything the estimator needs is in this file and models/income.json."""
import argparse
import calendar
import csv
import json
import math
import os
import re
from collections import defaultdict
from math import fsum as sum          # exact, so that every Python version gives the same result
from statistics import median

# -------------------- 1. Sort the payments and measure the statement
NOT_INCOME = re.compile(r'REFUND|RETURN|CREDIT NOTE|CRN|REVERS|\bREV\b|FAILED|LOAN|DISB|FINANCE|NBFC|LENDING|UDHAAR|\bSELF\b|\bOWN\b|'
                        r'SAVINGS|FAMILY|GHAR|BROTHER|SISTER|FATHER|MOTHER|WIFE|HUSBAND|GIFT|CASHBACK|REWARD|INTEREST', re.I)
WORK = re.compile(r'PAYOUT|SETTLEMENT|SALARY|WAGE|MAJDOORI|MAZDOORI|LABOUR|CONTRACTOR|THEKEDAR|SALE|MERCHANT|CUSTOMER|STITCH|SILAI|REPAIR|KAAM|'
                  r'RIDE|DELIVERY|PARTNER|STAFFING|BILL|SERVICE|BUILDER|PAYMENT|FITTING|ALTERATION|HARVEST|\bPAY\b|\bJOB\b', re.I)
EMI = re.compile(r'\bEMI\b|\bE?NACH\b|\bACH\b|\bECS\b|LOAN|FINANCE|MICROFIN|NBFC|INSTAL|KIST|FINCORP|FINSERV|FINCARE|\bFIN\b|LENDER|LENDING|KREDIT', re.I)
NOT_EMI = re.compile(r'RENT|INSUR|PREMIUM|\bSIP\b|CHIT|DEPOSIT|\bRD\b|SCHOOL|FEES|RECHARGE|ELECTRIC|SUBSCRI|OTT|SALARY|SUPPL|STOCK|MANDI', re.I)
BACK = re.compile(r'REVERS|\bREV\b|RETURN|FAILED|REFUND|BOUNCE', re.I)
LENT = re.compile(r'LOAN|DISB|LENDING|NBFC|UDHAAR', re.I)
MODES = ('UPI', 'NEFT', 'IMPS', 'CASH', 'OTHER')


def by_month(case):
    d = defaultdict(list)
    for t in case['transactions']:
        d[t['date'][:7]].append(t)
    return [d[k] for k in sorted(d)]


def credits_used(case):
    """(transaction, counted, why) for every credit: the plain-language side of the estimate."""
    out = []
    for month in by_month(case):
        debits = defaultdict(list)
        for t in month:
            if t['direction'] == 'debit':
                debits[t['amount']].append(t['date'])
        for t in month:
            if t['direction'] == 'credit':
                back = any(0 <= int(t['date'][8:]) - int(d[8:]) <= 5 for d in debits.get(t['amount'], []))
                if back:
                    out.append((t, False, 'same amount left the account just before: a reversal'))
                elif NOT_INCOME.search(t['narration']) and not re.search('SALARY|WAGE', t['narration'], re.I):
                    out.append((t, False, 'looks like a refund, loan, own or family transfer'))
                else:
                    out.append((t, True, 'counted as money from work'))
    return out


def settled(case):
    """The statement without money that only came and went: payments that bounced back (both sides) and credits marked as loans. Applied when they
    are more than a quarter of all credits; smaller amounts are normal and the trees already allow for them. A round amount (500, 1,000) can come
    back by chance, so it counts as bounced only when the text says so or is the same."""
    tx, gone = case['transactions'], set()
    for t, _, why in credits_used(case):
        if 'reversal' in why:
            left = [d for d in tx if d['direction'] == 'debit' and d['amount'] == t['amount'] and d['date'][:7] == t['date'][:7]
                    and 0 <= int(t['date'][8:]) - int(d['date'][8:]) <= 5 and id(d) not in gone and (d['narration'] == t['narration'] or BACK.search(t['narration']) or t['amount'] % 50)]
            if left:
                gone |= {id(left[-1]), id(t)}
        elif why.startswith('looks') and LENT.search(t['narration']):
            gone.add(id(t))
    credit = lambda rows: sum(t['amount'] for t in rows if t['direction'] == 'credit')
    if credit([t for t in tx if id(t) in gone]) <= 0.25 * credit(tx):
        return case
    keep = [t for t in tx if id(t) not in gone]
    if not credit(keep) or {t['date'][:7] for t in keep} != {t['date'][:7] for t in tx}:
        return case
    return dict(case, transactions=keep)


def loans_found(case):
    """Instalments still running, as (monthly amount, dates it was paid). A debit is a loan payment when its text names a lender, a loan or a mandate, or when
    exactly the same amount leaves on about the same day of the month (rent, insurance and other bills removed)."""
    months = by_month(case)
    n, spend = len(months), [t['amount'] for mo in months for t in mo if t['direction'] == 'debit']
    big = max(300, 2 * median(spend)) if spend else 300
    named, plain = defaultdict(list), defaultdict(list)
    bills = {t['amount'] for mo in months for t in mo if t['direction'] == 'debit' and NOT_EMI.search(t['narration'])}
    for i, month in enumerate(months):
        for t in month:
            if t['direction'] == 'debit' and not NOT_EMI.search(t['narration']):
                (named if EMI.search(t['narration']) else plain)[t['amount']].append((i, int(t['date'][8:]), t['mode']))
    reach, out = max(int(t['date'][8:]) for t in months[-1]), []
    for a in sorted(set(named) | set(plain)):
        rows = named.get(a, []) + (plain.get(a, []) if a >= big and a not in bills else [])
        if a not in named:                              # nothing in the text: ask for a clear monthly pattern instead
            every, day = len(rows), median(d for _, d, _ in rows) if rows else 0
            rows = [x for x in rows if abs(x[1] - day) <= 5]
            seen = {x[0] for x in rows}
            auto = any(x[2] == 'OTHER' for x in rows)
            if len(seen) < (2 if auto else 3) or len(seen) < 0.7 * (n - min(seen)) or every > len(seen) + 1 or (a % 100 == 0 and not auto):
                continue
        count = defaultdict(int)
        for i, _, _ in rows:
            count[i] += 1
        last, day = max(count), median(d for _, d, _ in rows)
        # not paid in the last month: still running only if that month's data stops before the payment is due
        if last == n - 1 or (last == n - 2 and reach < day + 6):
            twice = sum(c >= 2 for c in count.values())  # one double payment is a late one; every month twice is two loans
            dates = ['%s-%02d' % (months[i][0]['date'][:7], d) for i, d, _ in sorted(rows)]
            out.append((a * (2 if twice >= 2 and twice >= 0.7 * len(count) else 1), dates))
    return out


def existing_emi(case):
    return round(float(sum(a for a, _ in loans_found(case))), 2)


def features(case):
    months = by_month(case)
    n = len(months)
    used = credits_used(case)
    key = lambda t: t['date'][:7]
    names = sorted({t['date'][:7] for t in case['transactions']})
    allc = {k: 0.0 for k in names}
    good, work, uniq = dict(allc), dict(allc), dict(allc)
    amounts = sorted((t['amount'] for t, _, _ in used), reverse=True) or [1.0]
    mid = median(amounts)
    for t, ok, _ in used:
        allc[key(t)] += t['amount']
        if ok:
            good[key(t)] += t['amount']
            if WORK.search(t['narration']) or t['mode'] == 'CASH':
                work[key(t)] += t['amount']
        if t['amount'] <= 4 * mid:
            uniq[key(t)] += t['amount']
    T = max(1.0, sum(allc.values()) / n)
    out = [n, math.log(T)]
    for d in (allc, good, work, uniq):
        v = sorted(d.values())
        out += [median(v) / T, v[0] / T, v[-1] / T, sum(v) / n / T, v[max(0, n // 2 - 1)] / T]
    k = len(amounts)
    out += [k / n, amounts[0] / T, amounts[min(1, k - 1)] / T, amounts[min(2, k - 1)] / T, mid / T, sum(a > 4 * mid for a in amounts) / n]
    for m in MODES:
        x = [t['amount'] for t, _, _ in used if t['mode'] == m]
        out += [sum(x) / n / T, len(x) / n, (max(x) / T if x else 0)]
    out.append(sum(t['amount'] for t, _, _ in used if t['amount'] % 100 == 0) / n / T)
    out.append(sum(t['amount'] for t, ok, w in used if 'reversal' in w) / n / T)
    out.append(sum(t['amount'] for t, _, _ in used if NOT_INCOME.search(t['narration'])) / n / T)
    out.append(sum(bool(re.search('[A-Z]{4}', t['narration'][4:], re.I)) for t, _, _ in used) / max(1, len(used)))
    debit = [t['amount'] for mo in months for t in mo if t['direction'] == 'debit']
    out += [sum(debit) / n / T, (max(debit) if debit else 0) / T, len(debit) / n]
    end = [max(int(t['date'][8:]) for t in mo) for mo in months]
    vals = [allc[x] for x in names]
    out += [end[-1], vals[-1] / T, vals[0] / T, (sum(vals[:-1]) / (n - 1) / T if n > 1 else 1)]
    return out, T


# -------------------- 2. More measurements
THROUGH = re.compile(r'RECHARGE|BILL ?PAY|BBPS|DTH|TOP ?UP|WALLET|OPERATOR|LIGHT BILL|AGENT|COMMISSION', re.I)
OTHER_IN = re.compile(r'REFUND|RFND|RETURN|CREDIT NOTE|\bCRN\b|REVERS|\bREV\b|FAILED|CANCEL|LOAN|DISB|FINANCE|NBFC|LENDING|LENDER|KREDIT|CREDIT LINE|\bRIN\b|KARZ|UDHAAR LIYA|\bSELF\b|\bOWN\b|'
                      r'SAVINGS|\bMY AC|OTHER AC|WALLET|SWEEP|\bFD\b|FAMILY|GHAR|BROTHER|BHAI|SISTER|FATHER|PITAJI|MOTHER|WIFE|HUSBAND|FRIEND|DOST|SPLIT|GIFT|CASHBACK|REWARD|INTEREST|'
                      r'CHIT|COMMITTEE|KITTY|PRIZE|\bDBT\b|SUBSID|PENSION|SCHOLARSHIP|KISAN|CLAIM|MATURITY|INSUR|\bBIMA\b|DEPOSIT RETURN|SECURITY|MATERIAL|SAMAAN|FOR PARTS', re.I)
S = math.fsum                                   # exact sums: the same result on every Python version


def day(t):
    return int(t['date'][:4]) * 372 + int(t['date'][5:7]) * 31 + int(t['date'][8:])


def passes_through(case):
    """(share of credits that leaves again to wallets, operators or billers, all debits as a share of credits)"""
    tx = case['transactions']
    total = max(1.0, S(t['amount'] for t in tx if t['direction'] == 'credit'))
    out = [t for t in tx if t['direction'] == 'debit']
    return S(t['amount'] for t in out if THROUGH.search(t['narration'])) / total, S(t['amount'] for t in out) / total


def extra(case, T):
    tx, n = case['transactions'], len(by_month(case))
    keep = [t for t, ok, _ in credits_used(case) if (ok and not OTHER_IN.search(t['narration'])) or t['mode'] == 'CASH']
    names = sorted({t['date'][:7] for t in tx})
    total = dict.fromkeys(names, 0.0)
    for t in keep:
        total[t['date'][:7]] += t['amount']
    k = names[-1]                               # only the last month can stop partway
    end = max(int(t['date'][8:]) for t in tx if t['date'][:7] == k)
    seen = min(1.0, (end + 1) / calendar.monthrange(int(k[:4]), int(k[5:]))[1])
    v = sorted(total.values())
    adj = sorted(total[x] / (seen if x == k else 1.0) for x in names)
    m0 = S(v) / n
    sd = math.sqrt(S((x - m0) ** 2 for x in v) / n)
    month = [median(v) / T, median(adj) / T, adj[0] / T, adj[-1] / T, sd / max(1, m0), S(adj) / n / T, seen,
             S(adj[1:-1]) / (len(adj) - 2) / T if len(adj) > 2 else S(adj) / n / T]
    first, last = min(day(t) for t in tx), max(day(t) for t in tx)
    weeks = [0.0] * max(1, (last - first) // 7 + 1)
    for t in keep:
        weeks[(day(t) - first) // 7] += t['amount']
    w = sorted(weeks[:-1] if len(weeks) > 2 else weeks)
    wm = S(w) / len(w)
    week = [median(w) * 4.35 / T, w[len(w) // 4] * 4.35 / T, len([x for x in w if x < .05 * max(1, wm)]) / len(w), math.sqrt(S((x - wm) ** 2 for x in w) / len(w)) / max(1, wm)]
    a = [t['amount'] for t in keep] or [0.0]
    rest = [S(v[:-1]) / (len(v) - 1) / T if len(v) > 1 else v[0] / T, (max(1.0, S(sorted(a, reverse=True))) - max(a)) / n / T, existing_emi(case) / T]
    return month + week + rest


# -------------------- 3. Estimate income and choose the EMI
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
    seen = settled(case)                                # without payments that bounced back or large loans
    old, total = features(seen)
    x = old + extra(seen, total)
    q = [sum(v) / 2 for v in zip(*(points(group, x) for group in m['trees']))]      # the average of two groups of trees
    income = total * math.exp(q[3])
    lower = min(income, total * math.exp(q[1]) * m['lower_margin'])
    emi = income * best_share(q, m['points'], m['stretch'])
    out, debits = passes_through(seen)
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
