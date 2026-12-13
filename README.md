# Fitness App

A free, installable web app for nutrition guidance: daily calorie and macro targets, micronutrient reference amounts, and a 3–6 meal daily plan built from a curated meal library. Training and Physio sections are planned.

**General guidance, not medical advice.** Speak to a healthcare professional before making big changes to your diet or exercise.

- Works on phone and desktop, and offline once loaded. Add it to your home screen to install it.
- No accounts. Everything you enter stays in your own browser; nothing is sent to a server.

## Development

Requires Node 20.19 or later.

```bash
npm install
npm run dev      # local dev server
npm test         # unit and component tests
npm run build    # production build in dist/
```

Pushing to `master` builds, tests and deploys the site to GitHub Pages.
