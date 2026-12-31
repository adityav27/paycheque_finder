# How we built our test cases

`generator.py` creates 100 synthetic people from a fixed seed. The person's normal monthly income is drawn first, and the transactions are built from it.

**Who.** Eight kinds of worker, 12 or 13 of each: delivery rider, construction worker, kirana shop, street vendor, tailor, electrician or plumber, farm labourer, and salaried worker with a side gig. Histories run from one to six months.

**True income.** Money received from work in a normal month. Festival and harvest peaks, refunds, loans, own transfers, family money and cashback do not count. For shops, vendors and tailors it is sales, not profit, following the kit's shop sample.

**What the cases test.** Each case mixes two or three features: existing EMIs, a large loan credit, a supplier refund, transfers from an own account, family money, a payment that bounced back, a festival peak, a weak month, a last month that stops partway, or an EMI that starts midway. In a fifth of the cases the narrations give no reason for a payment.

**Why they are plausible.** Income levels are guided by published averages from the PLFS 2025 survey and the kit's samples. Riders are paid weekly, shops by many small QR payments, and labourers by the day or week. Cash reaches the bank as a few round deposits.

**Where they are unrealistic.** Work patterns are simplified and have no daily balance. Most cash is assumed to be deposited. Amounts such as the cash share and the size of refunds are our own judgement. A draw that breaks a kit rule is replaced by a new one, so people with a lot of undeposited cash are missing.
