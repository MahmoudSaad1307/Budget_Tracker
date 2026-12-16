# LedgerFlow — Budget Tracking Platform

Angular 17 personal finance application backed by Firebase Authentication and Firebase Realtime Database.

## Features
- **Authentication**: Email/password registration, login, route guards, and automatic token refresh.
- **Dashboard**: Monthly KPI cards, 6-month Income vs. Expenses chart, category spending doughnut chart, goal progress, and new-user onboarding.
- **Budgets**: Monthly category spending limits with live utilization bars and variance badges.
- **Expenses & Income**: Searchable/filterable lists, recurring schedule tracking, and reactive form validation.
- **Financial Goals**: Savings and debt payoff tracking with quick and custom contributions.
- **Reports**: Income vs. Expenses, Budget Variance, Savings Progress, CSV export, and print support.

## Environment Variables (Vercel / Local)
Create `.env.local` from `.env.example` (or configure these in Vercel Project Settings -> Environment Variables):

- `FIREBASE_DB_URL`
- `FIREBASE_API_KEY`
- `FIREBASE_AUTH_DOMAIN`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_STORAGE_BUCKET`
- `FIREBASE_MESSAGING_SENDER_ID`
- `FIREBASE_APP_ID`
- `FIREBASE_MEASUREMENT_ID`

Run locally:
```bash
npm install
npm start
```
