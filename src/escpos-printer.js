// Direct WebUSB & WebSerial ESC/POS 80mm Thermal Receipt Printer Driver
// Compatible with Epson TM-T20/TM-T88, Star TSP100/TSP650, Citizen, Bixolon, and generic POS80 printers.

function sanitizeForEscPos(text) {
  return String(text || '')
    .replace(/✦|🏛️|🪐|🕸️|⚡|🤝|🪞|🪜|🌀|🎁|🎧|⌖|🪙/g, '*')
    .replace(/[•▸]/g, '>')
    .replace(/●/g, '[*]')
    .replace(/○/g, '[ ]')
    .replace(/█/g, '#')
    .replace(/·/g, '.')
    .replace(/×/g, 'x')
    .replace(/↔/g, '<->')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/°/g, ' deg ')
    .replace(/\s+deg\s+/g, 'deg ')
    .replace(/ë/g, 'e')
    .replace(/[^\x20-\x7E\n]/g, '')
}

export function encodeEscPosBuffer(plainTextSlip) {
  const encoder = new TextEncoder()
  const cleanText = sanitizeForEscPos(plainTextSlip)
  const lines = cleanText.split('\n')

  const chunks = []
  // ESC @ (Initialize printer)
  chunks.push(new Uint8Array([0x1b, 0x40]))
  // ESC t 0 (Code table PC437)
  chunks.push(new Uint8Array([0x1b, 0x74, 0x00]))
  // ESC a 0 (Left align)
  chunks.push(new Uint8Array([0x1b, 0x61, 0x00]))

  for (const line of lines) {
    const isHeader =
      line.includes('GALACTIC ASTROLOGY CODEX') ||
      line.includes('CELESTIAL EPHEMERIS') ||
      (line.trim().startsWith('[') && line.trim().endsWith(']'))

    if (isHeader) {
      // Bold ON
      chunks.push(new Uint8Array([0x1b, 0x45, 0x01]))
      chunks.push(encoder.encode(line + '\n'))
      // Bold OFF
      chunks.push(new Uint8Array([0x1b, 0x45, 0x00]))
    } else {
      chunks.push(encoder.encode(line + '\n'))
    }
  }

  // Feed 5 lines + Partial Cut (GS V 66 0)
  chunks.push(new Uint8Array([0x1b, 0x64, 0x05]))
  chunks.push(new Uint8Array([0x1d, 0x56, 0x42, 0x00]))

  const totalLength = chunks.reduce((acc, c) => acc + c.length, 0)
  const merged = new Uint8Array(totalLength)
  let offset = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.length
  }
  return merged
}

export async function printViaWebUsbOrSerial(plainTextSlip) {
  const payload = encodeEscPosBuffer(plainTextSlip)

  // 1. Try WebUSB first if supported
  if (typeof navigator !== 'undefined' && navigator.usb) {
    try {
      const device = await navigator.usb.requestDevice({
        filters: [
          { vendorId: 0x04b8 }, // Epson
          { vendorId: 0x0519 }, // Star Micronics
          { vendorId: 0x1d90 }, // Citizen
          { vendorId: 0x1504 }, // Bixolon
          { classCode: 7 }, // Standard USB Printer Class
        ],
      })
      await device.open()
      if (device.configuration === null) {
        await device.selectConfiguration(1)
      }
      const iface =
        device.configuration.interfaces.find((i) =>
          i.alternates.some(
            (a) => a.interfaceClass === 7 || a.endpoints.some((e) => e.direction === 'out'),
          ),
        ) || device.configuration.interfaces[0]

      await device.claimInterface(iface.interfaceNumber)
      const outEndpoint = iface.alternates[0].endpoints.find((e) => e.direction === 'out')
      if (!outEndpoint) {
        throw new Error('No bulk OUT endpoint found on USB thermal printer.')
      }
      await device.transferOut(outEndpoint.endpointNumber, payload)
      await device.close()
      return {
        ok: true,
        transport: 'WebUSB',
        deviceName: device.productName || 'USB Thermal Printer',
      }
    } catch (err) {
      if (err.name === 'NotFoundError') {
        // User cancelled WebUSB dialog or printer is serial; try WebSerial next if available
      } else {
        throw err
      }
    }
  }

  // 2. Try WebSerial (USB-Serial or Bluetooth Serial SPP POS printers)
  if (typeof navigator !== 'undefined' && navigator.serial) {
    const port = await navigator.serial.requestPort()
    await port.open({ baudRate: 19200 })
    const writer = port.writable.getWriter()
    await writer.write(payload)
    writer.releaseLock()
    await port.close()
    return { ok: true, transport: 'WebSerial', deviceName: 'Serial ESC/POS Thermal Printer' }
  }

  throw new Error(
    'WebUSB/WebSerial not available in this browser — use Chrome/Edge or standard 80mm OS Print.',
  )
}
