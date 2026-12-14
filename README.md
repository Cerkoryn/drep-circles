# DRep budget circles

A static site that collects Cardano DReps' 2027 treasury **budget circles**: each proposed Net Change Limit, drawn as a donut and split across budget domains.

Charles Hoskinson asked DReps to post their circles, then asked who would put them in one place. This is that collection, kept by Ryan Wiley ([@Cerkoryn](https://x.com/Cerkoryn)).

**Live site:** [https://cerkoryn.github.io/drep-circles/](https://cerkoryn.github.io/drep-circles/)

The reference point is Intersect's on-chain info action for 520M ADA:

`gov_action1udcsf62atz6elc3fl0a3gvtdzh62z7ztfkt0387aawg3lq02kyvsq694cc5`

Figures on the site are copied from the posts. Means and medians are computed in the browser from the circles that include numbers, and the page labels them as computed.

## Add a circle

A new circle is a pull request. You do not need to change the page code.

1. Add a record to [`data/circles.json`](data/circles.json).
2. When the post includes an image, save it under `public/images/` and point the record's `image` field at `images/…` (no `public/` prefix).
3. Keep the author's category labels, map them to the seven Intersect domain keys, and record merged slices. An explicit zero stays `0`. A missing figure stays `null`.
4. Include the X post URL and the posted date.

The field guide, domain keys, and a record template are in [CONTRIBUTING.md](CONTRIBUTING.md). Pull requests use the template in `.github/PULL_REQUEST_TEMPLATE.md`.

## Local preview

```bash
npm install
npm run dev
```

Open the URL Vite prints. The dev server uses the site root.

```bash
npm run build
npm run preview
```

The production build is what GitHub Pages serves. Asset paths are prefixed with `/drep-circles/`, so the preview URL ends in `/drep-circles/`.

`npm run validate` checks that each circle's ADA adds up to its stated total, that a complete circle covers all seven domains, and that image files exist.

## Deploy

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) builds the site and deploys it to GitHub Pages on every push to `main`. It uses `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`.

In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions** before the first deploy. Pull requests run the build only.
