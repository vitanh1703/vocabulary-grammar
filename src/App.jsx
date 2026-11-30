import { useEffect } from 'react'
import BottomNav from './components/BottomNav'
import DeckPage from './components/DeckPage'
import Empty from './components/Empty'
import Flashcards from './components/Flashcards'
import GrammarTopics from './components/GrammarTopics'
import Home from './components/Home'
import Quiz from './components/Quiz'
import Review from './components/Review'
import Settings from './components/Settings'
import Toasts from './components/Toasts'
import TopBar from './components/TopBar'
import VocabTopics from './components/VocabTopics'
import WordGuess from './components/WordGuess'
import WordQuiz from './components/WordQuiz'
import { content, findVocabScope } from './lib/data'
import { STATUS } from './lib/format'
import { registerServiceWorker } from './lib/pwa'
import { navigate, useRoute } from './lib/router'
import { stopSpeaking } from './lib/speech'
import {
  dueWords,
  getStreak,
  studiedOn,
  updateSettings,
  useNow,
  useStore,
  wordsByStatus,
  wrongQuestions,
} from './lib/store'
import { useAppliedTheme } from './lib/theme'
import { toast } from './lib/toast'
import './App.css'

const NOT_FOUND = (href, label) => <Empty emoji="🔍" title="Không tìm thấy chủ đề" href={href} linkText={label} />

/** Chọn màn hình theo route. Các phiên học (session) nhận danh sách lúc bắt đầu và tự giữ lại. */
function Screen({ route, st }) {
  const { vocab, grammar } = content
  const [param] = route.params

  switch (route.name) {
    case 'home':
      return <Home />
    case 'vocab':
      return <VocabTopics />
    case 'vocab-deck': {
      // ID có thể là "all", một nhóm, một bộ thẻ hoặc một chủ đề
      const scope = findVocabScope(param)
      if (!scope) return NOT_FOUND('#/vocab', 'Về danh sách bộ thẻ')
      return <DeckPage scope={scope} />
    }
    case 'vocab-mode': {
      const scope = findVocabScope(param)
      if (!scope) return NOT_FOUND('#/vocab', 'Về danh sách bộ thẻ')
      const mode = route.params[1]
      const back = `#/vocab/${scope.id}`
      if (mode === 'flashcard') return <Flashcards title={scope.title} words={scope.words} backHref={back} />
      if (mode === 'review') {
        return (
          <Flashcards
            title={`Lặp lại · ${scope.title}`}
            words={dueWords(st, scope.words)}
            backHref={back}
            emptyText="Không có từ nào đến hạn ôn"
          />
        )
      }
      if (mode === 'guess') return <WordGuess title={scope.title} words={scope.words} backHref={back} />
      return <WordQuiz title={scope.title} words={scope.words} backHref={back} mode={mode} />
    }
    case 'grammar':
      return <GrammarTopics />
    case 'grammar-session': {
      const topic =
        param === 'all' ? { title: 'Luyện tổng hợp', questions: grammar.questions } : grammar.topics.find((t) => t.id === param)
      if (!topic) return NOT_FOUND('#/grammar', 'Về danh sách chủ đề')
      return <Quiz title={topic.title} questions={topic.questions} backHref="#/grammar" showTopic={param === 'all'} />
    }
    case 'review':
      return <Review />
    case 'review-vocab':
      return (
        <Flashcards
          title={param ? `Ôn nhóm “${STATUS[param].label}”` : 'Ôn tập từ đến hạn'}
          words={param ? wordsByStatus(st, vocab.words, param) : dueWords(st, vocab.words)}
          backHref="#/review"
          emptyText="Không có từ nào cần ôn lúc này"
        />
      )
    case 'review-grammar':
      return (
        <Quiz
          title="Làm lại câu sai"
          questions={wrongQuestions(st, grammar.questions)}
          backHref="#/review"
          showTopic
          emptyText="Không còn câu nào làm sai"
        />
      )
    case 'settings':
      return <Settings />
    default:
      return null
  }
}

function App() {
  const st = useStore()
  const now = useNow()
  const route = useRoute()
  const mode = useAppliedTheme(st.settings.theme)

  useEffect(() => {
    if (route.name === 'not-found') navigate('/home', { replace: true })
  }, [route.name])

  // Đổi màn hình: lên đầu trang, dừng đọc dở
  useEffect(() => {
    window.scrollTo(0, 0)
    stopSpeaking()
  }, [route.path])

  useEffect(() => {
    if (!import.meta.env.PROD) return
    registerServiceWorker({
      onUpdateReady: (apply) =>
        toast('Đã có phiên bản mới của ứng dụng.', { duration: 0, action: { label: 'Cập nhật', onClick: apply } }),
    })
  }, [])

  useEffect(() => {
    const onOffline = () => toast('Bạn đang offline, vẫn học bình thường nhé!')
    window.addEventListener('offline', onOffline)
    return () => window.removeEventListener('offline', onOffline)
  }, [])

  return (
    <div className={`app ${route.session ? 'is-session' : ''}`}>
      {!route.session && (
        <TopBar
          streak={getStreak(st, now)}
          studiedToday={studiedOn(st, now)}
          mode={mode}
          onToggleTheme={() => updateSettings({ theme: mode === 'dark' ? 'light' : 'dark' })}
        />
      )}

      <main className="view">
        <div key={route.path} className="page">
          <Screen route={route} st={st} />
        </div>
      </main>

      {!route.session && <BottomNav active={route.tab} reviewCount={dueWords(st, content.vocab.words, now).length} />}
      <Toasts />
    </div>
  )
}

export default App
