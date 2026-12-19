import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeEscPosBuffer, printViaWebUsbOrSerial } from '../src/escpos-printer.js'
import {
  createMockSerialPort,
  createMockUsbDevice,
  withMockNavigator,
} from './helpers/browser-mocks.js'

const decodeAscii = (bytes) => new TextDecoder('ascii').decode(bytes)

test('regression: encodeEscPosBuffer transliterates accented Latin city names without dropping letters', () => {
  const input = 'São Paulo, Île-de-France, Nuevo León'
  const buf = encodeEscPosBuffer(input)
  const text = decodeAscii(buf)
  assert.ok(
    text.includes('Sao Paulo, Ile-de-France, Nuevo Leon'),
    `expected transliterated city names in ESC/POS output, got: ${JSON.stringify(text)}`
  )
})

test('encodeEscPosBuffer emits ESC/POS init, bold headers, sanitized symbols, and partial cut', () => {
  const slip = [
    '✦ GALACTIC ASTROLOGY CODEX ✦',
    '[ I. COURTS ]',
    '• Poësia · 12°30\' × Mars ↔ “Vow” — ‘Echo’ ● ○ █',
  ].join('\n')

  const buf = encodeEscPosBuffer(slip)
  assert.ok(buf instanceof Uint8Array)

  // Header bytes: ESC @ (1b 40), ESC t 0 (1b 74 00), ESC a 0 (1b 61 00)
  assert.deepEqual([...buf.slice(0, 8)], [0x1b, 0x40, 0x1b, 0x74, 0x00, 0x1b, 0x61, 0x00])

  // Footer bytes: ESC d 5 (1b 64 05), GS V 66 0 (1d 56 42 00)
  assert.deepEqual([...buf.slice(-7)], [0x1b, 0x64, 0x05, 0x1d, 0x56, 0x42, 0x00])

  // Bold ON (1b 45 01) and Bold OFF (1b 45 00) sequences present for header lines
  let boldOnCount = 0
  let boldOffCount = 0
  for (let i = 0; i < buf.length - 2; i += 1) {
    if (buf[i] === 0x1b && buf[i + 1] === 0x45 && buf[i + 2] === 0x01) boldOnCount += 1
    if (buf[i] === 0x1b && buf[i + 1] === 0x45 && buf[i + 2] === 0x00) boldOffCount += 1
  }
  assert.equal(boldOnCount, 2)
  assert.equal(boldOffCount, 2)

  const decoded = decodeAscii(buf)
  assert.ok(decoded.includes('* GALACTIC ASTROLOGY CODEX *'))
  assert.ok(decoded.includes('> Poesia . 12deg 30\' x Mars <-> "Vow" - \'Echo\' [*] [ ] #'))
})

test('printViaWebUsbOrSerial prints over WebUSB and selects configuration when null', async () => {
  const device = createMockUsbDevice({ productName: 'Star TSP143', configuration: null, endpointNumber: 3 })

  await withMockNavigator(
    {
      usb: {
        async requestDevice() {
          return device
        },
      },
    },
    async () => {
      const res = await printViaWebUsbOrSerial('GALACTIC ASTROLOGY CODEX\nSão Paulo')
      assert.deepEqual(res, {
        ok: true,
        transport: 'WebUSB',
        deviceName: 'Star TSP143',
      })
      assert.equal(device.calls[0][0], 'open')
      assert.deepEqual(device.calls[1], ['selectConfiguration', 1])
      assert.deepEqual(device.calls[2], ['claimInterface', 0])
      assert.equal(device.calls[3][0], 'transferOut')
      assert.equal(device.calls[3][1], 3)
      assert.equal(device.calls[4][0], 'close')
      assert.ok(decodeAscii(device.transferredData).includes('Sao Paulo'))
    }
  )
})

test('printViaWebUsbOrSerial throws when USB device has no bulk OUT endpoint', async () => {
  const device = createMockUsbDevice({ hasOutEndpoint: false })

  await withMockNavigator(
    {
      usb: {
        async requestDevice() {
          return device
        },
      },
    },
    async () => {
      await assert.rejects(
        () => printViaWebUsbOrSerial('test'),
        /No bulk OUT endpoint found/
      )
    }
  )
})

test('printViaWebUsbOrSerial falls back to WebSerial when WebUSB raises NotFoundError', async () => {
  const port = createMockSerialPort()

  await withMockNavigator(
    {
      usb: {
        async requestDevice() {
          const err = new Error('No device selected')
          err.name = 'NotFoundError'
          throw err
        },
      },
      serial: {
        async requestPort() {
          return port
        },
      },
    },
    async () => {
      const res = await printViaWebUsbOrSerial('Nuevo León')
      assert.deepEqual(res, {
        ok: true,
        transport: 'WebSerial',
        deviceName: 'Serial ESC/POS Thermal Printer',
      })
      assert.deepEqual(port.calls[0], ['open', { baudRate: 19200 }])
      assert.equal(port.calls[1][0], 'getWriter')
      assert.equal(port.calls[2][0], 'write')
      assert.equal(port.calls[3][0], 'releaseLock')
      assert.equal(port.calls[4][0], 'close')
      assert.ok(decodeAscii(port.writtenData).includes('Nuevo Leon'))
    }
  )
})

test('printViaWebUsbOrSerial throws when neither WebUSB nor WebSerial is available', async () => {
  await withMockNavigator({}, async () => {
    await assert.rejects(
      () => printViaWebUsbOrSerial('test'),
      /WebUSB\/WebSerial not available/
    )
  })
})
