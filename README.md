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

## Photo link
The top match has a "See photos on Google" link that opens a Google image search for the species (common name, scientific name, "bird") in a new tab.
The app shows no third-party photos itself and sends nothing about what the user typed.

## Species photos (Wikimedia Commons), optional and currently unused

The top match shows a reference photo with its credit line. Photos are not searched live: a script picks one per species ahead of time and
stores the link, author and licence inside each bird's `image` field in `birds.json`. The app only links to the file on Wikimedia's servers.

    node scripts/fetch-images.mjs          # Node 18+, no installs; fills species that have no image yet
    node scripts/fetch-images.mjs --dry    # preview only
    node scripts/fetch-images.mjs --force --only="Asian koel"   # redo one

It only accepts CC0, public domain, CC BY and CC BY-SA photos (never NC/ND). Review what it picked, and to hand-pick a photo put its Commons file name
in `scripts/image-overrides.json` (`{ "Asian koel": "File:...jpg" }`). The credit shown under the photo (author, licence link, Commons page link) must stay
visible; do not remove it. Photos load from upload.wikimedia.org, so the visitor's browser contacts Wikimedia when a photo is shown.

## Adding birds
Add an object to `birds.json`. `colors` is `part:color/color` pairs (parts: beak head throat breast belly back wings tail legs crest);
`features` is optional, e.g. `beak:long tail:long legs:long crest:1`. Colour names must exist in the `C` table in `app.js`.
