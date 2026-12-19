import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { assemblePhoneBundle, embed, engineUuid, sectionMatch } from '../scripts/build-phone-bundle.js'

function makeFixtureShell({
  uuid = 'engine-uuid-1234',
  includeCodexResource = true,
  includeManifestEntry = true,
  initialTemplate = '"<p>old</p>"',
} = {}) {
  const extResources = includeCodexResource
    ? [{ id: 'otherAsset', uuid: 'other-uuid' }, { id: 'codexData', uuid }]
    : [{ id: 'otherAsset', uuid: 'other-uuid' }]

  const manifest = {
    'other-uuid': { compressed: false, data: 'keep-me' },
  }
  if (includeManifestEntry) {
    manifest[uuid] = { compressed: false, data: 'stale-engine', mime: 'text/javascript' }
  }

  return [
    '<!doctype html><html><head>',
    `<script type="__bundler/ext_resources">${JSON.stringify(extResources)}</script>`,
    `<script type="__bundler/template" data-role="app">${initialTemplate}</script>`,
    `<script type="__bundler/manifest">${JSON.stringify(manifest)}</script>`,
    '</head><body></body></html>',
  ].join('\n')
}

test('embed escapes closing script tags and round-trips through JSON.parse', () => {
  const input = '<div><script>console.log("</script>")</script></div>'
  const encoded = embed(input)

  assert.equal(encoded.includes('</script>'), false, 'encoded output must not contain a literal </script> tag')
  assert.equal(encoded.includes('</'), false, 'encoded output must escape every </ sequence')
  assert.ok(encoded.includes('<\\u002Fscript>'), 'closing script tag should be escaped as <\\u002Fscript>')
  assert.equal(JSON.parse(encoded), input)
})

test('engineUuid and sectionMatch extract metadata and throw on missing blocks', () => {
  const shell = makeFixtureShell({ uuid: 'abc-999' })
  assert.equal(engineUuid(shell), 'abc-999')
  assert.equal(sectionMatch(shell, 'template')[2], '"<p>old</p>"')

  assert.throws(
    () => engineUuid(makeFixtureShell({ includeCodexResource: false })),
    /declares no "codexData" resource/,
  )
  assert.throws(
    () => sectionMatch(shell, 'nonexistent'),
    /has no __bundler\/nonexistent block/,
  )
})

test('assemblePhoneBundle splices template and gzipped engine into a temporary fixture without touching public/', () => {
  const dir = mkdtempSync(join(tmpdir(), 'codex-bundle-test-'))
  try {
    const shellPath = join(dir, 'shell.html')
    const enginePath = join(dir, 'codex-data.js')
    const componentPath = join(dir, 'component.html')
    const outPath = join(dir, 'out', 'index.html')

    const engineSource = 'export const answer = 42;\nexport function greet() { return "starlight"; }\n'
    const componentSource = '<section><script>window.__codex = "</script>";</script><p>Ready</p></section>'

    writeFileSync(shellPath, makeFixtureShell({ uuid: 'engine-uuid-1234' }))
    writeFileSync(enginePath, engineSource)
    writeFileSync(componentPath, componentSource)

    const result = assemblePhoneBundle({
      shellPath,
      enginePath,
      componentPath,
      outPath,
      checkEngine: false,
    })

    const written = readFileSync(outPath, 'utf8')
    assert.equal(written, result.out)
    assert.equal(result.uuid, 'engine-uuid-1234')

    const templateBody = sectionMatch(written, 'template')[2]
    assert.equal(templateBody.includes('</script>'), false)
    assert.ok(templateBody.includes('<\\u002Fscript>'))
    assert.equal(JSON.parse(templateBody), componentSource)

    const manifestBody = sectionMatch(written, 'manifest')[2]
    const manifest = JSON.parse(manifestBody)
    assert.deepEqual(manifest['other-uuid'], { compressed: false, data: 'keep-me' })
    assert.equal(manifest['engine-uuid-1234'].compressed, true)
    assert.equal(manifest['engine-uuid-1234'].mime, 'text/javascript')

    const decodedEngine = gunzipSync(Buffer.from(manifest['engine-uuid-1234'].data, 'base64')).toString('utf8')
    assert.equal(decodedEngine, engineSource)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('assemblePhoneBundle rejects missing input files and missing manifest entries', () => {
  const dir = mkdtempSync(join(tmpdir(), 'codex-bundle-err-'))
  try {
    assert.throws(
      () => assemblePhoneBundle({
        shellPath: join(dir, 'missing.html'),
        enginePath: join(dir, 'engine.js'),
        componentPath: join(dir, 'component.html'),
        outPath: join(dir, 'out.html'),
        checkEngine: false,
      }),
      /missing shell:/,
    )

    const shellPath = join(dir, 'shell.html')
    const enginePath = join(dir, 'engine.js')
    const componentPath = join(dir, 'component.html')
    writeFileSync(shellPath, makeFixtureShell({ uuid: 'engine-uuid-1234', includeManifestEntry: false }))
    writeFileSync(enginePath, 'export const x = 1;')
    writeFileSync(componentPath, '<div>ok</div>')

    assert.throws(
      () => assemblePhoneBundle({
        shellPath,
        enginePath,
        componentPath,
        outPath: join(dir, 'out.html'),
        checkEngine: false,
      }),
      /manifest has no entry for the engine \(engine-uuid-1234\)/,
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
