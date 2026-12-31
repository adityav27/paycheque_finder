"""Fifteen numbers added in version 3: a monthly level corrected for part-months, the weekly level, and totals without the best month or the
largest payment. Also the check for accounts where customers' money only passes through. Standard library only."""
import calendar
import math
import re
from statistics import median

from features import by_month, credits_used, existing_emi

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
    week = [median(w) * 4.35 / T, w[len(w) // 4] * 4.35 / T, sum(x < .05 * max(1, wm) for x in w) / len(w), math.sqrt(S((x - wm) ** 2 for x in w) / len(w)) / max(1, wm)]
    a = [t['amount'] for t in keep] or [0.0]
    rest = [S(v[:-1]) / (len(v) - 1) / T if len(v) > 1 else v[0] / T, (max(1.0, S(sorted(a, reverse=True))) - max(a)) / n / T, existing_emi(case) / T]
    return month + week + rest
