#!/usr/bin/env python3
"""Synthetic Indian transaction histories with a hidden true income (PS-01).

    python generator.py --out testcases/cases.jsonl        # the 100 submitted cases, always identical

TRUE INCOME = money received from work in a NORMAL month. Festival and harvest peaks are left out, and so are
refunds, loans, own transfers, family money and cashback. For a shop it is sales, not profit: this follows the
kit's sample S01-003 (truth 26,000 against 26,564 of monthly QR sales). Every number below is an assumption;
the comments give the source where there is one. No record of any real person is used.
"""
import argparse
import calendar
import json
import random

# type: (typical normal-month takings in rupees, month-to-month spread, share of takings deposited as cash, chance of a peak)
# Levels: PLFS 2025 (casual labour Rs 453/day; self-employed Rs 14,861 gross per 30 days), the kit samples, and
# synthetic FIH26 gig payouts (median about Rs 16,200 a month, spread about 0.24).
TYPES = {
    'delivery_rider':     (16000, 0.15, 0.00, 0.15),
    'construction_worker': (11500, 0.25, 0.25, 0.10),
    'kirana_shop':        (27000, 0.10, 0.25, 0.30),
    'street_vendor':      (15000, 0.18, 0.45, 0.25),
    'tailor':             (11500, 0.20, 0.35, 0.50),
    'electrician_plumber': (16500, 0.25, 0.25, 0.10),
    'farm_labourer':      (10000, 0.25, 0.20, 0.40),
    'salary_plus_gig':    (17500, 0.05, 0.00, 0.10),
}
FIRST = 'Ramesh Suresh Anita Vijay Sunita Imran Lakshmi Manoj Pooja Arjun Kavita Salim Deepak Meena Ravi Geeta Farhan Asha Kiran Mohan'.split()
LAST = 'Kumar Sharma Yadav Patil Das Khan Reddy Nair Gupta Singh Verma Joshi Mondal Ansari Naidu Thakur'.split()
WORDS = {
    'delivery_rider': ['FOOD DELIVERY PAYOUT', 'RIDER WEEKLY SETTLEMENT', 'ZIPDROP LOGISTICS PAYOUT', 'QUICKMEAL PARTNER PAY'],
    'construction_worker': ['LABOUR CONTRACTOR', 'SITE MAJDOORI', 'SRI SAI BUILDERS', 'THEKEDAR PAYMENT'],
    'kirana_shop': ['QR SALE', 'PAYMENT FROM PHONE', 'MERCHANT QR', 'GROCERY BILL'],
    'street_vendor': ['QR SALE', 'CHAAT STALL', 'SABZI', 'PAYMENT FROM PHONE'],
    'tailor': ['STITCHING', 'BLOUSE SILAI', 'ALTERATION', 'CUSTOMER'],
    'electrician_plumber': ['REPAIR WORK', 'WIRING KAAM', 'TAP FITTING', 'SERVICE VISIT'],
    'farm_labourer': ['FARM LABOUR CONTRACTOR', 'KHET MAJDOORI', 'HARVEST WAGES', 'FPO PAYMENT'],
    'salary_plus_gig': ['SALARY', 'STAFFING AGENCY PAY', 'WAGES CREDIT'],
    'side': ['WEEKEND RIDES', 'PART TIME DELIVERY'],
    'refund': ['DISTRIBUTOR REFUND', 'STOCK RETURN', 'CREDIT NOTE', 'ORDER REFUND'],
    'loan': ['LOAN DISBURSAL', 'EASYRUPEE FINANCE DISB', 'PERSONAL LOAN CR'],
    'own': ['SELF TRANSFER', 'FROM OWN SAVINGS', 'OWN ACCOUNT'],
    'family': ['FAMILY', 'GHAR KHARCH', 'BROTHER', 'GIFT'],
    'cashback': ['CASHBACK', 'REWARD'],
    'reversal': ['REVERSAL', 'FAILED TXN RETURN'],
    'emi': ['EASYRUPEE FINANCE EMI', 'ACH D- SMALL FINANCE LTD-EMI', 'NACH DR MICROFIN', 'TWO WHEELER LOAN EMI'],
    'rent': ['HOUSE RENT', 'ROOM RENT'],
    'supplier': ['WHOLESALE SUPPLIER', 'STOCK PURCHASE', 'MANDI'],
    'regular': ['INSURANCE PREMIUM', 'CHIT FUND', 'RECURRING DEPOSIT', 'SCHOOL FEES'],
    'home': ['KIRANA STORE', 'TEA STALL', 'PETROL PUMP', 'MOBILE RECHARGE', 'VEG VENDOR', 'MEDICAL HALL', 'AUTO FARE', 'ELECTRICITY BILL'],
}


def narrate(r, role, mode, style, who):
    """style: clear (reason written), bank (name first, reason sometimes missing), coded (no reason at all)."""
    if mode == 'CASH':
        return r.choice(['CASH DEPOSIT/BRANCH', 'BY CASH', 'CDM CASH DEP'])
    ref, word = str(r.randrange(10 ** 5, 10 ** 6)), r.choice(WORDS[role])
    if style == 'clear':
        return '%s/%s/%s' % (mode, word, ref)
    if style == 'bank':
        return '%s-%s-%s%s' % (mode, who, ref, '-' + word if r.random() < 0.6 else '')
    return r.choice(['TRF %s' % ref, '%s/%s' % (mode, ref), '%s %s' % (mode, who)])


def make_case(r, cid, kind=None, months=None, style=None, traits=None):
    """One person. traits=None draws the traps at random; otherwise only the named ones are used."""
    kind = kind or r.choice(sorted(TYPES))
    m = months or r.randint(1, 6)
    style = style or r.choices(['clear', 'bank', 'coded'], [4, 4, 2])[0]
    level, spread, cash, peak_p = TYPES[kind]
    spread *= r.uniform(0.5, 1.6)
    cash = min(0.75, cash * r.uniform(0.2, 1.7))
    income = int(round(min(70000, max(4500, level * r.lognormvariate(0, 0.38))), -2))
    chance = r.uniform(0.05, 0.6)
    has = lambda t, p: (t in traits) if traits is not None else r.random() < p
    trap = {
        'refund': has('refund', chance * (1.2 if kind in ('kirana_shop', 'street_vendor', 'tailor') else 0.4)),
        'loan': has('loan', chance * 0.7), 'own': has('own', chance), 'family': has('family', chance),
        'cashback': has('cashback', chance), 'reversal': has('reversal', chance * 0.7),
        'peak': m >= 2 and has('peak', peak_p), 'cutoff': m >= 2 and has('cutoff', 0.12), 'gap': m >= 3 and has('gap', 0.12),
        'regular': has('regular', 0.3), 'emi': has('emi', 0.45), 'midway': has('midway', 0.08),
    }
    names = lambda: '%s %s' % (r.choice(FIRST), r.choice(LAST))
    who = {k: [names() for _ in range(n)] for k, n in (('work', r.randint(1, 4)), ('misc', 3), ('emi', 1), ('refund', 1),
                                                       ('loan', 1), ('own', 1), ('family', 1))}
    start = r.randrange(0, 12)
    cal = [(2025 + (start + i) // 12, (start + i) % 12 + 1) for i in range(m)]
    peaks = set()
    if trap['peak']:
        first = r.randrange(m)
        peaks = {first, first + 1} if m >= 5 and r.random() < 0.4 else {first}
    peak_x, gap_m = r.uniform(1.4, 2.2), (r.randrange(m) if trap['gap'] else -1)
    emis = [round(income * r.uniform(0.05, 0.22)) for _ in range(2 if r.random() < 0.15 else 1)] if trap['emi'] or trap['midway'] else []
    emi_from = r.randrange(1, m) if trap['midway'] and m > 1 else 0
    emi_day, loan_m, spend = r.randint(2, 10), r.randrange(m), r.lognormvariate(4.8, 0.5)
    rent = r.choice([0, 0, round(r.uniform(1200, 6000), -2)])
    sizes = {k: income * r.uniform(a, b) for k, a, b in (('refund', .15, .8), ('own', .1, .6), ('family', .08, .35))}
    regular = round(income * r.uniform(0.03, 0.15), -1)
    every = {k: r.random() < 0.6 for k in ('refund', 'own', 'family')}
    tx = []

    for i, (y, mo) in enumerate(cal):
        last = calendar.monthrange(y, mo)[1]
        end = r.randint(12, 20) if trap['cutoff'] and i == m - 1 else last

        def add(day, amount, direction, mode, role, person):
            if day <= end and amount >= 1:
                tx.append({'date': '%04d-%02d-%02d' % (y, mo, day), 'amount': round(float(amount), 2), 'direction': direction,
                           'mode': mode, 'narration': narrate(r, role, mode, style, person)})
        # ---- income from work, built day by day
        x = max(0.35, r.gauss(1, spread)) * (peak_x if i in peaks else 1) * (r.uniform(0.35, 0.6) if i == gap_m else 1)
        total = income * x
        if kind == 'delivery_rider':
            days = [d for d in range(r.randint(1, 7), last + 1, 7)]
        elif kind == 'salary_plus_gig':
            days = [r.randint(1, 5)]
        elif kind in ('construction_worker', 'farm_labourer'):
            step = r.choice([1, 3, 7])
            days = [d for d in range(1, last + 1, step) if r.random() < 0.85] or [15]
        else:
            n = {'kirana_shop': r.randint(15, 40), 'street_vendor': r.randint(12, 35), 'tailor': r.randint(5, 14)}.get(kind, r.randint(4, 12))
            days = sorted(r.randint(1, last) for _ in range(n))
        side = total * r.uniform(0.08, 0.3) if kind == 'salary_plus_gig' else 0
        weights = [r.gammavariate(4, 1) for _ in days]
        mode = {'salary_plus_gig': 'NEFT', 'delivery_rider': r.choice(['IMPS', 'NEFT', 'UPI'])}.get(kind, 'UPI')
        for d, w in zip(days, weights):
            add(d, (total - side) * (1 - cash) * w / sum(weights), 'credit', mode, kind, r.choice(who['work']))
        if side:
            for d in (7, 21):
                add(d, side / 2, 'credit', 'UPI', 'side', who['misc'][0])
        if cash > 0.02:
            k = r.randint(1, 4)
            for d in sorted(r.randint(1, last) for _ in range(k)):
                add(d, round(total * cash / k, -1), 'credit', 'CASH', kind, '')
        # ---- money that is NOT income
        for t, mode in (('refund', 'NEFT'), ('own', r.choice(['NEFT', 'IMPS'])), ('family', 'UPI')):
            if trap[t] and (every[t] or r.random() < 0.4 or i == loan_m):
                add(r.randint(1, last), sizes[t] * r.uniform(0.85, 1.15), 'credit', mode, t, who[t][0])
        if trap['loan'] and i == loan_m:
            add(r.randint(1, min(last, 12)), round(income * r.uniform(0.5, 2.5), -3) or 5000, 'credit', 'IMPS', 'loan', who['loan'][0])
        if trap['cashback']:
            add(r.randint(1, last), r.uniform(5, 90), 'credit', 'UPI', 'cashback', who['misc'][1])
        if trap['reversal']:
            d, a = r.randint(1, 11), round(income * r.uniform(0.05, 0.3), 2)
            add(d, a, 'debit', 'UPI', 'home', who['misc'][2])
            add(d + 1, a, 'credit', 'UPI', 'reversal', who['misc'][2])
        # ---- money out
        if i >= emi_from:
            for e in emis:
                add(emi_day, e, 'debit', 'OTHER', 'emi', who['emi'][0])
        if rent:
            add(r.randint(1, 6), rent, 'debit', 'UPI', 'rent', who['misc'][0])
        if trap['regular']:
            add(min(12, emi_day + 3), regular, 'debit', r.choice(['OTHER', 'UPI']), 'regular', who['misc'][1])
        if kind in ('kirana_shop', 'street_vendor', 'tailor'):
            part = total * r.uniform(0.35, 0.8)
            for _ in range(4):
                add(r.randint(1, last), part / 4 * r.uniform(0.7, 1.3), 'debit', 'UPI', 'supplier', r.choice(who['misc']))
        for _ in range(r.randint(16, 26)):          # the kit needs 15 or more rows in every month
            add(r.randint(1, end), spend * r.uniform(0.2, 2), 'debit', r.choices(['UPI', 'CARD', 'ATM'], [9, 1, 1])[0], 'home', r.choice(who['misc']))
    tx.sort(key=lambda t: (t['date'], t['direction'], t['amount'], t['narration']))
    credits = sum(t['amount'] for t in tx if t['direction'] == 'credit')
    if income * m > 1.45 * credits or sum(emis) > 0.75 * income:
        return make_case(r, cid, kind, months, style, traits)
    return {'case_id': cid, 'months_available': m, 'transactions': tx,
            'truth': {'true_monthly_income': income, 'existing_emi': sum(emis)}}


def submitted_cases():
    """100 fixed cases: every worker type, every length from 1 to 6 months, and each trap used on purpose."""
    r = random.Random(20261229)
    kinds, out = sorted(TYPES), []
    traps = [['loan', 'emi'], ['refund', 'regular'], ['own', 'emi'], ['peak', 'family'], ['cutoff', 'emi'], ['family', 'loan'],
             ['gap', 'cashback'], ['reversal', 'own', 'emi'], ['peak', 'refund', 'emi'], ['midway', 'loan']]
    for i in range(100):
        out.append(make_case(r, 'PF-%03d' % (i + 1), kinds[i % 8], i // 8 % 6 + 1, ['clear', 'bank', 'bank', 'clear', 'coded'][i % 5],
                             traps[(i * 3 + i // 10) % 10]))
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='testcases/cases.jsonl')
    a = ap.parse_args()
    with open(a.out, 'w', encoding='utf-8', newline='\n') as f:
        for c in submitted_cases():
            f.write(json.dumps(c, ensure_ascii=False) + '\n')
    print('wrote 100 cases to', a.out)
