// Writes public/privacy.html (privacy note + photo credits) from the image data. Runs before every build.
import fs from 'node:fs'

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''))
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const photos = [...read('src/data/images.json'), ...read('src/data/player-images.json')]
const unique = [...new Map(photos.map((p) => [p.file, p])).values()]

/** Every name passed to track() in src; a test (src/lib/privacy.test.ts) checks this list is complete. */
export const EVENTS = ['daily-finished', 'returning-finished', 'share-clicked', 'challenge-clicked', 'challenge-opened', 'room-finished', 'transfers-finished', 'transfers-shared', 'season-finished', 'season-shared', 'career-finished', 'career-shared', 'drill-daily-finished', 'drill-daily-shared']

const items = unique
  .map((p) => `<li><a href="${esc(p.sourceUrl)}" rel="noreferrer">${esc(p.player ?? p.caption ?? p.file.split('/').pop())}</a> · ${esc(p.author)} · ${esc(p.license)}</li>`)
  .join('\n')

fs.writeFileSync(
  'public/privacy.html',
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy and credits · Football Guessr</title>
<style>
body{background:#060b1e;color:#e8eaf2;font:16px/1.6 system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:24px 16px}
a{color:#ec6a63}li{margin-bottom:6px;font-size:14px;overflow-wrap:anywhere}
</style>
</head>
<body>
<p><a href="./">&larr; Back to the game</a></p>
<h1>Privacy</h1>
<p>Football Guessr has no accounts and no ads, and sets no cookies. We do not store anything that identifies you.</p>
<p>We count visits with <a href="https://www.goatcounter.com/help/privacy" rel="noreferrer">GoatCounter</a>, which uses no cookies. It records the page visited, the referring site, browser and system type, screen size and approximate country. We also count how often these happen: a game finished (daily, Transfers, friends room, season story or career; and whether a daily was on a later day than the first, a yes or no with no identifier), a share or challenge button pressed, and a challenge link opened (never a room code, seed, choice or score). Your answers and scores are not sent. </p>
<p>The exact event names we count: ${EVENTS.join(', ')}.</p>
<p>Your daily results, streak, finished lessons, language choice and sound setting are saved only in your own browser (local storage). Clearing your browser data removes them. A challenge link carries only a puzzle number and a score.</p>
<p>Other services receive your IP address when your browser loads files from them: GitHub Pages (hosts the game), GoatCounter (visit counts) and OpenStreetMap (map tiles in the map round). Their own privacy policies apply.</p>
<h1>Typefaces</h1>
<p>Poppins, Cairo, Barlow Condensed and Noto Kufi Arabic, under the SIL Open Font License, served from this site (no font service is contacted).</p>
<h1>Photo credits</h1>
<p>Photos come from Wikimedia Commons under the licence shown. They have been resized, and some are cropped in the game.</p>
<ul>
${items}
</ul>
<h1>3D character</h1>
<p>The player figure in the season story and the pitch drills is the mannequin from the Universal Animation Library by <a href="https://quaternius.com" rel="noreferrer">Quaternius</a>, released under CC0 (public domain). It is dressed in kit colours and posed by the game's own animations.</p>
<p>The country flags in Career mode are from <a href="https://github.com/lipis/flag-icons" rel="noreferrer">flag-icons</a>, released under the MIT licence.</p>
</body>
</html>
`,
)
console.log(`privacy.html written with ${unique.length} photo credits`)
