// Dev tool, not part of the game: checks the bundled data against Wikipedia.
//   npm run verify            everything
//   npm run verify -- matches | wikidata | transfers | claims
// It uses the network on purpose, which is why it lives in /scripts and never in /src
// (src/lib/no-backend.test.ts keeps the game itself free of network calls).
import fs from 'node:fs'
import { CLAIMS, MATCH_CLAIMS } from './claims.mjs'

const UA = { 'User-Agent': 'FootballGuessrVerify/1.0 (personal project; data verification)' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const only = process.argv[2]
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''))
const matches = read('src/data/matches.json')
const transfers = read('src/data/transfers.json')
const pages = read('scripts/match-pages.json')

async function api(params) {
  for (let a = 0; a < 6; a++) {
    try {
      const r = await fetch('https://en.wikipedia.org/w/api.php?format=json&formatversion=2&redirects=1&' + new URLSearchParams(params), { headers: UA, signal: AbortSignal.timeout(30_000) })
      const j = JSON.parse(await r.text())
      await sleep(1300)
      return j
    } catch {
      await sleep(5000 * (a + 1))
    }
  }
  throw new Error('Wikipedia unreachable or rate limiting')
}
const cache = new Map()
async function wikitext(title) {
  if (!cache.has('w' + title)) {
    const j = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: title })
    const p = j.query?.pages?.[0]
    cache.set('w' + title, p && !p.missing ? p.revisions[0].slots.main.content : null)
  }
  return cache.get('w' + title)
}
async function plain(title) {
  if (!cache.has('p' + title)) {
    const j = await api({ action: 'query', prop: 'extracts', explaintext: 1, titles: title })
    const p = j.query?.pages?.[0]
    cache.set('p' + title, p && !p.missing ? p.extract : null)
  }
  return cache.get('p' + title)
}

const report = { fail: [], warn: [], ok: 0, skipped: [] }
const fail = (area, msg) => report.fail.push(`[${area}] ${msg}`)
const warn = (area, msg) => report.warn.push(`[${area}] ${msg}`)

// ---------------------------------------------------------------- matches
const param = (w, k) => (w.match(new RegExp('\\|\\s*' + k + '\\s*=([\\s\\S]*?)(?=\\n\\s*\\|\\s*[\\w-]+\\s*=|\\n\\}\\})', 'i')) || [])[1] ?? ''
const goalMinutes = (txt) => {
  const out = []
  for (const m of txt.matchAll(/\{\{\s*(?:golden\s+|silver\s+)?goal\s*\|([^}]*)\}\}/gi)) {
    for (const a of m[1].split('|')) {
      const t = a.trim().match(/^(\d+)(?:\+(\d+))?$/)
      if (t) out.push(+t[1] + (t[2] ? +t[2] : 0))
    }
  }
  return out.sort((a, b) => a - b)
}
async function checkMatches() {
  for (const m of matches) {
    const title = pages[m.id]
    if (!title) { report.skipped.push(`match ${m.id}: no Wikipedia page mapped`); continue }
    const w = await wikitext(title)
    if (!w) { report.skipped.push(`match ${m.id}: page "${title}" not found`); continue }
    let bad = 0
    const sc = (param(w, 'score').match(/(\d+)\s*[–-]\s*(\d+)/) || [])
    if (sc[1] !== undefined) {
      const want = [m.score.home, m.score.away].sort().join('-')
      const got = [+sc[1], +sc[2]].sort().join('-')
      if (want !== got) { fail('match', `${m.id}: score ${m.score.home}-${m.score.away} but Wikipedia says ${sc[1]}-${sc[2]}`); bad++ }
    } else warn('match', `${m.id}: could not read the score from the infobox`)
    const att = (param(w, 'attendance').match(/\d{1,3}(?:,\d{3})+|\d{4,}/) || [])[0]
    if (att && m.attendance !== null && +att.replace(/,/g, '') !== m.attendance) { fail('match', `${m.id}: attendance ${m.attendance} but Wikipedia says ${att}`); bad++ }
    if (att && m.attendance === null) warn('match', `${m.id}: attendance is empty but Wikipedia lists ${att}`)
    const wiki = [...goalMinutes(param(w, 'goals1')), ...goalMinutes(param(w, 'goals2'))].sort((a, b) => a - b)
    const mine = m.scorers.map((s) => s.minute).sort((a, b) => a - b)
    if (wiki.length === 0) warn('match', `${m.id}: could not read goal minutes from the infobox`)
    else if (wiki.join(',') !== mine.join(',')) { fail('match', `${m.id}: goal minutes ${mine.join(',')} but Wikipedia says ${wiki.join(',')}`); bad++ }
    const first = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/)[0]
    const t1 = param(w, 'team1').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    if (t1 && ![m.home, m.away].some((t) => t1.includes(first(t)))) warn('match', `${m.id}: team1 "${t1.slice(0, 40)}" does not look like ${m.home} or ${m.away}`)
    if (!bad) report.ok++
  }
}

// ---------------------------------------------------------------- wikidata
// Tabular cross-check: each match against its Wikidata item (CC0), found by date and teams.
// Score, attendance, every goal (side and minute; Wikidata counts minutes within each half) and
// the scorer's name must agree; MATCH_CLAIMS are tested on the same goal list.
const SPARQL = 'https://query.wikidata.org/sparql'
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ')
const DROP = new Set(['fc', 'cf', 'f', 'c', 'afc', 'sc', 'ssc', 'kv', 'fk', 'sk', 'club', 'football', 'de', 'national', 'association', 'team', 'men', 's'])
const words = (s) => norm(s).split(/\s+/).filter((w) => w && !DROP.has(w))
const sameTeam = (a, b) => { const x = words(a), y = words(b); return x.length > 0 && y.length > 0 && (x.every((w) => y.includes(w)) || y.every((w) => x.includes(w))) }
// Match interval items: first half, second half, then the two halves of extra time.
const HALF_START = { Q62521848: 0, Q62521875: 45, Q62521887: 90, Q62521894: 105 }
async function sparql(query) {
  for (let a = 0; a < 4; a++) {
    try {
      const r = await fetch(SPARQL, { method: 'POST', headers: { ...UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query }), signal: AbortSignal.timeout(60_000) })
      if (r.ok) return (await r.json()).results.bindings
    } catch { /* retry */ }
    await sleep(5000 * (a + 1))
  }
  throw new Error('Wikidata query service unreachable')
}
async function checkWikidata() {
  const dates = [...new Set(matches.map((m) => m.date))]
  const rows = await sparql(`SELECT ?m ?date ?att ?team ?teamLabel ?goals ?g ?scorerLabel ?min ?half ?gteam WHERE {
    VALUES ?date { ${dates.map((d) => `"${d}T00:00:00Z"^^xsd:dateTime`).join(' ')} }
    ?m wdt:P585 ?date ; p:P1923 ?ps . ?ps ps:P1923 ?team ; pq:P1351 ?goals .
    OPTIONAL { ?m wdt:P1110 ?att }
    OPTIONAL { ?m p:P1363 ?g . ?g ps:P1363 ?scorer . OPTIONAL { ?g pq:P1390 ?min } OPTIONAL { ?g pq:P6887 ?half } OPTIONAL { ?g pq:P518 ?gteam } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul,es,fr,de,it,pt". } }`)
  const items = new Map()
  for (const r of rows) {
    const it = items.get(r.m.value) ?? { id: r.m.value.split('/').pop(), date: r.date.value.slice(0, 10), att: r.att ? +r.att.value : null, teams: new Map(), goals: new Map() }
    items.set(r.m.value, it)
    it.teams.set(r.team.value, { name: r.teamLabel.value, goals: +r.goals.value })
    if (r.g) it.goals.set(r.g.value, { scorer: r.scorerLabel.value, min: r.min ? +r.min.value : null, half: r.half?.value.split('/').pop(), team: r.gteam?.value })
  }
  const byMatch = new Map(MATCH_CLAIMS.map((c) => [c.match, []]))
  for (const c of MATCH_CLAIMS) byMatch.get(c.match).push(c)
  for (const m of matches) {
    const it = [...items.values()].find((i) => i.date === m.date && i.teams.size === 2 && [m.home, m.away].every((t) => [...i.teams.values()].some((x) => sameTeam(x.name, t))))
    if (!it) {
      report.skipped.push(`wikidata ${m.id}: no Wikidata match item for ${m.date}`)
      if (byMatch.has(m.id)) warn('wikidata', `${m.id}: its match claims could not be checked (no Wikidata item)`)
      continue
    }
    const sideOf = new Map([...it.teams].map(([q, t]) => [q, sameTeam(t.name, m.home) ? 'home' : 'away']))
    const goalsFor = (s) => [...it.teams].find(([q]) => sideOf.get(q) === s)?.[1].goals
    let bad = 0
    const where = `${m.id} (${it.id})`
    if (goalsFor('home') !== m.score.home || goalsFor('away') !== m.score.away) { fail('wikidata', `${where}: score ${m.score.home}-${m.score.away} but Wikidata says ${goalsFor('home')}-${goalsFor('away')}`); bad++ }
    // Attendance figures differ between sources (official vs reported), so a difference is a warning.
    if (it.att !== null && m.attendance !== null && it.att !== m.attendance) warn('wikidata', `${where}: attendance ${m.attendance} but Wikidata says ${it.att}`)
    if (it.att !== null && m.attendance === null) warn('wikidata', `${where}: attendance is empty but Wikidata lists ${it.att}`)
    // Wikidata stores the minute within its half and caps stoppage time at the half's end (90+3 is "45, second half").
    const goals = [...it.goals.values()].map((g) => {
      const start = HALF_START[g.half]
      return { scorer: g.scorer, side: sideOf.get(g.team), minute: g.min !== null && start !== undefined ? start + g.min : null, capped: g.min !== null && start !== undefined && g.min === (start >= 90 ? 15 : 45) }
    })
    if (goals.length === 0) report.skipped.push(`wikidata ${m.id}: item has no goal list`)
    else if (goals.length !== m.scorers.length) { fail('wikidata', `${where}: ${m.scorers.length} goals listed but Wikidata lists ${goals.length}`); bad++ }
    else {
      // Pair each of our goals with one of Wikidata's: same side (when Wikidata says), the same scorer
      // when Wikidata names one, then the closest minute.
      const left = [...goals]
      const sideOfScorer = (s) => (s.team === m.home ? 'home' : 'away')
      const named = (s, g) => !/^Q\d+$/.test(g.scorer) && words(s.player).some((w) => words(g.scorer).includes(w))
      const cost = (s, g) => (named(s, g) ? 0 : 1000) + Math.abs((g.minute ?? s.minute + 500) - s.minute)
      // Goals whose scorer Wikidata names are paired first, so an unnamed goal cannot take a named one's partner.
      const order = [...m.scorers].sort((a, b) => Number(!goals.some((g) => named(a, g))) - Number(!goals.some((g) => named(b, g))) || a.minute - b.minute)
      for (const s of order) {
        const fits = left.filter((g) => !g.side || g.side === sideOfScorer(s))
        const g = fits.sort((a, b) => cost(s, a) - cost(s, b))[0]
        if (!g) { fail('wikidata', `${where}: no ${sideOfScorer(s)} goal on Wikidata to match ${s.player} ${s.minute}'`); bad++; continue }
        left.splice(left.indexOf(g), 1)
        const label = `${s.player} ${s.minute}'`
        if (g.minute === null) warn('wikidata', `${where}: ${label}: Wikidata gives no minute`)
        else if (g.minute !== s.minute && !(g.capped && s.minute > g.minute)) {
          if (Math.abs(g.minute - s.minute) === 1) warn('wikidata', `${where}: ${label} but Wikidata says ${g.minute}' (one minute apart)`)
          else { fail('wikidata', `${where}: ${label} but the nearest Wikidata goal is ${g.minute}'`); bad++ }
        }
        if (/^Q\d+$/.test(g.scorer)) warn('wikidata', `${where}: ${label}: the scorer has no English label on Wikidata`)
        else if (!words(s.player).some((w) => words(g.scorer).includes(w))) { fail('wikidata', `${where}: ${label} but Wikidata's scorer is ${g.scorer}`); bad++ }
      }
    }
    for (const c of byMatch.get(m.id) ?? []) {
      if (goals.length && c.test(goals)) report.ok++
      else { fail('wikidata', `${where}: claim "${c.claim}" does not hold on Wikidata's goal list`); bad++ }
    }
    if (!bad) report.ok++
  }
}

// -------------------------------------------------------------- transfers
const TITLE = {
  Ronaldo: 'Ronaldo (Brazilian footballer)',
  'Sávio': 'Sávio (footballer, born 2004)',
  'João Pedro': 'João Pedro (footballer, born 2001)',
  'Luis Díaz': 'Luis Díaz (footballer, born 1997)',
  'Mateus Fernandes': 'Mateus Fernandes (footballer)',
  'Luis Suárez': 'Luis Suárez (footballer, born 1987)',
  'Matheus Cunha': 'Matheus Cunha',
  'Bryan Mbeumo': 'Bryan Mbeumo',
  'Ousmane Dembélé': 'Ousmane Dembélé',
}
const FREE = /free (transfer|agent)|on a free|without a (transfer )?fee|no (transfer )?fee|contract (expired|ended|ran out)|released|expiry of (his|the) contract/i
// Fees that the player's own article does not state, confirmed on another Wikipedia page instead.
// wiki: true = search the raw wikitext (transfer lists are tables).
const ALT = {
  'coutinho-barca-2018': { page: '2017–18 La Liga', re: /€160 million on Brazilian Philippe Coutinho/ },
  'james-madrid-2014': { page: '2014–15 Real Madrid CF season', re: /James Rodríguez[^.]{0,200}€75 million/ },
  'gyokeres-arsenal-2025': { page: 'List of English football transfers summer 2025', wiki: true, re: /Gy[öo]keres[\s\S]{0,500}?£63m/ },
  'sesko-united-2025': { page: 'List of English football transfers summer 2025', wiki: true, re: /[ŠS]e[šs]ko[\s\S]{0,500}?£66\.3m/ },
  'zubimendi-arsenal-2025': { page: 'List of English football transfers summer 2025', wiki: true, re: /Zubimendi[\s\S]{0,500}?£60m/ },
  'tonali-spurs-2026': { page: 'List of English football transfers summer 2026', wiki: true, re: /Tonali[\s\S]{0,400}?£92\.5m/ },
  'bouaddi-city-2026': { page: 'List of English football transfers summer 2026', wiki: true, re: /Bouaddi[\s\S]{0,400}?£81\.4m/ },
}
async function checkTransfers() {
  for (const t of transfers) {
    if (ALT[t.id]) {
      const a = ALT[t.id]
      const body = a.wiki ? await wikitext(a.page) : await plain(a.page)
      if (body && a.re.test(body)) report.ok++
      else warn('transfer', t.id + ': fee not confirmed on "' + a.page + '"')
      continue
    }
    const text = await plain(TITLE[t.player] ?? t.player)
    if (!text) { report.skipped.push(`transfer ${t.id}: no article for ${t.player}`); continue }
    if (/may refer to/i.test(text.slice(0, 400))) { report.skipped.push(`transfer ${t.id}: "${t.player}" is a disambiguation page`); continue }
    if (t.fee === null) {
      FREE.test(text) ? report.ok++ : warn('transfer', `${t.id}: free transfer not mentioned in ${t.player}'s article`)
      continue
    }
    // Look for the headline number in the article, in the currency the fee was reported in.
    const m = t.feeNote.match(/([£€$])\s?(\d+(?:\.\d+)?)\s?m/)
    const nums = new Set([m ? m[2] : null, String(t.fee), t.fee % 1 === 0 ? null : t.fee.toFixed(1)].filter(Boolean))
    const hit = [...nums].some((n) => new RegExp(`[£€$]\\s?${n.replace('.', '\\.')}\\s?(million|m\\b)`, 'i').test(text))
    // The club names must also appear, otherwise the number could belong to another move.
    const club = (c) => text.includes(c.split(' ')[0])
    if (hit && club(t.to)) report.ok++
    else warn('transfer', `${t.id}: fee ${t.fee}m (${t.feeNote || 'no note'}) not found in ${t.player}'s article${hit ? ' with the club' : ''}`)
  }
}

// ----------------------------------------------------------------- claims
async function checkClaims() {
  for (const c of CLAIMS) {
    const text = await plain(c.page)
    if (!text) { report.skipped.push(`claim "${c.claim}": page "${c.page}" not found`); continue }
    const missing = c.all.filter((re) => !re.test(text))
    missing.length ? warn('claim', `${c.where}: "${c.claim}" (${c.page}) pattern not found: ${missing.map(String).join(' , ')}`) : report.ok++
  }
}

if (!only || only === 'matches') await checkMatches()
if (!only || only === 'wikidata') await checkWikidata()
if (!only || only === 'transfers') await checkTransfers()
if (!only || only === 'claims') await checkClaims()

const lines = [
  `# Verification report (${new Date().toISOString().slice(0, 10)})`,
  '',
  `Passed: ${report.ok} · Mismatches: ${report.fail.length} · Needs a look: ${report.warn.length} · Skipped: ${report.skipped.length}`,
  '',
  '## Mismatches (data disagrees with Wikipedia or Wikidata)',
  ...(report.fail.length ? report.fail.map((x) => '- ' + x) : ['- none']),
  '',
  '## Needs a look (not confirmed, not necessarily wrong)',
  ...(report.warn.length ? report.warn.map((x) => '- ' + x) : ['- none']),
  '',
  '## Skipped (nothing to compare against)',
  ...(report.skipped.length ? report.skipped.map((x) => '- ' + x) : ['- none']),
  '',
]
fs.writeFileSync('scripts/verify-report.md', lines.join('\n'))
console.log(lines.slice(0, 3).join('\n'))
console.log(`Full report: scripts/verify-report.md`)
process.exit(report.fail.length ? 1 : 0)
