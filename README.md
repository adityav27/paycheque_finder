# Magikarp · PS-01 Paycheque Finder

Team ID: TB-184

## How to run

Python 3.11, standard library only. No network or GPU needed.

```bash
pip install -r requirements.txt
python run.py --input cases.jsonl --output predictions.csv
```

The same input always gives the same output.

**Try it in the browser:** https://adityav27.github.io/paycheque_finder/ runs the same model on your device, in English and Hindi. Its files are in `docs/`; you can also open `docs/index.html` directly, with nothing to install. It is a demo only; `run.py` does not use it.

## What is in this repository

```
├── README.md
├── requirements.txt
├── run.py                 the estimator: reads cases, writes predictions.csv
├── models/income.json     the trained trees
├── testcases/             our 100 synthetic cases and how they were made
├── report/                summary, memo, deck and an example explanation screen
│
│   Extras, not used by run.py
├── generator.py           writes the 100 test cases
├── explain.py             makes the explanation screen
├── screen_template.html   the page explain.py fills in
└── docs/                  the website
```

## What we built

**Estimator (`run.py` and `models/income.json`).** Each credit is sorted into work money or something else, such as a refund, a loan, an own transfer, family money or a payment that bounced back. Large bounced payments and marked loans are taken out before anything is measured. The history is then turned into 69 numbers: monthly and weekly totals, the size and spread of credits, payment modes, spending, and how complete the last month is. Decision trees read these numbers and predict a range for the person's income.

It is one model for everyone: 3,080 small trees, trained on many kinds of synthetic workers.

- `stable_monthly_income` is the middle of the predicted range.
- `income_lower_bound` is the point that income should pass nine times in ten, reduced by another 20% because real cases will differ from ours.
- `existing_emi` is found from loan, lender or mandate words, or from equal debits on about the same day of several months.
- `max_emi` is a share of the estimated income, usually about a quarter and never above 40%. The share falls when the true income could be well below the estimate, because lending too much is penalised three times as heavily as lending too little. The existing EMI is not subtracted; it is reported next to it.
- If at least 70% of the money received leaves again to recharge, wallet or bill-payment operators, we treat it as customers' money. Only what stays can count as income.

**What income means here.** Money received from work in a normal month. Festival and harvest peaks, refunds, loans, own transfers and family money are left out. **For shops, street vendors and tailors this is sales before costs, not profit.**

**Explanation screen (`explain.py`).** One page in English and Hindi for the borrower and a human reviewer. It shows which credits were used or set aside and why, the EMIs found, and what a short statement cannot tell us. Open `report/explanation_screen.html` for an example, or make your own:

```bash
python explain.py --input testcases/cases.jsonl --output screen.html --case PF-001 PF-030
```

**Generator (`generator.py`).** It writes our 100 test cases, the same ones every time. See `testcases/README.md`.

```bash
python generator.py --out testcases/cases.jsonl
```

## Results and known limits

| Tested on | Score |
|---|---|
| Our own 100 cases | 95.0 |
| New people from our generator | 93 |
| The same generator with other wording or a tougher mix | 80 to 96 |
| Contract workers / seasonal workers | 87 / 54 |
| Shops / irregular jobs | 48 / 42 |

- All rows except the first use 3,000 new people per set. The average of the nine sets is 75.7.
- For the last two rows, the tested model had not been trained on that simulator. The submitted model was trained on all four.
- **An earlier version did much worse in a separately written test:** 34 when income means sales and 0 when it means earnings after costs. The submitted version has not been run on that test.
- Cash that never reaches the bank and very irregular work remain the main weaknesses.
- An EMI based on sales can be too high for a shop with thin margins.
- Every person is synthetic. Nothing here has been tested on real statements.

## Data, models and tools used

`models/income.json` is our own model. It was trained on 28,000 synthetic people: 12,000 from `generator.py`, which count double, and 16,000 from four other simulators we wrote. No pretrained model and no real person's records were used. The training code is not in this repository.

| What | Used for | Licence |
|---|---|---|
| [PLFS 2025](https://www.mospi.gov.in/uploads/publications_reports/publications_reports1780040415321_0624fb13-fb47-40bc-b470-7c7e9635c3ef_PLFS_2025_F_REV_29052026.pdf), Government of India | Published averages only, to set income levels | Government publication |
| [FIH26 D5 Lite](https://www.kaggle.com/datasets/rupeshrbih/fih26-d5-lite-sample), a synthetic dataset | Typical size and spread of gig payouts | CC BY-NC-SA 4.0 |
| Build for Billions starter kit | Case format and sample cases | From the organisers |
| [NumPy](https://numpy.org) and [scikit-learn](https://scikit-learn.org) | Training only | BSD 3-Clause |
| [Claude Code](https://claude.com/claude-code) (Anthropic) | Writing and testing the code and documents | Commercial AI tool |
