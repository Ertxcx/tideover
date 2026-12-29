# Plan

## The idea

Most money apps report what you already spent. People running short need a different answer: *can I spend this now?* Tideover is built around that one question.

Directions considered:

| Direction | Verdict |
|---|---|
| Expense tracker with charts | Common, and only looks backwards |
| Strict envelope budgeting | Works, but takes effort many people don't keep up |
| Bank-linked dashboard | Needs a paid data provider, a server, and a lot of trust |
| **Daily amount until payday** | **Chosen.** One number, useful on day one, needs no server |

## How the daily amount works

```
  balance now
- bills due before payday (late ones count as due today)
- savings still to set aside this pay period
- cushion
= money free to spend, divided by the days until payday
```

Paying a bill or adding to a goal doesn't change the daily amount, because that money was already held back. Pay isn't counted until you confirm it arrived.

## App structure

```
index.html            page shell and security policy
css/app.css           all styling, light and dark
js/core.js            all money logic, no page code, fully testable
js/store.js           saving, undo, syncing between open tabs
js/ui.js              safe HTML, money and date formats, messages
js/chart.js           the tide chart and monthly columns
js/dialogs.js         every form
js/app.js             page switching and button actions
js/views/start.js     first visit and setup
js/views/today.js     daily amount, chart, can I afford it, bills
js/views/activity.js  entries, search, import, export
js/views/plan.js      bills, budgets, forgotten charges
js/views/goals.js     savings goals, debt payoff
js/views/insights.js  monthly breakdown
js/views/settings.js  pay, currency, appearance, backup
sw.js                 offline support
test/core.test.js     tests for the money logic
```

Money is stored as whole hundredths, never decimals, so sums can't drift. Dates are plain `YYYY-MM-DD` text, so time zones can't shift a bill.

## Web design

The look comes from nautical charts, because the balance behaves like a tide: high at payday, falling until the next one.

| Colour | Light | Dark | Used for |
|---|---|---|---|
| Deep water | `#ffffff` | `#10222d` | Background |
| Shallows | `#cde7f2` | `#1d4a60` | Money you have |
| Water line | `#2a86b3` | `#3c93bf` | Balance, bars |
| Land | `#f4dfa8` | `#5b4d2b` | Money kept back, notices |
| Magenta | `#a8246f` | `#f29ac9` | Buttons and bills |
| Ink | `#14303d` | `#e6f0f4` | Text |

- **Type:** Libre Franklin, stored in the app. On the chart, labels on the water are italic and labels on land are upright, as on real sea charts.
- **Today page:** the answer is a full sentence, not a number in a box. The chart runs the full width of the window.
- **Everything else** stays quiet: plain lists, one main button, no decorative cards.
- **Phone:** the five pages move to a bar at the bottom.
- **Access:** works by keyboard, follows device dark mode, never relies on colour alone.

## Next ideas

1. Custom categories
2. Shared household view through a file both people can open
3. Encrypted backup
4. More languages
