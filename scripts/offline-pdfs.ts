// Offline copies of the remote PDF resources, for the Android app: the link resources whose `url` is an http(s)
// PDF are downloaded by scripts/download-pdfs.ts into `trips/<slug>/offline-pdf/<sha256 of the url>.pdf`
// (git-ignored: third-party files never reach the repository nor GitHub Pages) and, when the build runs with
// OFFLINE_PDFS=1 (`npm run android:sync`), published in place of the url (scripts/vite-plugin-trips.ts).
// The folder name has no leading dot: Android leaves dot files out of the APK assets.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { isRelativeResource } from '../src/model/resources.ts'
import type { Trip } from '../src/model/trip.gen.ts'

/** Folder of the downloaded PDFs, relative to the trip folder. */
export const offlinePdfDir = 'offline-pdf'

/** Whether the build publishes the downloaded PDFs in place of their url. */
export const offlinePdfsEnabled = () => process.env.OFFLINE_PDFS === '1'

/** An http(s) URL whose path ends in `.pdf` (the query string does not count). */
export function isRemotePdf(url: string): boolean {
  if (isRelativeResource(url)) return false
  try {
    return new URL(url).pathname.toLowerCase().endsWith('.pdf')
  } catch {
    return false
  }
}

/** Path of the offline copy of a url, relative to the trip folder. */
export const offlinePdfFile = (url: string) =>
  `${offlinePdfDir}/${createHash('sha256').update(url).digest('hex')}.pdf`

/** The remote PDF urls of the trip resources, without duplicates. */
export function remotePdfs(trip: Trip): string[] {
  return [...new Set((trip.resources ?? []).map((resource) => resource.url).filter(isRemotePdf))]
}

/** The trip with each remote PDF resource pointing to its offline copy, when it has been downloaded. */
export function withOfflinePdfs(trip: Trip, tripDir: string): Trip {
  if (!trip.resources) return trip
  return {
    ...trip,
    resources: trip.resources.map((resource) => {
      if (!isRemotePdf(resource.url)) return resource
      const file = offlinePdfFile(resource.url)
      return existsSync(join(tripDir, file)) ? { ...resource, url: file } : resource
    }),
  }
}
