// Renders the Android app's launcher icons and splash screens from assets/icon-background.svg and
// assets/icon-foreground.svg into android/app/src/main/res. Run it after changing the SVGs: npm run android:icons
// Needs rsvg-convert and ImageMagick 7 (`brew install librsvg imagemagick`).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const background = join(root, 'assets/icon-background.svg')
const foreground = join(root, 'assets/icon-foreground.svg')
const res = join(root, 'android/app/src/main/res')

/** The light theme's background (src/styles.css), behind the icon in the splash screens. */
const splashColor = '#f6f7f9'
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
/** The legacy splash screens: [width, height] in portrait, landscape is the same swapped. */
const splashSizes = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] }

const run = (command: string, args: (string | number)[]) => execFileSync(command, args.map(String), { stdio: 'inherit' })
const svg = (file: string, size: number, out: string) => run('rsvg-convert', ['-w', size, '-h', size, file, '-o', out])

const tmp = mkdtempSync(join(tmpdir(), 'android-icons-'))
try {
  // The full icon at 1024 px, cropped around the artwork (the adaptive layers have a margin for the launcher's
  // mask): the legacy square icon has rounded corners, the round one is a circle.
  const full = join(tmp, 'full.png')
  svg(background, 1024, join(tmp, 'background.png'))
  svg(foreground, 1024, join(tmp, 'foreground.png'))
  run('magick', [join(tmp, 'background.png'), join(tmp, 'foreground.png'), '-composite', '-gravity', 'center',
    '-crop', '820x820+0+0', '+repage', '-alpha', 'set', full])
  const masked = (shape: string, out: string) =>
    run('magick', [full, '(', '-size', '820x820', 'xc:none', '-fill', 'white', '-draw', shape, ')',
      '-compose', 'DstIn', '-composite', out])
  const square = join(tmp, 'square.png')
  const round = join(tmp, 'round.png')
  masked('roundrectangle 0,0,819,819,180,180', square)
  masked('circle 410,410 410,0', round)

  for (const [density, scale] of Object.entries(densities)) {
    const dir = join(res, `mipmap-${density}`)
    svg(background, 108 * scale, join(dir, 'ic_launcher_background.png'))
    svg(foreground, 108 * scale, join(dir, 'ic_launcher_foreground.png'))
    run('magick', [square, '-resize', `${48 * scale}x${48 * scale}`, join(dir, 'ic_launcher.png')])
    run('magick', [round, '-resize', `${48 * scale}x${48 * scale}`, join(dir, 'ic_launcher_round.png')])
  }

  const splash = (width: number, height: number, out: string) => {
    const icon = Math.round(Math.min(width, height) * 0.3)
    run('magick', ['-size', `${width}x${height}`, `xc:${splashColor}`, '(', square, '-resize', `${icon}x${icon}`, ')',
      '-gravity', 'center', '-composite', out])
  }
  for (const [density, [width, height]] of Object.entries(splashSizes)) {
    splash(width, height, join(res, `drawable-port-${density}`, 'splash.png'))
    splash(height, width, join(res, `drawable-land-${density}`, 'splash.png'))
  }
  splash(480, 320, join(res, 'drawable', 'splash.png'))
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
