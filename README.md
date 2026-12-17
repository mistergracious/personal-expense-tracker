# Personal Expense Tracker

A beginner-friendly, frontend-only expense tracker built with HTML, CSS, and vanilla JavaScript.

## Features

- Add, edit, delete, search, filter, and sort income and expense transactions.
- Calculate balances, monthly spending, and category totals.
- Set monthly and category budgets with approaching-limit and exceeded-limit warnings.
- Save transactions, budget settings, and theme preference in browser `localStorage`.
- Compare income and expenses over a chosen number of months or all time.
- View category spending for this month, a selected month, a rolling period, a calendar year, or all time.
- Switch between light and dark themes.

## Run locally

Open `index.html` in a browser. The Chart.js charts load from a CDN and need an internet connection. Transaction and budget data stay in this browser's `localStorage`; they are not part of the website files and do not sync to GitHub.

## Git workflow

Run these commands from the `expense-tracker` folder. Each command has one job:

```powershell
git init -b main
git status
git add .gitignore README.md index.html css/styles.css js/app.js
git diff --cached
git commit -m "Start expense tracker"
```

- `git init -b main` starts Git tracking in this folder and names the first branch `main`.
- `git status` shows which files Git sees.
- `git add` stages these project files for the next saved snapshot.
- `git diff --cached` lets you review what is staged before saving it.
- `git commit` records the staged snapshot with a short description.

## Publish with GitHub Pages

This is a static site, so it does not need a build step. After pushing the project to a GitHub repository, open the repository's **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then select branch `main` and folder `/(root)`. GitHub Pages will publish `index.html` from the repository root.

GitHub Pages websites are publicly available on the internet, including when the repository is private on a plan that allows private Pages sites. Keep private information out of the repository and app.

## Learning project notice

Use fictional financial data. This is not a banking or accounting system. Browser `localStorage` is not secure storage for sensitive financial information.
