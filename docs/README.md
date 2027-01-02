# Paycheque Finder: the website

Reads one to six months of a person's transactions, finds the steady income underneath and suggests a loan instalment (EMI) that fits. In English and Hindi, for phones and computers, in light and dark.

Made by team Magikarp (TB-184) for Build for Billions, problem PS-01. The entry itself is [one folder up](../README.md).

## Open it

Go to https://adityav27.github.io/paycheque_finder/, or double-click `index.html`. There is nothing to install or build, and the copy on your computer works offline. New here? Press "Take the tour".

## What you can do

- **Run a person** from the list and see the income, the EMI and the reasons. Point at any chart to read it.
- **Run 100 people** and get a score, with charts of where it fits and where it does not.
- **Add your own data** with "+": upload a `.jsonl` or `.json` file, paste it, drop it on the page, or type it in a table. The format is explained under "How to use", with an example file to download.
- **What if…** Add a loan, bounced payments or a festival rush to the statement and see whether the answer holds.
- **Settings** (the gear): change how careful the model is, then run again. The defaults are the submitted model.
- **Download `predictions.csv`** for any set of people.

Useful links: add `?lang=hi`, `?theme=dark` or `?case=PF-001` to the address.

## How it works

The model runs in the browser. There is no server and nothing is uploaded.

| Path | What it is |
|---|---|
| `js/engine.js` | The estimator from the entry, rewritten in JavaScript |
| `js/app.js`, `js/text.js`, `css/` | The page, its text in both languages and its look |
| `js/dots.js` | The moving dots that form the answer |
| `data/model.js` | The trained trees, unchanged from `../models/income.json` |
| `data/own.js`, `hard.js`, `kit.js` | Synthetic people to run |
| `tests/parity.js` | Checks that the browser and Python versions agree |

To check that both versions give the same numbers, run this from the main folder of the repository:

```bash
python run.py --input testcases/cases.jsonl --output predictions.csv
node docs/tests/parity.js testcases/cases.jsonl predictions.csv
```

They agreed to the paisa on 5,205 statements, 500 of them deliberately odd.

## Limits

Every person is synthetic, and nothing has been tested on real statements. Cash that never reaches the bank is invisible, and for shops the estimate is sales, not profit. This is advice for a human reviewer, not a loan offer.

## Credits

Typeface: [Anek](https://github.com/EkType/Anek) by Ek Type, SIL Open Font License (`fonts/OFL.txt`). Written and tested with [Claude Code](https://claude.com/claude-code). Data sources are listed in the [main README](../README.md).
