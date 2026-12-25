import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import {
  BUNDLE_RESOURCES,
  assemblePhoneBundle,
  checkPhoneBundle,
  decodeManifestResource,
  embed,
  resourceUuid,
  section,
} from '../scripts/build-phone-bundle.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function createFixtureShell() {
  const extResources = [
    { id: 'codexData', uuid: 'uuid-codex-data' },
    { id: 'codexMd', uuid: 'uuid-codex-md' },
    { id: 'lineageMd', uuid: 'uuid-lineage-md' },
  ]
  const manifest = {
    'uuid-codex-data': { mime: 'application/javascript', compressed: true, data: gzipSync('old engine').toString('base64') },
    'uuid-codex-md': { mime: 'text/markdown', compressed: true, data: gzipSync('old codex').toString('base64') },
    'uuid-lineage-md': { mime: 'text/markdown', compressed: true, data: gzipSync('old lineages').toString('base64') },
  }
  return [
    '<!doctype html><html><head>',
    `<script type="__bundler/ext_resources">${embed(extResources)}</script>`,
    `<script type="__bundler/template">${embed('<div>old template</div>')}</script>`,
    `<script type="__bundler/manifest">${embed(manifest)}</script>`,
    '</head><body></body></html>',
  ].join('\n')
}

test('assemblePhoneBundle embeds codexData, codexMd, lineageMd, and template with round-trip integrity', () => {
  const shell = createFixtureShell()
  const component = '<script>console.log("</script>")</script><div>patched</div>'
  const resources = {
    codexData: Buffer.from('export const GROUPS = [];\n'),
    codexMd: Buffer.from('# Codex of Celestial Glyphs\n**01. Test** — (1)\n'),
    lineageMd: Buffer.from('# Star Lineage Companion Codex\n## ✧ LINEAGE I: VEGA\n'),
  }

  const { html, uuids } = assemblePhoneBundle({ shell, component, resources })
  assert.deepEqual(uuids, {
    codexData: 'uuid-codex-data',
    codexMd: 'uuid-codex-md',
    lineageMd: 'uuid-lineage-md',
  })

  // Template must escape </script> safely and parse back verbatim.
  assert.ok(!section(html, 'template').includes('</script>'))
  assert.equal(JSON.parse(section(html, 'template')), component)

  // Every replaced manifest resource must decompress back to its exact input bytes.
  const manifest = JSON.parse(section(html, 'manifest'))
  for (const { id } of BUNDLE_RESOURCES) {
    const decoded = decodeManifestResource(manifest, uuids[id])
    assert.equal(Buffer.compare(decoded, resources[id]), 0, `${id} should round-trip byte-for-byte`)
  }
})

test('checkPhoneBundle detects missing or stale engine, component, codexMd, and lineageMd', () => {
  const shell = createFixtureShell()
  const component = '<div>fresh component</div>'
  const resources = {
    codexData: Buffer.from('export const version = 1;\n'),
    codexMd: Buffer.from('# Fresh Codex\n'),
    lineageMd: Buffer.from('# Fresh Lineages\n'),
  }

  const { html } = assemblePhoneBundle({ shell, component, resources })

  const fresh = checkPhoneBundle({ actualHtml: html, shell, component, resources })
  assert.equal(fresh.ok, true)
  assert.deepEqual(fresh.stale, [])

  const missing = checkPhoneBundle({ actualHtml: '', shell, component, resources })
  assert.equal(missing.ok, false)
  assert.deepEqual(missing.stale, ['bundle (missing)'])

  const staleTemplate = checkPhoneBundle({
    actualHtml: html,
    shell,
    component: '<div>updated component</div>',
    resources,
  })
  assert.equal(staleTemplate.ok, false)
  assert.ok(staleTemplate.stale.includes('template'))

  const staleEngine = checkPhoneBundle({
    actualHtml: html,
    shell,
    component,
    resources: { ...resources, codexData: Buffer.from('export const version = 2;\n') },
  })
  assert.equal(staleEngine.ok, false)
  assert.ok(staleEngine.stale.includes('codexData'))

  const staleCodex = checkPhoneBundle({
    actualHtml: html,
    shell,
    component,
    resources: { ...resources, codexMd: Buffer.from('# Updated Codex\n') },
  })
  assert.equal(staleCodex.ok, false)
  assert.ok(staleCodex.stale.includes('codexMd'))

  const staleLineage = checkPhoneBundle({
    actualHtml: html,
    shell,
    component,
    resources: { ...resources, lineageMd: Buffer.from('# Updated Lineages\n') },
  })
  assert.equal(staleLineage.ok, false)
  assert.ok(staleLineage.stale.includes('lineageMd'))
})

test('resourceUuid fails clearly when a required resource is missing from ext_resources', () => {
  const shell = createFixtureShell()
  assert.equal(resourceUuid(shell, 'codexMd'), 'uuid-codex-md')
  assert.throws(() => resourceUuid(shell, 'nonExistent'), /declares no "nonExistent" resource/)
})

test('build-phone-bundle.js CLI assembles canonical manuscripts and --check verifies without rewriting', () => {
  const dir = mkdtempSync(join(tmpdir(), 'phone-bundle-test-'))
  const outFile = join(dir, 'index.html')
  const scriptPath = join(root, 'scripts', 'build-phone-bundle.js')

  try {
    // Missing output fails --check.
    assert.throws(
      () => execFileSync('node', [scriptPath, '--check', '--out', outFile], { cwd: root, stdio: 'pipe' }),
      'expected --check to fail when output file does not exist',
    )

    // Build writes the bundle with canonical engine, component, codexMd, and lineageMd.
    execFileSync('node', [scriptPath, '--out', outFile], { cwd: root, stdio: 'pipe' })
    const builtHtml = readFileSync(outFile, 'utf8')
    const manifest = JSON.parse(section(builtHtml, 'manifest'))

    const codexMdUuid = resourceUuid(builtHtml, 'codexMd')
    const lineageMdUuid = resourceUuid(builtHtml, 'lineageMd')
    const codexDataUuid = resourceUuid(builtHtml, 'codexData')

    assert.equal(
      Buffer.compare(decodeManifestResource(manifest, codexDataUuid), readFileSync(join(root, 'dist-phone/codex-data.js'))),
      0,
      'bundle codexData must match dist-phone/codex-data.js',
    )
    assert.equal(
      Buffer.compare(decodeManifestResource(manifest, codexMdUuid), readFileSync(join(root, 'codex_of_celestial_glyphs.md'))),
      0,
      'bundle codexMd must match codex_of_celestial_glyphs.md',
    )
    assert.equal(
      Buffer.compare(decodeManifestResource(manifest, lineageMdUuid), readFileSync(join(root, 'star_lineage_companion_codex.md'))),
      0,
      'bundle lineageMd must match star_lineage_companion_codex.md',
    )
    assert.equal(
      JSON.parse(section(builtHtml, 'template')),
      readFileSync(join(root, 'dist-phone/canvas-component.patched.html'), 'utf8'),
      'bundle template must match dist-phone/canvas-component.patched.html',
    )

    // --check passes on freshly built output.
    execFileSync('node', [scriptPath, '--check', '--out', outFile], { cwd: root, stdio: 'pipe' })

    // Corrupting the output causes --check to fail AND does not overwrite the file.
    const staleHtml = builtHtml + '\n<!-- stale -->'
    writeFileSync(outFile, staleHtml)
    assert.throws(
      () => execFileSync('node', [scriptPath, '--check', '--out', outFile], { cwd: root, stdio: 'pipe' }),
      'expected --check to fail on stale output',
    )
    assert.equal(readFileSync(outFile, 'utf8'), staleHtml, '--check must not rewrite the bundle file')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
