/**
 * Gom mọi file Markdown trong data/vocab và data/grammar (kể cả thư mục con) lúc build (Vite import.meta.glob).
 * Thêm bộ thẻ/chủ đề = thêm file .md mới, không cần sửa code. File bắt đầu bằng "_" bị bỏ qua (dùng làm nháp).
 * File được sắp xếp theo đường dẫn: đặt tiền tố 01-, 02-... cho thư mục và file để điều khiển thứ tự hiển thị.
 */
import { parseGrammarFiles, parseVocabFiles } from './content'

const vocabRaw = import.meta.glob(['/data/vocab/**/*.md', '!/data/vocab/**/_*.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const grammarRaw = import.meta.glob(['/data/grammar/**/*.md', '!/data/grammar/**/_*.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

const toFiles = (map, folder) =>
  Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, text]) => ({ name: `${folder}/${path.split(`/data/${folder}/`).pop()}`, text }))

const vocab = parseVocabFiles(toFiles(vocabRaw, 'vocab'))
const grammar = parseGrammarFiles(toFiles(grammarRaw, 'grammar'))
const warnings = [...vocab.warnings, ...grammar.warnings]

if (warnings.length) console.warn(`[Nội dung] ${warnings.length} mục sai định dạng:\n${warnings.join('\n')}`)

export const content = { vocab, grammar, warnings }

/**
 * Phạm vi học theo ID trong URL: "all", một nhóm, một bộ thẻ hoặc một chủ đề.
 * @returns {{id, kind, icon, title, description, words, children, childLabel, backHref} | null}
 */
export function findVocabScope(id) {
  if (id === 'all') {
    return {
      id,
      kind: 'all',
      icon: '🌟',
      title: 'Tất cả từ vựng',
      description: 'Học lần lượt mọi bộ thẻ',
      words: vocab.words,
      children: [],
      childLabel: '',
      backHref: '#/vocab',
    }
  }
  const node = vocab.nodes.get(id)
  if (!node) return null
  const { kind, item, parent } = node
  const children = kind === 'category' ? item.decks : kind === 'deck' ? item.subtopics : []
  return {
    ...item,
    kind,
    children,
    childLabel: kind === 'category' ? 'Bộ thẻ trong nhóm' : 'Danh sách chủ đề',
    icon: item.icon || parent?.icon || '',
    backHref: kind === 'subtopic' ? `#/vocab/${parent.id}` : '#/vocab',
    parentTitle: parent?.title || '',
  }
}
