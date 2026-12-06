# Leo's Projects

My personal website. It's live at **https://leojerome108-lab.github.io**

## What's here
- **About me:** who I am and what I'm learning
- **Highlights:** 5:04 mile, varsity lacrosse, 185 bench, 4.8 GPA
- **Interests:** AI, lacrosse, gym, friends, food, traveling
- **Projects:** things I've built, like a sudoku solver and tic-tac-toe
- **Habit tracker:** a weekly grid. Click once for ✅, twice for ❌, three times to clear (saved in your browser). Each habit can have a goal: every day, N times a week (extra credit for going over), or avoid (each ✅ costs points)
- **Dashboard:** streaks, a bar graph comparing habits, weekly/overall scores with A–F grades, a week-by-week trend, and weekly, monthly and yearly views

- **Portfolio** (`portfolio.html`): my stock portfolio with total value, charts, a gain/loss calendar, news and analyst forecasts. A read-only copy of my Claude portfolio page

- **Nodefront** (formerly Greystone Web Co.): my web design business now lives in its own repo, [leojerome108-lab/nodefront](https://github.com/leojerome108-lab/nodefront), at https://nodefront.com.co. The `greystone/` folder here only holds redirects so old links keep working

- **Profiles** (`profiles.html`): visitors make their own public profile (highlights, interests, projects, habits) and browse everyone else's. Stored in a free Supabase database

## Built with
HTML, CSS and JavaScript, hosted on GitHub Pages. Built with help from Claude.

## Files
| File | What it does |
|------|--------------|
| `index.html` | The page content: text, sections and projects |
| `style.css` | Colors, fonts and layout |
| `script.js` | Terminal typing effect, scroll animations and the habit tracker |
| `profiles.html`, `profiles.js`, `profiles.css` | The profiles page: list, view, make/edit |
| `config.js` | Supabase project URL + publishable key (public by design) |
| `supabase-setup.sql` | Run once in Supabase to create the profiles table and its rules |
| `portfolio.html` | The portfolio page (charts, holdings, calendar, news) |
| `portfolio-data.json` | Holdings, prices and news shown on the portfolio page. Update this to refresh it |
| `history.json` | A year of daily prices for each holding, used by the charts |
| `tools/sync_portfolio.py` | Builds `portfolio-data.json` from the Claude portfolio. A scheduled Claude task runs it every hour while the market is open |
| `tools/patch_portfolio.py` | Turns a fresh copy of the Claude portfolio page into the website version |
| `dashboard.js` | Streaks, scores, grades and the weekly/monthly/yearly views |

## Adding a project
In `index.html`, copy one `<article class="project">` block inside the projects section and change the text.

## Removing a bad profile
In Supabase: **Table Editor → profiles**, find the row, and either set `hidden` to `true` or delete the row.
