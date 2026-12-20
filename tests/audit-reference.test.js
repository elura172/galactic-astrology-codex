import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import {
  DEFAULT_FIXTURE_PATH,
  REFERENCE_TIMESTAMP,
  createFixtureFetcher,
  parseAuditArgs,
  runReferenceAudit,
} from '../scripts/audit-reference.js'

const execFileAsync = promisify(execFile)
const AUDIT_SCRIPT = fileURLToPath(new URL('../scripts/audit-reference.js', import.meta.url))
const SERVER_SCRIPT = fileURLToPath(new URL('../server/server.js', import.meta.url))

function extractChecksJson(stdout) {
  const start = stdout.indexOf('{')
  assert.notEqual(start, -1, `Expected JSON summary in stdout:\n${stdout}`)
  return JSON.parse(stdout.slice(start))
}

test('default offline audit:reference exits 0 and validates all five integrity counts', async () => {
  const { stdout } = await execFileAsync(process.execPath, [AUDIT_SCRIPT])
  const checks = extractChecksJson(stdout)
  assert.equal(checks.returnedBodies, 106)
  assert.equal(checks.canonicalMeasuredSeats, 105)
  assert.equal(checks.planets, 10)
  assert.equal(checks.houses, 12)
  assert.equal(checks.chordFamilies, 5)
})

test('offline audit:reference fails when a fixture body is missing', async () => {
  const fixture = JSON.parse(await readFile(DEFAULT_FIXTURE_PATH, 'utf8'))
  const missingBody = fixture.placements[0]
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-audit-missing-'))
  try {
    const incompletePath = join(tempDir, 'incomplete-ephemeris.json')
    await writeFile(incompletePath, JSON.stringify({
      ...fixture,
      placements: fixture.placements.slice(1),
    }), 'utf8')

    const fetcher = createFixtureFetcher({ ...fixture, placements: fixture.placements.slice(1) })
    const response = await fetcher('fixture://j2000-ephemeris', {
      method: 'POST',
      body: JSON.stringify({ timestamp: REFERENCE_TIMESTAMP, bodies: [{ command: missingBody.command, name: missingBody.name }], center: 'geocentric' }),
    })
    assert.equal(response.ok, false)
    assert.equal(response.status, 400)

    await assert.rejects(
      execFileAsync(process.execPath, [AUDIT_SCRIPT, '--fixture', incompletePath]),
      error => error.code !== 0 && String(error.stderr).includes(missingBody.command),
    )
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})

test('server/server.js binds an ephemeral port with SKY_PORT=0, serves /health, and exits cleanly on SIGTERM', async () => {
  const child = spawn(process.execPath, [SERVER_SCRIPT], {
    env: { ...process.env, SKY_PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stdout = ''
  let stderr = ''
  child.stderr.on('data', chunk => { stderr += chunk.toString() })

  try {
    const baseUrl = await new Promise((resolveUrl, rejectUrl) => {
      const timer = setTimeout(() => rejectUrl(new Error(`Server did not start in time.\n${stderr}`)), 10000)
      timer.unref?.()
      const onData = chunk => {
        stdout += chunk.toString()
        const match = stdout.match(/http:\/\/127\.0\.0\.1:(\d+)/)
        if (match) {
          clearTimeout(timer)
          child.stdout.off('data', onData)
          resolveUrl(match[0])
        }
      }
      child.stdout.on('data', onData)
      child.once('exit', (code, signal) => {
        clearTimeout(timer)
        rejectUrl(new Error(`Server exited early (code=${code}, signal=${signal}).\n${stderr}`))
      })
    })

    const boundPort = Number(new URL(baseUrl).port)
    assert.ok(Number.isInteger(boundPort) && boundPort > 0, `Expected non-zero ephemeral port, got ${boundPort}`)

    const healthResponse = await fetch(`${baseUrl}/health`)
    assert.equal(healthResponse.status, 200)
    assert.deepEqual(await healthResponse.json(), { ok: true, service: 'codex-ephemeris' })

    const exitResult = await new Promise((resolveExit, rejectExit) => {
      const timer = setTimeout(() => {
        child.kill('SIGKILL')
        rejectExit(new Error('Server did not exit cleanly after SIGTERM.'))
      }, 5000)
      timer.unref?.()
      child.once('exit', (code, signal) => {
        clearTimeout(timer)
        resolveExit({ code, signal })
      })
      child.kill('SIGTERM')
    })

    assert.equal(exitResult.code, 0)
    assert.equal(exitResult.signal, null)
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  }
})

test('parseAuditArgs parses --live, --endpoint, --write-fixture, and rejects invalid flags', () => {
  assert.deepEqual(parseAuditArgs([]), {
    live: false,
    endpoint: null,
    writeFixture: false,
    fixturePath: DEFAULT_FIXTURE_PATH,
  })
  assert.deepEqual(parseAuditArgs(['--live', '--write-fixture', '--endpoint', 'http://127.0.0.1:9999/api/ephemeris']), {
    live: true,
    endpoint: 'http://127.0.0.1:9999/api/ephemeris',
    writeFixture: true,
    fixturePath: DEFAULT_FIXTURE_PATH,
  })
  assert.equal(parseAuditArgs(['--endpoint=http://127.0.0.1:9999/api/ephemeris']).endpoint, 'http://127.0.0.1:9999/api/ephemeris')
  assert.throws(() => parseAuditArgs(['--endpoint']), /Missing value/)
  assert.throws(() => parseAuditArgs(['--unknown']), /Unknown argument/)
})

test('audit:reference supports --endpoint and --write-fixture against a local HTTP server', async () => {
  const fixture = JSON.parse(await readFile(DEFAULT_FIXTURE_PATH, 'utf8'))
  const byCommand = new Map(fixture.placements.map(placement => [placement.command, placement]))
  const mockServer = createServer(async (request, response) => {
    if (request.method !== 'POST' || request.url !== '/api/ephemeris') {
      response.writeHead(404, { 'content-type': 'application/json' })
      response.end(JSON.stringify({ error: 'Not found.' }))
      return
    }
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    const placements = body.bodies.map(item => byCommand.get(item.command))
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({
      timestamp: body.timestamp,
      center: body.center || 'geocentric',
      placements,
      source: fixture.source,
    }))
  })

  await new Promise(resolveListen => mockServer.listen(0, '127.0.0.1', resolveListen))
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-audit-write-'))
  try {
    const { port } = mockServer.address()
    const outPath = join(tempDir, 'written-j2000.json')
    const { checks } = await runReferenceAudit({
      endpoint: `http://127.0.0.1:${port}/api/ephemeris`,
      writeFixture: true,
      fixturePath: outPath,
      log: () => {},
    })
    assert.equal(checks.returnedBodies, 106)
    const written = JSON.parse(await readFile(outPath, 'utf8'))
    assert.equal(written.timestamp, REFERENCE_TIMESTAMP)
    assert.equal(written.center, 'geocentric')
    assert.equal(written.source, 'NASA/JPL Horizons')
    assert.equal(written.placements.length, 106)
  } finally {
    await rm(tempDir, { recursive: true, force: true })
    await new Promise(resolveClose => mockServer.close(resolveClose))
  }
})
