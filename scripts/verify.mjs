// Dev tool, not part of the game: checks the bundled data against Wikipedia.
//   npm run verify            everything
//   npm run verify -- matches | transfers | claims
// It uses the network on purpose, which is why it lives in /scripts and never in /src
// (src/lib/no-backend.test.ts keeps the game itself free of network calls).
import fs from 'node:fs'
import { CLAIMS } from './claims.mjs'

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
  for (const m of txt.matchAll(/\{\{\s*goal\s*\|([^}]*)\}\}/gi)) {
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
if (!only || only === 'transfers') await checkTransfers()
if (!only || only === 'claims') await checkClaims()

const lines = [
  `# Verification report (${new Date().toISOString().slice(0, 10)})`,
  '',
  `Passed: ${report.ok} · Mismatches: ${report.fail.length} · Needs a look: ${report.warn.length} · Skipped: ${report.skipped.length}`,
  '',
  '## Mismatches (data disagrees with Wikipedia)',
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
