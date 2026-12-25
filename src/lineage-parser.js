export function parseLineages(markdown) {
  const normalized = String(markdown || '').replace(/\r\n?/g, '\n')
  const cleanLineageText = value => value
    ?.replace(/\*+/g, '')
    .replace(/\s+/g, ' ')
    .trim() || ''

  // Core essences from the overview table
  const essences = new Map()
  const essRe = /^\| (\d{1,2}) \| ([A-Za-z ]+) \| ([^|]+) \|$/gm
  let em
  while ((em = essRe.exec(normalized))) essences.set(em[2].trim(), em[3].trim())

  const sections = normalized.split(/^## \u2727 LINEAGE /m).slice(1)
  return sections.map((rawSec, i) => {
    const sec = rawSec.split(/^# /m)[0]
    const titleCase = s => s.trim().toLowerCase().replace(/(^|[ -])([a-z])/g, (m, p, c) => p + c.toUpperCase())
    const name = titleCase(sec.match(/^[A-Z]+:\s*([A-Z ]+)/)?.[1] || '')
    const subtitle = cleanLineageText(sec.match(/^\*([^*\n]+)\*$/m)?.[1])
    const quoteLines = [...sec.matchAll(/^> \*?([^\n]*?)\*?\s*$/gm)].map(m => m[1]).filter(Boolean)
    const starIdx = sec.indexOf('**Star Origin:**')
    const quote = quoteLines.filter((q) => {
      const pos = sec.indexOf(q)
      return starIdx < 0 || pos < starIdx
    }).join(' ').replace(/"/g, '').trim()
    const grab = label => cleanLineageText(sec.match(new RegExp(`\\*\\*${label}:\\*\\*\\s*([\\s\\S]*?)(?:\\n\\n|$)`))?.[1])
    const echoes = []
    const echoBlock = sec.split(/### \u2726 Glyph Echoes/)[1] || ''
    const rowRe = /^\| ([^|\n]+) \| \(?([\d,]+)\)? \| ([^|\n]+) \| ([^|\n]+) \|/
    let inTable = false
    for (const line of echoBlock.split('\n').slice(1)) {
      if (line.startsWith('|')) {
        inTable = true
        const rm = rowRe.exec(line)
        if (!rm) continue
        const body = cleanLineageText(rm[1])
        if (body === 'Body' || /^-+$/.test(body)) continue
        const station = cleanLineageText(rm[3])
        const seatMatch = station.match(/\.(\d{1,3})/)
        echoes.push({
          body,
          cat: rm[2].trim(),
          station,
          office: cleanLineageText(rm[4]),
          seat: seatMatch ? Number(seatMatch[1]) : null,
        })
      } else if (inTable) {
        break
      }
    }
    return {
      index: i,
      name,
      essence: essences.get(name) || '',
      subtitle,
      quote,
      starOrigin: grab('Star Origin'),
      functions: grab('Functions'),
      mantra: (grab('Ritual Mantra') || grab('Ritual Transmission Prompt')).replace(/"/g, ''),
      crystals: grab('Crystal Allies'),
      closing: grab('Closing Thought'),
      echoes,
    }
  }).filter(l => l.name)
}
