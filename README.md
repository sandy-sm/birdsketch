# Birdsketch

Describe a bird in your own words; Birdsketch draws it live and guesses the species.
Free community project. Results may not be 100% accurate.

## Structure
- `index.html`, `style.css`, `app.js`: static front end (regex parsing, BM25 retrieval, SVG drawing), runs fully in the browser.
- `birds.json`: species data (name, scientific name, size 1-4, per-part colours, features, note, field marks).
- `worker/`: optional Cloudflare Worker for the "Double-check" button (small model via Workers AI, rate-limited).

## Run locally
    python3 -m http.server 8000      # then open http://localhost:8000
(`birds.json` is loaded with fetch, so opening index.html as a file won't work.)

## Deploy (free)
1. Push this repo to GitHub.
2. Cloudflare Pages: connect the repo, no build command, output directory `/`.
3. Optional smart check: `cd worker && npx wrangler deploy`, then put the Worker URL in `WORKER_URL` at the top of `app.js`
   and set `ALLOWED_ORIGIN` in `worker/wrangler.toml` to your Pages URL.
Check current free-tier limits before launch.

## Data notes
`birds.json` holds 100 species (85 recorded in India; `region` is `IN` or `other`). Colours, sizes and field marks were written from general
ornithological knowledge in original wording, not copied from Wikipedia, Salim Ali or Cornell text. They have not yet been checked against a field guide
or the Indian BIRDS checklist, so treat them as a first draft and correct anything that looks wrong.

## Adding birds
Add an object to `birds.json`. `colors` is `part:color/color` pairs (parts: beak head throat breast belly back wings tail legs crest);
`features` is optional, e.g. `beak:long tail:long legs:long crest:1`. Colour names must exist in the `C` table in `app.js`.
