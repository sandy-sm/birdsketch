#!/usr/bin/env node
// Pre-pull ONE Wikimedia Commons photo per species and store its link + credit in birds.json.
//
//   node scripts/fetch-images.mjs                 fill species that have no image yet
//   node scripts/fetch-images.mjs --dry           show what it would do, write nothing
//   node scripts/fetch-images.mjs --force         re-pick images even for species that already have one
//   node scripts/fetch-images.mjs --only="Asian koel"   just one species
//
// Needs Node 18+ (built-in fetch) and normal internet access. No packages to install.
//
// To hand-pick a photo, add the Commons file name to scripts/image-overrides.json, e.g.
//   { "Asian koel": "File:Asian Koel (Eudynamys scolopaceus) male W IMG 7451.jpg" }
// and run again with --force --only="Asian koel".
//
// Only photos under CC0, public domain, CC BY or CC BY-SA are accepted (never NC / ND / non-free).
// We store a link to the file on Wikimedia's servers, not the file itself.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIRDS_PATH = path.join(ROOT, 'birds.json');
const OVERRIDES_PATH = path.join(ROOT, 'scripts', 'image-overrides.json');

const UA = 'BirdsketchImageScript/0.1 (https://github.com/sandy-sm/birdsketch; hobby project, run by hand)';
const WIKI = 'https://en.wikipedia.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const THUMB_WIDTH = 640;
const DELAY_MS = 300;

const argv = process.argv.slice(2);
const FORCE = argv.includes('--force');
const DRY = argv.includes('--dry');
const ONLY = (argv.find(a => a.startsWith('--only=')) || '').slice(7).replace(/^"|"$/g, '');

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- helpers (exported-style pure functions so they can be tested) ----------
export function stripHtml(s) {
  return String(s ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// Accept only free licences that allow reuse with credit: CC0, public domain, CC BY, CC BY-SA.
export function licenceAllowed(short) {
  const s = String(short ?? '').trim();
  if (!s) return false;
  if (/\b(NC|ND)\b|non-?free|fair use|GFDL|copyrighted|all rights/i.test(s)) return false;
  return /^(CC0|Public domain|PD\b|CC[ -]BY(-SA)?\b)/i.test(s);
}

const BAD_TITLE = /\b(map|range|distribution|egg|eggs|skeleton|skull|illustration|drawing|painting|plate|stamp|coin|logo|flag|diagram|specimen|museum|nest|feather|footprint|print)\b|\.(svg|gif|tif|tiff|pdf|ogg|webm)$/i;

export function parseInfo(title, page) {
  const ii = page?.imageinfo?.[0];
  if (!ii) return { ok: false, why: 'no imageinfo' };
  if (!/^image\/(jpeg|png|webp)$/.test(ii.mime || '')) return { ok: false, why: `mime ${ii.mime}` };
  const m = ii.extmetadata || {};
  const license = stripHtml(m.LicenseShortName?.value);
  if (!licenceAllowed(license)) return { ok: false, why: `licence "${license || 'unknown'}"` };
  const isPD = /^(CC0|Public domain|PD\b)/i.test(license);
  let author = stripHtml(m.Artist?.value);
  if (!author && !isPD) return { ok: false, why: 'no author for a licence that requires credit' };
  if (!author) author = 'Unknown author';
  if (author.length > 120) author = author.slice(0, 117) + '…';
  const licenseUrl = m.LicenseUrl?.value || '';
  const rec = {
    file: title,
    url: ii.thumburl || ii.url,
    width: ii.thumbwidth || ii.width,
    height: ii.thumbheight || ii.height,
    page: ii.descriptionurl,
    author,
    license,
    licenseUrl,
  };
  rec.credit = `Photo: ${author} / Wikimedia Commons, ${license}`;
  return { ok: true, rec };
}

// ---------- network ----------
async function api(base, params, attempt = 0) {
  const url = base + '?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  await sleep(DELAY_MS);
  let res;
  try { res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' } }); }
  catch (e) { if (attempt < 3) { await sleep(1500 * (attempt + 1)); return api(base, params, attempt + 1); } throw e; }
  if ((res.status === 429 || res.status >= 500) && attempt < 4) {
    const wait = (Number(res.headers.get('retry-after')) || 2 * (attempt + 1)) * 1000;
    await sleep(wait);
    return api(base, params, attempt + 1);
  }
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${base}`);
  return res.json();
}

// The lead photo of the species' English Wikipedia article (usually a good, representative photo).
async function wikipediaLeadFile(sci) {
  const j = await api(WIKI, { action: 'query', titles: sci, redirects: '1', prop: 'pageimages', piprop: 'name' });
  const name = j?.query?.pages?.[0]?.pageimage;
  return name ? `File:${name.replace(/_/g, ' ')}` : null;
}

async function commonsSearch(q) {
  const j = await api(COMMONS, { action: 'query', list: 'search', srnamespace: '6', srlimit: '10', srsearch: q });
  return (j?.query?.search || []).map(r => r.title);
}

async function commonsInfo(title) {
  const j = await api(COMMONS, {
    action: 'query', titles: title, prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime|size', iiurlwidth: String(THUMB_WIDTH),
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|UsageTerms',
  });
  return j?.query?.pages?.[0];
}

async function tryTitle(title, log) {
  if (BAD_TITLE.test(title)) { log(`    skip ${title} (looks like a map/drawing/etc.)`); return null; }
  const r = parseInfo(title, await commonsInfo(title));
  if (!r.ok) { log(`    skip ${title} (${r.why})`); return null; }
  return r.rec;
}

async function pickImage(bird, overrides, log) {
  if (overrides[bird.name]) {
    const t = overrides[bird.name].startsWith('File:') ? overrides[bird.name] : `File:${overrides[bird.name]}`;
    const rec = await tryTitle(t, log);
    if (rec) return rec;
    log('    override was not usable, falling back to automatic search');
  }
  const lead = await wikipediaLeadFile(bird.sci);
  if (lead) { const rec = await tryTitle(lead, log); if (rec) return rec; }
  const seen = new Set(lead ? [lead] : []);
  for (const q of [`${bird.sci}`, `${bird.name} ${bird.sci}`]) {
    for (const t of await commonsSearch(q)) {
      if (seen.has(t)) continue; seen.add(t);
      const rec = await tryTitle(t, log);
      if (rec) return rec;
    }
  }
  return null;
}

async function main() {
  const birds = JSON.parse(await readFile(BIRDS_PATH, 'utf8'));
  let overrides = {};
  try { overrides = JSON.parse(await readFile(OVERRIDES_PATH, 'utf8')); } catch { /* optional */ }

  const todo = birds.filter(b => (!ONLY || b.name === ONLY) && (FORCE || !b.image));
  if (ONLY && !todo.length) { console.error(`No species named "${ONLY}" needs an image (use --force to redo).`); process.exit(1); }
  console.log(`${todo.length} species to do${DRY ? ' (dry run, nothing will be written)' : ''}.\n`);

  const missing = [];
  let done = 0;
  for (const b of todo) {
    console.log(`${b.name} (${b.sci})`);
    let rec = null;
    try { rec = await pickImage(b, overrides, m => console.log(m)); }
    catch (e) { console.log(`    error: ${e.message}`); }
    if (rec) { console.log(`  -> ${rec.file}\n     ${rec.credit}`); if (!DRY) b.image = rec; done++; }
    else { console.log('  -> no usable photo found'); missing.push(b.name); }
    // save as we go so an interrupted run keeps its progress
    if (!DRY && done && done % 10 === 0) await writeFile(BIRDS_PATH, JSON.stringify(birds, null, 1) + '\n');
  }
  if (!DRY) await writeFile(BIRDS_PATH, JSON.stringify(birds, null, 1) + '\n');

  console.log(`\nFound photos for ${done} of ${todo.length}.`);
  if (missing.length) console.log(`No usable photo for: ${missing.join(', ')}\nAdd Commons file names to scripts/image-overrides.json for these.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e); process.exit(1); });
}
