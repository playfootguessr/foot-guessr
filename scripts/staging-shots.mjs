// Screenshots of the staging build (devDependency Playwright only; never shipped, never committed).
// Usage: npm run staging:shots   (serves dist/ itself if nothing listens on STAGING_URL)
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const URL = process.env.STAGING_URL ?? 'http://localhost:4173/'
const OUT = 'staging-shots'
mkdirSync(OUT, { recursive: true })

const up = () => fetch(URL).then((r) => r.ok, () => false)
let server
if (!(await up())) {
  server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', shell: true })
  for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250))
}

const matches = JSON.parse(readFileSync('src/data/matches.json', 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const made = []

async function run(name, viewport, mobile) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, locale: 'en-GB' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const shot = async (label) => {
    const file = `${OUT}/${name}-${label}.png`
    await page.screenshot({ path: file })
    made.push(file)
  }
  const open = async () => {
    await page.goto(URL)
    await page.waitForSelector('text=Practice')
  }

  // Home and the first Daily round.
  await open()
  await shot('01-home')
  await page.getByText(/^Daily #\d+$/).first().click()
  await page.waitForSelector('[role=timer], button.choice, input[type=range]')
  await sleep(600)
  await shot('02-daily-round')

  // (skipped with a warning if the home screen no longer has these controls: one broken section must not stop the run)
  try {
  // Face round (Transfers, hard): play rounds until "Who is this?" shows up.
  await open()
  await page.getByRole('radio', { name: 'Hard' }).click()
  await page.getByText('Fees, clubs and big-money moves').click()
  await page.getByText('Start Transfers').click()
  let found = false
  for (let n = 0; n < 40 && !found; n++) {
    await page.waitForSelector('[role=timer]', { timeout: 5000 }).catch(() => {})
    if (await page.getByText('Who is this?').count()) { found = true; break }
    if (await page.getByText('final', { exact: false }).count() && !(await page.locator('[role=timer]').count())) {
      await page.getByRole('button', { name: 'Play again' }).click()
      continue
    }
    const choice = page.locator('button.choice').first()
    if (await choice.count()) await choice.click()
    else if (await page.locator('input[type=range]').count()) await page.getByRole('button', { name: /lock|guess|check|submit/i }).first().click().catch(() => {})
    await page.getByRole('button', { name: 'Next' }).click({ timeout: 4000 }).catch(() => {})
  }
  if (found) {
    await shot('03-face-step1')
    await sleep(6300) // two 3 s steps later
    await shot('04-face-step3')
    await sleep(8000) // about 14.5 s into an 18 s clock: the last seconds
    await shot('05-timer-last-seconds')
    await page.locator('button.choice').first().click()
    await sleep(1500)
    await page.mouse.wheel(0, 600)
    await shot('06-face-reveal')
    console.log(name, 'reveal sheet:', JSON.stringify(await page.evaluate(() => { const e = document.querySelector('section[aria-live]'); if (!e) return null; const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { top: r.top, bottom: r.bottom, h: r.height, vh: innerHeight, pos: c.position, op: c.opacity } })))
  } else console.warn(`${name}: no face round reached`)
  } catch (e) {
    console.warn(`${name}: face round skipped:`, String(e.message).split(String.fromCharCode(10))[0])
  }

  // End screen: seed a finished day (same storage the game writes), then open it.
  const rounds = ['map-year', 'which-final', 'who-scored', 'guess-score', 'order-these'].map((type, i) => ({
    type, matchId: matches[i].id, score: [900, 1000, 0, 600, 750][i], bonus: [60, 80, 0, 20, 10][i],
  }))
  await page.evaluate((rounds) => {
    const d = new Date()
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const total = rounds.reduce((s, r) => s + r.score + r.bonus, 0)
    localStorage.setItem('football-guessr:v1', JSON.stringify({ days: { [key]: { total, squares: '', rounds } } }))
  }, rounds)
  await open()
  await page.getByText('Tap to see your result').click()
  await sleep(2000)
  await shot('07-end-screen')

  // Career: the player card, then a playable drill from the training ground.
  await page.getByRole('button', { name: 'Football Guessr home' }).click()
  await page.getByText('Career', { exact: true }).first().click()
  await page.getByText('Randomise all').click()
  await sleep(1200)
  await shot('09-career-tactics')
  await page.getByText('Kick off the season').click()
  await sleep(2500)
  await shot('09-career-card')
  await open()
  await page.getByText('Career', { exact: true }).first().click()
  await page.getByText('Training ground', { exact: false }).first().click()
  await page.getByText('Penalties', { exact: true }).click()
  await sleep(4000)
  await shot('10-pitch-penalty')
  await page.getByRole('button', { name: 'Leave' }).click()
  await page.getByText('Dodge the shots', { exact: true }).click()
  await sleep(7000)
  await shot('11-pitch-dribble')
  await page.getByRole('button', { name: 'Leave' }).click()
  await open()

  // Arabic / RTL.
  await page.getByRole('button', { name: 'Football Guessr home' }).click()
  await page.getByRole('button', { name: 'العربية' }).click()
  await sleep(500)
  await shot('08-home-arabic-rtl')

  if (errors.length) console.warn(`${name}: page errors:`, errors)
  await ctx.close()
}

const browser = await chromium.launch()
try {
  await run('mobile', { width: 390, height: 844 }, true)
  await run('desktop', { width: 1280, height: 800 }, false)
} finally {
  await browser.close()
  server?.pid && spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' }).on('error', () => server.kill())
}
console.log(`${made.length} screenshots in ${OUT}/`)
