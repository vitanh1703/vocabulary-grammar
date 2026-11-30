import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, relative, resolve, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { parseGrammarFiles, parseVocabFiles } from './src/lib/content.js'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

const listFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? listFiles(path) : [path]
  })

/**
 * Sau khi build: ghi mã phiên bản + danh sách file cần cache offline vào dist/sw.js.
 * Mỗi lần nội dung (code hoặc bài học) đổi, sw.js đổi theo → app tự báo có bản cập nhật.
 */
function swPrecache() {
  let outDir
  return {
    name: 'sw-precache',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const swFile = join(outDir, 'sw.js')
      if (!existsSync(swFile)) return
      const files = listFiles(outDir)
        .map((f) => relative(outDir, f).split(sep).join('/'))
        .filter((f) => f !== 'sw.js' && !basename(f).startsWith('_') && !f.endsWith('.map'))
        .sort()
      const hash = createHash('sha256')
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)))
      const version = hash.digest('hex').slice(0, 12)
      // index.html được cache dưới địa chỉ "./" (Cloudflare Pages chuyển hướng /index.html → /)
      const urls = files.map((f) => (f === 'index.html' ? './' : `./${f}`))
      const code = readFileSync(swFile, 'utf8')
        .replace(/^const BUILD_VERSION = .*$/m, `const BUILD_VERSION = '${version}'`)
        .replace(/^const PRECACHE_URLS = .*$/m, `const PRECACHE_URLS = ${JSON.stringify(urls)}`)
      writeFileSync(swFile, code)
      this.info?.(`sw.js: phiên bản ${version}, cache ${urls.length} file`)
    },
  }
}

/** Kiểm tra cú pháp các file bài học Markdown khi chạy dev/build và in cảnh báo ra terminal. */
function checkContent() {
  const read = (folder) => {
    const dir = resolve('data', folder)
    if (!existsSync(dir)) return []
    return listFiles(dir)
      .map((f) => relative(dir, f).split(sep).join('/'))
      .filter((n) => n.endsWith('.md') && !basename(n).startsWith('_'))
      .sort()
      .map((n) => ({ name: `${folder}/${n}`, text: readFileSync(join(dir, n), 'utf8') }))
  }
  const report = (logger) => {
    const vocab = parseVocabFiles(read('vocab'))
    const grammar = parseGrammarFiles(read('grammar'))
    const warnings = [...vocab.warnings, ...grammar.warnings]
    for (const w of warnings) logger.warn(`[data] ${w}`)
    logger.info(
      `[data] ${vocab.categories.length} nhóm, ${vocab.topics.length} bộ thẻ, ${vocab.words.length} từ vựng, ` +
        `${grammar.questions.length} câu ngữ pháp, ${warnings.length} cảnh báo`,
    )
  }
  let logger
  return {
    name: 'check-content',
    configResolved(config) {
      logger = config.logger
    },
    buildStart() {
      report(logger)
    },
    handleHotUpdate({ file }) {
      if (file.endsWith('.md') && file.split(sep).join('/').includes('/data/')) report(logger)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), checkContent(), swPrecache()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    rolldownOptions: {
      output: {
        // Tách React ra chunk riêng: trình duyệt cache thư viện giữa các lần cập nhật bài học
        codeSplitting: {
          groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
})
