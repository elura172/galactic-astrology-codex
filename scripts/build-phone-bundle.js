#!/usr/bin/env node
// Assemble the shippable phone page.
//
// The Claude Design canvas exports one self-contained HTML file: a loader, a
// JSON manifest of gzipped resources (fonts, the DC runtime, React, the canon
// documents, the engine) and the component markup as a JSON string. That export
// is `phone-shell/shell.html` and is treated as an opaque input — it carries
// ~10 MB of fonts and runtime this repo cannot regenerate.
//
// This script replaces the parts the repo *does* own — the component template
// and the three local resources (`codexData`, `codexMd`, and `lineageMd`) —
// and writes the standalone bundle to `dist-phone/index.html`.
//
//   node scripts/build-phone-bundle.js [--check]
//
// --check verifies the existing bundle matches the freshly assembled output
// without rewriting files.
//
// The engine must be current first; `npm run build:phone` does that, and this
// script refuses to run against a stale one.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const shellPath = join(root, 'phone-shell/shell.html')
const componentPath = join(root, 'dist-phone/canvas-component.patched.html')
const outPath = join(root, 'dist-phone/index.html')

const LOCAL_RESOURCES = [
  { id: 'codexData', label: 'engine', path: join(root, 'dist-phone/codex-data.js') },
  { id: 'codexMd', label: 'codex canon', path: join(root, 'codex_of_celestial_glyphs.md') },
  { id: 'lineageMd', label: 'lineage canon', path: join(root, 'star_lineage_companion_codex.md') },
]

// The uuids the shell's ext_resources map assigns to the local resources. Read
// from the shell rather than hard-coded, so a re-export that renumbers cannot
// silently write a payload into some other resource.
function resolveLocalResources(shell) {
  const list = JSON.parse(section(shell, 'ext_resources'))
  return LOCAL_RESOURCES.map(resource => {
    const entry = list.find(item => item.id === resource.id)
    if (!entry) {
      throw new Error(`The shell declares no "${resource.id}" resource — is phone-shell/shell.html the right export?`)
    }
    return { ...resource, uuid: entry.uuid }
  })
}

function sectionMatch(shell, type) {
  const match = new RegExp(`(<script type="__bundler/${type}"[^>]*>)([\\s\\S]*?)(</script>)`).exec(shell)
  if (!match) throw new Error(`The shell has no __bundler/${type} block.`)
  return match
}

function section(shell, type) {
  return sectionMatch(shell, type)[2]
}

// The bundler's own escaping. A JSON string holding "</script>" would otherwise
// terminate the host <script> and truncate the document — the page still opens,
// but silently loses everything after the cut.
function embed(value) {
  return JSON.stringify(value).replace(/<\//g, '<\\u002F')
}

function decodeResourcePayload(entry) {
  if (!entry || typeof entry.data !== 'string') return null
  const raw = Buffer.from(entry.data, 'base64')
  return entry.compressed ? gunzipSync(raw) : raw
}

function findStaleParts(currentHtml, expectedComponent, syncedResources) {
  const stale = []
  try {
    const currentComponent = JSON.parse(section(currentHtml, 'template'))
    if (currentComponent !== expectedComponent) stale.push('template')

    const currentManifest = JSON.parse(section(currentHtml, 'manifest'))
    for (const resource of syncedResources) {
      const actual = decodeResourcePayload(currentManifest[resource.uuid])
      if (!actual || !actual.equals(resource.bytes)) {
        stale.push(resource.id)
      }
    }
  } catch {
    return []
  }
  return stale
}

const requiredInputs = [
  ['shell', shellPath],
  ['component', componentPath],
  ...LOCAL_RESOURCES.map(resource => [resource.label, resource.path]),
]

for (const [label, path] of requiredInputs) {
  if (!existsSync(path)) {
    console.error(`missing ${label}: ${path}`)
    process.exit(1)
  }
}

execFileSync('node', [join(root, 'scripts/build-phone-engine.js'), '--check'], { cwd: root, stdio: 'inherit' })

const shell = readFileSync(shellPath, 'utf8')
const component = readFileSync(componentPath, 'utf8')

const resources = resolveLocalResources(shell)
const manifest = JSON.parse(section(shell, 'manifest'))
const synced = resources.map(resource => {
  if (!manifest[resource.uuid]) {
    throw new Error(`The manifest has no entry for ${resource.id} (${resource.uuid}).`)
  }
  const bytes = readFileSync(resource.path)
  manifest[resource.uuid] = {
    ...manifest[resource.uuid],
    compressed: true,
    data: gzipSync(bytes, { level: 9 }).toString('base64'),
  }
  return { ...resource, bytes }
})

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

// Prove the document survived: both blocks must parse back to what went in.
const check = (type, expected, decode = JSON.parse) => {
  const actual = decode(section(out, type))
  const same = JSON.stringify(actual) === JSON.stringify(expected)
  if (!same) throw new Error(`${type} did not round-trip — the document is corrupt.`)
}
check('template', component)
check('manifest', manifest)

if (process.argv.includes('--check')) {
  if (!existsSync(outPath)) {
    console.error('dist-phone/index.html is missing — run: npm run build:bundle')
    process.exit(1)
  }
  const current = readFileSync(outPath, 'utf8')
  if (current !== out) {
    const stale = findStaleParts(current, component, synced)
    const detail = stale.length ? ` (${stale.join(', ')})` : ''
    console.error(`dist-phone/index.html is stale${detail} — run: npm run build:bundle`)
    process.exit(1)
  }
  console.log(`phone bundle current · ${(out.length / 1048576).toFixed(2)} MB`)
  for (const resource of synced) {
    console.log(`  ${resource.id}: ${resource.bytes.length} bytes (${(resource.bytes.length / 1024).toFixed(1)} KB) · ${resource.uuid}`)
  }
  process.exit(0)
}

mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, out)

console.log(`wrote ${outPath}`)
console.log(`  ${(out.length / 1048576).toFixed(2)} MB · component ${(component.length / 1024).toFixed(1)} KB`)
for (const resource of synced) {
  console.log(`  ${resource.id}: ${resource.bytes.length} bytes (${(resource.bytes.length / 1024).toFixed(1)} KB) · ${resource.uuid}`)
}
