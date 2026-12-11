/**
 * Feed posts are plain text: no HTML is stored or rendered, so markup in a post shows as text
 * and can't run (CLAUDE.md §7.4). This splits a body into paragraphs and finds web links;
 * only http(s) addresses become links.
 */
export type Segment = { kind: 'text'; text: string } | { kind: 'link'; text: string; href: string }

const URL_START = ['https://', 'http://', 'www.']
const TRAILING = new Set(['.', ',', ';', ':', '!', '?', ')', ']', '"', '’', '”'])

function safeHref(raw: string): string | null {
  const candidate = raw.startsWith('www.') ? `https://${raw}` : raw
  try {
    const url = new URL(candidate)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/** One line of text → text and link segments. */
export function linkify(line: string): Segment[] {
  const out: Segment[] = []
  for (const word of line.split(' ')) {
    const lower = word.toLowerCase()
    let core = word
    let tail = ''
    while (core.length > 0 && TRAILING.has(core.slice(-1))) {
      tail = core.slice(-1) + tail
      core = core.slice(0, -1)
    }
    const href = URL_START.some((p) => lower.startsWith(p)) ? safeHref(core) : null
    const pieces: Segment[] = href
      ? [
          { kind: 'link', text: core, href },
          ...(tail ? [{ kind: 'text' as const, text: tail }] : []),
        ]
      : [{ kind: 'text', text: word }]
    if (out.length > 0) pieces.unshift({ kind: 'text', text: ' ' })
    for (const piece of pieces) {
      const last = out.at(-1)
      if (piece.kind === 'text' && last?.kind === 'text') last.text += piece.text
      else out.push(piece)
    }
  }
  return out
}

/** Paragraphs split on blank lines; single line breaks stay inside a paragraph. */
export function paragraphs(body: string): string[][] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.split('\n').map((l) => l.trim()))
    .filter((lines) => lines.some((l) => l !== ''))
}
