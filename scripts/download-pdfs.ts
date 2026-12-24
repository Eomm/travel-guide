// Downloads the remote PDF resources of the trips for the Android app (scripts/offline-pdfs.ts): each link
// resource whose url is an http(s) PDF becomes trips/<slug>/offline-pdf/<sha256 of the url>.pdf. Existing files
// are skipped, and the files no resource uses any more are deleted. A failed download is a warning: that link
// stays remote in the app. The trip files are never rewritten.
// Usage: node scripts/download-pdfs.ts [--trip <slug>]
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { loadTrips } from './load-trips.ts'
import { offlinePdfDir, offlinePdfFile, remotePdfs } from './offline-pdfs.ts'

const timeoutMs = 60_000

const { values: options } = parseArgs({ options: { trip: { type: 'string' } } })

async function download(url: string, file: string): Promise<void> {
  // Some sites refuse requests without a browser-like user agent.
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) travel-guide' },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = Buffer.from(await response.arrayBuffer())
  if (data.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('not a PDF')
  // Written aside and renamed, so an interrupted run never leaves a broken file.
  writeFileSync(`${file}.part`, data)
  renameSync(`${file}.part`, file)
}

let downloaded = 0
let failed = 0
const trips = loadTrips('trips').filter(({ slug }) => options.trip === undefined || slug === options.trip)
if (options.trip !== undefined && !trips.length) {
  console.error(`error: no trip "${options.trip}"`)
  process.exit(1)
}
for (const { slug, dir, trip } of trips) {
  if (!trip) continue
  const urls = remotePdfs(trip)
  const files = new Set(urls.map(offlinePdfFile))
  const folder = join(dir, offlinePdfDir)
  if (urls.length) mkdirSync(folder, { recursive: true })
  for (const url of urls) {
    const file = join(dir, offlinePdfFile(url))
    if (existsSync(file)) continue
    try {
      await download(url, file)
      downloaded++
      console.log(`${slug}: ${url} → ${relative(process.cwd(), file)}`)
    } catch (error) {
      failed++
      console.warn(`${slug}: warning: cannot download ${url}: ${(error as Error).message} (the link stays remote)`)
    }
  }
  if (!existsSync(folder)) continue
  for (const name of readdirSync(folder)) {
    if (files.has(`${offlinePdfDir}/${name}`)) continue
    rmSync(join(folder, name))
    console.log(`${slug}: deleted unused ${offlinePdfDir}/${name}`)
  }
  if (!readdirSync(folder).length) rmSync(folder, { recursive: true })
}
console.log(`${downloaded} PDF(s) downloaded, ${failed} failed`)
