#!/usr/bin/env node
// Assemble the shippable phone page.
//
// The Claude Design canvas exports one self-contained HTML file: a loader, a
// JSON manifest of gzipped resources (fonts, the DC runtime, React, the canon
// documents, the engine) and the component markup as a JSON string. That export
// is `phone-shell/shell.html` and is treated as an opaque input — it carries
// ~10 MB of fonts and runtime this repo cannot regenerate.
//
// This script replaces the parts the repo owns — the engine (`codexData`), the
// canonical manuscripts (`codexMd`, `lineageMd`), and the component (`template`)
// — and writes the result to `public/phone/index.html` for deployment.
//
//   node scripts/build-phone-bundle.js [--check] [--out <path>]
//
// The engine must be current first; `npm run build:phone` does that, and this
// script refuses to run against a stale one.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const defaultShellPath = join(root, 'phone-shell/shell.html')
const defaultComponentPath = join(root, 'dist-phone/canvas-component.patched.html')
const defaultOutPath = join(root, 'public/phone/index.html')

export const BUNDLE_RESOURCES = [
  { id: 'codexData', label: 'engine', path: 'dist-phone/codex-data.js' },
  { id: 'codexMd', label: 'codex manuscript', path: 'codex_of_celestial_glyphs.md' },
  { id: 'lineageMd', label: 'lineage manuscript', path: 'star_lineage_companion_codex.md' },
]

export function sectionMatch(shell, type) {
  const match = new RegExp(`(<script type="__bundler/${type}"[^>]*>)([\\s\\S]*?)(</script>)`).exec(shell)
  if (!match) throw new Error(`The shell has no __bundler/${type} block.`)
  return match
}

export function section(shell, type) {
  return sectionMatch(shell, type)[2]
}

// The uuid the shell's ext_resources map assigns to a resource id. Read from
// the shell rather than hard-coded, so a re-export that renumbers cannot
// silently write a resource into some other entry.
export function resourceUuid(shell, id) {
  const list = JSON.parse(section(shell, 'ext_resources'))
  const entry = list.find(item => item.id === id)
  if (!entry) throw new Error(`The shell declares no "${id}" resource — is phone-shell/shell.html the right export?`)
  return entry.uuid
}

// The bundler's own escaping. A JSON string holding "</script>" would otherwise
// terminate the host <script> and truncate the document — the page still opens,
// but silently loses everything after the cut.
export function embed(value) {
  return JSON.stringify(value).replace(/<\//g, '<\\u002F')
}

export function decodeManifestResource(manifest, uuid) {
  const entry = manifest[uuid]
  if (!entry) throw new Error(`The manifest has no entry for resource (${uuid}).`)
  return entry.compressed
    ? gunzipSync(Buffer.from(entry.data, 'base64'))
    : Buffer.from(entry.data, 'utf8')
}

/**
 * Assemble a phone bundle HTML string from shell, component, and resource buffers.
 * Verifies round-trip integrity for template and every replaced manifest entry.
 */
export function assemblePhoneBundle({ shell, component, resources }) {
  const manifest = JSON.parse(section(shell, 'manifest'))
  const uuids = {}

  for (const { id } of BUNDLE_RESOURCES) {
    const content = resources[id]
    if (!Buffer.isBuffer(content)) {
      throw new TypeError(`Expected a Buffer for resource "${id}".`)
    }
    const uuid = resourceUuid(shell, id)
    if (!manifest[uuid]) {
      throw new Error(`The manifest has no entry for ${id} (${uuid}).`)
    }
    manifest[uuid] = {
      ...manifest[uuid],
      compressed: true,
      data: gzipSync(content, { level: 9 }).toString('base64'),
    }
    uuids[id] = uuid
  }

  // Replace the component first, then re-locate the manifest block in the edited
  // document — the earlier splice moves every offset after it.
  const templateSpan = sectionMatch(shell, 'template')
  let out = shell.slice(0, templateSpan.index + templateSpan[1].length)
    + embed(component)
    + shell.slice(templateSpan.index + templateSpan[1].length + templateSpan[2].length)

  const manifestSpan = sectionMatch(out, 'manifest')
  out = out.slice(0, manifestSpan.index + manifestSpan[1].length)
    + embed(manifest)
    + out.slice(manifestSpan.index + manifestSpan[1].length + manifestSpan[2].length)

  // Prove the document survived: template, manifest, and every replaced
  // compressed resource must round-trip back to what went in.
  const actualComponent = JSON.parse(section(out, 'template'))
  if (actualComponent !== component) {
    throw new Error('template did not round-trip — the document is corrupt.')
  }
  const actualManifest = JSON.parse(section(out, 'manifest'))
  if (JSON.stringify(actualManifest) !== JSON.stringify(manifest)) {
    throw new Error('manifest did not round-trip — the document is corrupt.')
  }
  for (const { id } of BUNDLE_RESOURCES) {
    const decoded = decodeManifestResource(actualManifest, uuids[id])
    if (Buffer.compare(decoded, resources[id]) !== 0) {
      throw new Error(`${id} did not round-trip — the document is corrupt.`)
    }
  }

  return { html: out, uuids }
}

/**
 * Verify that an existing phone bundle HTML matches the current shell,
 * component, engine, and canonical manuscripts without rewriting any files.
 */
export function checkPhoneBundle({ actualHtml, shell, component, resources }) {
  const { html: expectedHtml, uuids } = assemblePhoneBundle({ shell, component, resources })
  if (!actualHtml) {
    return { ok: false, stale: ['bundle (missing)'], uuids }
  }

  const stale = []
  try {
    const actualComponent = JSON.parse(section(actualHtml, 'template'))
    if (actualComponent !== component) stale.push('template')
  } catch {
    stale.push('template (unreadable)')
  }

  try {
    const actualManifest = JSON.parse(section(actualHtml, 'manifest'))
    for (const { id } of BUNDLE_RESOURCES) {
      try {
        const decoded = decodeManifestResource(actualManifest, uuids[id])
        if (Buffer.compare(decoded, resources[id]) !== 0) stale.push(id)
      } catch {
        stale.push(`${id} (unreadable)`)
      }
    }
  } catch {
    stale.push('manifest (unreadable)')
  }

  if (stale.length === 0 && actualHtml !== expectedHtml) {
    stale.push('shell')
  }

  return { ok: stale.length === 0, stale, uuids }
}

function parseOutArg(argv) {
  const idx = argv.indexOf('--out')
  if (idx === -1) return defaultOutPath
  const value = argv[idx + 1]
  if (!value) throw new Error('Missing path after --out')
  return resolve(root, value)
}

function main() {
  const checkMode = process.argv.includes('--check')
  const outPath = parseOutArg(process.argv.slice(2))

  const requiredFiles = [
    ['shell', defaultShellPath],
    ['component', defaultComponentPath],
    ...BUNDLE_RESOURCES.map(r => [r.label, join(root, r.path)]),
  ]
  for (const [label, path] of requiredFiles) {
    if (!existsSync(path)) {
      console.error(`missing ${label}: ${path}`)
      process.exit(1)
    }
  }

  execFileSync('node', [join(root, 'scripts/build-phone-engine.js'), '--check'], { cwd: root, stdio: 'inherit' })

  const shell = readFileSync(defaultShellPath, 'utf8')
  const component = readFileSync(defaultComponentPath, 'utf8')
  const resources = Object.fromEntries(
    BUNDLE_RESOURCES.map(r => [r.id, readFileSync(join(root, r.path))]),
  )

  if (checkMode) {
    const actualHtml = existsSync(outPath) ? readFileSync(outPath, 'utf8') : ''
    const result = checkPhoneBundle({ actualHtml, shell, component, resources })
    if (!result.ok) {
      console.error(`${outPath} is stale (${result.stale.join(', ')}) — run: npm run build:bundle`)
      process.exit(1)
    }
    console.log(`phone bundle current · ${BUNDLE_RESOURCES.map(r => r.id).join(', ')} + template verified`)
    process.exit(0)
  }

  const { html: out, uuids } = assemblePhoneBundle({ shell, component, resources })
  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, out)

  console.log(`wrote ${outPath}`)
  console.log(
    `  ${(out.length / 1048576).toFixed(2)} MB · engine ${(resources.codexData.length / 1024).toFixed(1)} KB · `
    + `codex ${(resources.codexMd.length / 1024).toFixed(1)} KB · `
    + `lineages ${(resources.lineageMd.length / 1024).toFixed(1)} KB · `
    + `component ${(component.length / 1024).toFixed(1)} KB`,
  )
  console.log(`  resources: ${Object.entries(uuids).map(([id, uuid]) => `${id}=${uuid}`).join(' · ')}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
