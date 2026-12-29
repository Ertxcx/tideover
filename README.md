# Tideover

Tideover tells you how much you can spend today and still make it to payday. It holds back your bills, savings and a safety cushion, then shares out what's left, one day at a time.

- **Private.** No account, no bank login, no tracking. Your numbers stay in your browser.
- **Works offline.** Install it from the browser menu on a phone or computer.
- **Simple to run.** Plain HTML, CSS and JavaScript, with no packages to install and nothing to build.

## What it does

| Page | What it helps with |
|---|---|
| Today | Your daily amount, a chart of your balance until payday, "Can I afford it?", and upcoming bills |
| Activity | Every entry, with search, plus CSV import from your bank and CSV export |
| Plan | Bills, monthly budgets, and regular charges you may have forgotten |
| Goals | Savings goals with finish dates, and two ways to pay off debt compared |
| Insights | Where your money went, and what changed since last month |

## Run it

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://` pages.

Run the tests (Node 20 or later):

```bash
node --test
```

## Put it online

With GitHub Pages: open **Settings, Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`. Pages on a private repository needs a paid GitHub plan. Any other static host works too.

## Good to know

- Data lives in one browser and doesn't sync. Clearing browsing data deletes it, so use **Settings, Download backup**. The backup isn't encrypted.
- Changing currency changes the symbol only. Amounts aren't converted.
- Results are estimates based on what you enter, not financial advice.

The ideas, structure and design are in [docs/PLAN.md](docs/PLAN.md).
