import { highlightHtml, inlineHtml, ipaFor } from '../lib/format'
import Icon from './Icon'
import { Html, Md } from './Md'

/** Khung kết quả sau khi trả lời: đúng/sai, từ + phiên âm + nút nghe, nghĩa, định nghĩa, câu ví dụ. */
export default function WordReveal({ word, accent, ok, say, speakingKey, children }) {
  const ipa = ipaFor(word, accent)
  const example = word.examples.find((e) => e.en)
  return (
    <section className={`explain ${ok ? 'is-ok' : 'is-bad'}`}>
      <div className="explain-head">{ok ? '🎉 Chính xác!' : '😅 Chưa đúng rồi!'}</div>
      {children}
      <div className="reveal-word">
        <button
          type="button"
          className={`speak-mini ${speakingKey === 'reveal' ? 'is-speaking' : ''}`}
          onClick={() => say(word.word, 'reveal')}
          aria-label={`Nghe ${word.word}`}
        >
          <Icon name="volume" />
        </button>
        <b>{word.word}</b>
        {ipa && <span className="ipa">{ipa}</span>}
      </div>
      <Md as="p" className="reveal-meaning" text={word.meaning} />
      {word.definition && <p className="reveal-def">{word.definition}</p>}
      {example && (
        <p className="reveal-example">
          “<Html html={highlightHtml(inlineHtml(example.en), word.word)} />”
          {example.vi && (
            <>
              {' '}
              — <Md text={example.vi} />
            </>
          )}
        </p>
      )}
    </section>
  )
}
