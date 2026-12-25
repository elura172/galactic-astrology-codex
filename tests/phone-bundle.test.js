import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const scriptPath = join(root, 'scripts/build-phone-bundle.js')
const shellPath = join(root, 'phone-shell/shell.html')
const bundlePath = join(root, 'dist-phone/index.html')

const LOCAL_SOURCES = [
  { id: 'codexData', path: join(root, 'dist-phone/codex-data.js') },
  { id: 'codexMd', path: join(root, 'codex_of_celestial_glyphs.md') },
  { id: 'lineageMd', path: join(root, 'star_lineage_companion_codex.md') },
]

function extractSection(html, type) {
  const match = new RegExp(`<script type="__bundler/${type}"[^>]*>([\\s\\S]*?)</script>`).exec(html)
  assert.ok(match, `missing __bundler/${type} block`)
  return match[1]
}

test('phone bundle syncs all three local ext_resources and preserves external CDN entries', () => {
  const stdout = execFileSync('node', [scriptPath], { cwd: root, encoding: 'utf8' })
  assert.ok(existsSync(bundlePath), 'dist-phone/index.html should be written')

  const shellHtml = readFileSync(shellPath, 'utf8')
  const bundleHtml = readFileSync(bundlePath, 'utf8')

  const extResources = JSON.parse(extractSection(bundleHtml, 'ext_resources'))
  const shellManifest = JSON.parse(extractSection(shellHtml, 'manifest'))
  const bundleManifest = JSON.parse(extractSection(bundleHtml, 'manifest'))

  const localIds = new Set(LOCAL_SOURCES.map(source => source.id))

  for (const { id, path } of LOCAL_SOURCES) {
    const entry = extResources.find(item => item.id === id)
    assert.ok(entry, `ext_resources must declare ${id}`)
    assert.ok(stdout.includes(entry.uuid), `build output should log UUID for ${id}`)

    const manifestEntry = bundleManifest[entry.uuid]
    assert.ok(manifestEntry, `manifest must contain entry for ${id} (${entry.uuid})`)
    assert.equal(manifestEntry.compressed, true, `${id} should be gzip-compressed`)

    const expectedBytes = readFileSync(path)
    assert.ok(stdout.includes(String(expectedBytes.length)), `build output should log byte size for ${id}`)

    const decoded = gunzipSync(Buffer.from(manifestEntry.data, 'base64'))
    assert.ok(decoded.equals(expectedBytes), `${id} payload in bundle must match repository source`)
  }

  for (const entry of extResources) {
    if (localIds.has(entry.id)) continue
    assert.deepEqual(
      bundleManifest[entry.uuid],
      shellManifest[entry.uuid],
      `external resource ${entry.id} must remain untouched`,
    )
  }

  const componentExpected = readFileSync(join(root, 'dist-phone/canvas-component.patched.html'), 'utf8')
  const componentActual = JSON.parse(extractSection(bundleHtml, 'template'))
  assert.equal(componentActual, componentExpected, 'template should round-trip from bundle')
})

test('phone bundle --check passes when current and fails naming stale resources', () => {
  execFileSync('node', [scriptPath], { cwd: root })

  const fresh = spawnSync('node', [scriptPath, '--check'], { cwd: root, encoding: 'utf8' })
  assert.equal(fresh.status, 0, `--check should succeed on fresh bundle: ${fresh.stderr}`)

  const originalBundle = readFileSync(bundlePath, 'utf8')
  const extResources = JSON.parse(extractSection(originalBundle, 'ext_resources'))
  const codexMdUuid = extResources.find(item => item.id === 'codexMd').uuid

  try {
    const manifestMatch = /(<script type="__bundler\/manifest"[^>]*>)([\s\S]*?)(<\/script>)/.exec(originalBundle)
    const staleManifest = JSON.parse(manifestMatch[2])
    const stalePayload = Buffer.concat([
      readFileSync(join(root, 'codex_of_celestial_glyphs.md')),
      Buffer.from('\n'),
    ])
    staleManifest[codexMdUuid] = {
      ...staleManifest[codexMdUuid],
      compressed: true,
      data: gzipSync(stalePayload, { level: 9 }).toString('base64'),
    }

    const staleBundle = originalBundle.slice(0, manifestMatch.index + manifestMatch[1].length)
      + JSON.stringify(staleManifest).replace(/<\//g, '<\\u002F')
      + originalBundle.slice(manifestMatch.index + manifestMatch[1].length + manifestMatch[2].length)
    writeFileSync(bundlePath, staleBundle)

    const staleResult = spawnSync('node', [scriptPath, '--check'], { cwd: root, encoding: 'utf8' })
    assert.notEqual(staleResult.status, 0, '--check must exit non-zero when a resource is stale')
    assert.match(staleResult.stderr, /codexMd/, '--check stderr must name the stale resource')
    assert.equal(readFileSync(bundlePath, 'utf8'), staleBundle, '--check must not rewrite the bundle')
  } finally {
    writeFileSync(bundlePath, originalBundle)
  }
})
