// Converts every JPG/PNG in public/images to WebP and rewrites the paths that point at them.
// Usage: node scripts/optimize-images.mjs        (safe to re-run: it only touches files that are not WebP yet)
//
// Needs no extra package: it uses the headless Chromium that Playwright (a devDependency) already installs to
// decode and encode the pictures. The originals are deleted once their .webp exists (git keeps the history),
// so dist/ ships only WebP. Paths are rewritten in src/data/*.json and in src/**/*.tsx (e.g. the home cover).
// Credits (author, licence, sourceUrl) are never touched.
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ROOT = 'public/images'
const MAX_EDGE = 1600
const QUALITY = 0.82

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

const sources = walk(ROOT).filter((f) => /\.(jpe?g|png)$/i.test(f))
if (sources.length === 0) {
  console.log('Nothing to convert: every image in public/images is already WebP.')
  process.exit(0)
}

const browser = await chromium.launch()
const page = await browser.newPage()
const renamed = new Map() // "/images/x.jpg" -> "/images/x.webp"
let before = 0
let after = 0
for (const file of sources) {
  const bytes = readFileSync(file)
  const mime = /png$/i.test(file) ? 'image/png' : 'image/jpeg'
  const b64 = await page.evaluate(
    async ({ data, mime, max, q }) => {
      const img = new Image()
      img.src = `data:${mime};base64,${data}`
      await img.decode()
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.round(img.naturalWidth * k)
      c.height = Math.round(img.naturalHeight * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      const blob = await new Promise((r) => c.toBlob(r, 'image/webp', q))
      const buf = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
      return btoa(s)
    },
    { data: bytes.toString('base64'), mime, max: MAX_EDGE, q: QUALITY },
  )
  const out = file.replace(/\.(jpe?g|png)$/i, '.webp')
  const webp = Buffer.from(b64, 'base64')
  if (webp.length >= bytes.length && mime === 'image/jpeg') console.warn(`  ${file}: WebP is not smaller (${webp.length} vs ${bytes.length}), kept anyway for one format`)
  writeFileSync(out, webp)
  rmSync(file)
  before += bytes.length
  after += webp.length
  const web = (p) => '/' + p.split(String.fromCharCode(92)).join('/').replace(/^public\//, '')
  renamed.set(web(file), web(out))
}
await browser.close()

const rewrite = (file) => {
  let text = readFileSync(file, 'utf8')
  let changed = false
  for (const [from, to] of renamed) if (text.includes(from)) { text = text.split(from).join(to); changed = true }
  if (changed) { writeFileSync(file, text); console.log('  paths updated in', file) }
}
const srcFiles = walk('src').filter((f) => /\.(json|tsx?)$/.test(f) && !/\.test\./.test(f))
srcFiles.forEach(rewrite)

console.log(`Converted ${sources.length} images: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`)
for (const [, to] of renamed) if (!existsSync(join('public', to))) console.error('Missing output', to)
