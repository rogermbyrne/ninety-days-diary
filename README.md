# 90 Days

A mobile-first training diary (PWA) for Roger Byrne's 90-day winter training programme, 21 December 2026 to 20 March 2027.

Live: https://rogermbyrne.github.io/ninety-days-diary/

Week 1 starts Monday 21 December 2026. Each week is a Monday–Sunday checklist: easy runs, indoor rides with live watt targets from Working FTP (default 240 W), strength on Wednesday and Friday, and rest days. On a combined day the run and the strength session are ticked separately. Missed or shortened sessions are never treated as failures.

- React + TypeScript + Vite + Tailwind CSS + Lucide + Recharts
- Data is stored only in the browser (localStorage) on the device. No backend, no account, no tracking. On iPhone, Safari, a link opened inside another app, and the home-screen app keep separate copies. Use the home-screen icon, and Export / Import in Settings to move a diary between them.
- Working FTP is editable in Settings or from the header. Dec/Jan easy rides use 50–65%, February Z2 uses 60–70%, February Thursday tempo uses 75–80%, March tempo uses 75–85%. The opening 45-minute ride is 5 min warm-up, 35 min easy aerobic, 5 min cool-down.
- Strength logger: barbell squats, reverse lunges and calf raises, plus Romanian deadlifts on 23 December and glute bridges from 25 December, 2–3 RIR, with last-used weights remembered. Glute bridges start as bodyweight, and a weight is optional. Optional upper-body push/pull exercises can be added. Saved exercise logs stay as they were recorded.
- Weekly review: body weight, soreness, energy, protein target 140–170 g, hip/ankle notes, and Mounjaro notes from 2 January 2027.
- Charts: weekly cycling minutes (planned vs actual), body weight trend from about 104 kg, and session completion.
- Export / import a JSON backup from Settings.
- Works offline after the first visit (service worker) and can be added to the iPhone home screen.

## Develop

```
npm install
npm run dev       # local dev
npm test          # plan / watt-zone / stats unit tests
npm run build     # TypeScript check + production build into dist/
npm run preview   # serve the production build
```

Serve `dist/` as a static site. All paths are relative (`base: './'`), so the app works from the GitHub Pages subdirectory `/ninety-days-diary/`.

The `docs/` folder holds the built site served by GitHub Pages (`main` branch, `/docs`). Deploy: `npm run build`, copy `dist/` into `docs/` (keep `docs/.nojekyll`), commit and push.
