"""Turns one transaction history into numbers. Standard library only; used by run.py and explain.py."""
import math
import re
from collections import defaultdict
from math import fsum as sum          # exact, so that every Python version gives the same result
from statistics import median

NOT_INCOME = re.compile(r'REFUND|RETURN|CREDIT NOTE|CRN|REVERS|\bREV\b|FAILED|LOAN|DISB|FINANCE|NBFC|LENDING|UDHAAR|\bSELF\b|\bOWN\b|'
                        r'SAVINGS|FAMILY|GHAR|BROTHER|SISTER|FATHER|MOTHER|WIFE|HUSBAND|GIFT|CASHBACK|REWARD|INTEREST', re.I)
WORK = re.compile(r'PAYOUT|SETTLEMENT|SALARY|WAGE|MAJDOORI|MAZDOORI|LABOUR|CONTRACTOR|THEKEDAR|SALE|MERCHANT|CUSTOMER|STITCH|SILAI|REPAIR|KAAM|'
                  r'RIDE|DELIVERY|PARTNER|STAFFING|BILL|SERVICE|BUILDER|PAYMENT|FITTING|ALTERATION|HARVEST|\bPAY\b|\bJOB\b', re.I)
EMI = re.compile(r'\bEMI\b|\bE?NACH\b|\bACH\b|\bECS\b|LOAN|FINANCE|MICROFIN|NBFC|INSTAL|KIST|FINCORP|FINSERV|FINCARE|\bFIN\b|LENDER|LENDING|KREDIT', re.I)
NOT_EMI = re.compile(r'RENT|INSUR|PREMIUM|\bSIP\b|CHIT|DEPOSIT|\bRD\b|SCHOOL|FEES|RECHARGE|ELECTRIC|SUBSCRI|OTT|SALARY|SUPPL|STOCK|MANDI', re.I)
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
