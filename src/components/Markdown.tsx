// A small Markdown subset for the trip texts (schema `MarkdownText`): **bold**, *italic* / _italic_, `code`,
// [links](https://…), lists (`- `, `* `, `1. `), paragraphs split by blank lines and line breaks.
// It builds React elements, never HTML: the text can't inject markup, and links are http(s) or mailto only.
import { type ReactNode } from 'react'
import styles from './Markdown.module.css'

const inlinePattern =
  /`([^`\n]+)`|\*\*(.+?)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)|(?<![\w*])\*(?![\s*])(.+?)(?<![\s*])\*(?!\*)|(?<![\w_])_(?![\s_])(.+?)(?<![\s_])_(?![\w_])/g

const safeUrl = (url: string) => /^(https?:\/\/|mailto:)/i.test(url)

/** The inline elements of one line of text; `links: false` keeps only the text of the links. */
function inline(text: string, links = true): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(inlinePattern)) {
    const [whole, code, bold, linkText, linkUrl, star, underscore] = match
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const key = match.index
    if (code !== undefined) nodes.push(<code key={key}>{code}</code>)
    else if (bold !== undefined) nodes.push(<strong key={key}>{inline(bold, links)}</strong>)
    else if (linkText !== undefined) {
      if (!links) nodes.push(...inline(linkText, false))
      else if (safeUrl(linkUrl)) {
        nodes.push(<a key={key} href={linkUrl} target="_blank" rel="noreferrer">{inline(linkText)}</a>)
      } else nodes.push(whole)
    } else nodes.push(<em key={key}>{inline(star ?? underscore, links)}</em>)
    last = match.index + whole.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/** Lines joined with line breaks. */
const lines = (items: string[]) =>
  items.flatMap((line, i) => (i ? [<br key={`br${i}`} />, ...inline(line)] : inline(line)))

type Block = { kind: 'p'; lines: string[] } | { kind: 'ul' | 'ol'; items: string[] }

const bullet = /^\s*[-*+]\s+(.*)$/
const numbered = /^\s*\d+[.)]\s+(.*)$/

function blocks(text: string): Block[] {
  const result: Block[] = []
  let current: Block | undefined
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const item = bullet.exec(line) ?? numbered.exec(line)
    const kind = bullet.test(line) ? 'ul' : 'ol'
    if (!line.trim()) current = undefined
    else if (item) {
      if (current?.kind !== kind) result.push((current = { kind, items: [] }))
      current.items.push(item[1])
    } else if (current?.kind === 'p') current.lines.push(line.trim())
    else if (current) current.items[current.items.length - 1] += ` ${line.trim()}` // a list item on more lines
    else result.push((current = { kind: 'p', lines: [line.trim()] }))
  }
  return result
}

interface Props {
  text: string
  className?: string
  /** One line of inline Markdown in a `<span>` (no paragraphs or lists). */
  inline?: boolean
  /** False inside a link (a card that is a link itself): the links keep only their text. */
  links?: boolean
}

/** Renders a trip text written in Markdown. */
export default function Markdown({ text, className, inline: inlineOnly = false, links = true }: Props) {
  if (inlineOnly) return <span className={className}>{inline(text, links)}</span>
  return (
    <div className={className ? `${styles.markdown} ${className}` : styles.markdown}>
      {blocks(text).map((block, i) => {
        if (block.kind === 'p') return <p key={i}>{lines(block.lines)}</p>
        const List = block.kind
        return <List key={i}>{block.items.map((item, j) => <li key={j}>{inline(item)}</li>)}</List>
      })}
    </div>
  )
}
