import { useRef, useState } from 'react'
import { content } from '../lib/data'
import { promptInstall, usePwaState } from '../lib/pwa'
import { isSupported, useSpeaker, useVoices, voiceLabel } from '../lib/speech'
import {
  dayKey,
  exportData,
  isStorageOk,
  parseImport,
  replaceState,
  resetProgress,
  updateSettings,
  useStore,
} from '../lib/store'
import { toast } from '../lib/toast'
import ConfirmDialog from './ConfirmDialog'
import Icon from './Icon'

const SAMPLE_SENTENCE = 'Hello! Welcome to your English lesson.'
const OFFLINE_TEXT = {
  ready: '✓ Sẵn sàng',
  pending: 'Đang chuẩn bị…',
  dev: 'Tắt khi chạy dev',
  unsupported: 'Không hỗ trợ',
}

function Segmented({ options, value, onChange, label }) {
  return (
    <div className="seg mt-2" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} className={v === value ? 'is-active' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

function InstallBox({ pwa }) {
  if (pwa.standalone) return <p className="note is-ok">✓ Bạn đang dùng bản đã cài lên màn hình chính.</p>
  if (pwa.canInstall) {
    return (
      <>
        <p className="h-sub">Cài lên màn hình chính để mở nhanh như ứng dụng và học cả khi không có mạng.</p>
        <button className="btn is-primary btn-lg w-full mt-3" onClick={promptInstall}>
          <Icon name="phone" /> Cài đặt ứng dụng
        </button>
      </>
    )
  }
  if (pwa.ios) {
    return (
      <p className="h-sub">
        Trên iPhone/iPad (Safari): nhấn nút <b>Chia sẻ</b> rồi chọn <b>“Thêm vào MH chính”</b>.
      </p>
    )
  }
  return (
    <p className="h-sub">
      Mở menu trình duyệt và chọn <b>“Cài đặt ứng dụng”</b> hoặc <b>“Thêm vào màn hình chính”</b>.
    </p>
  )
}

async function downloadBackup(ios) {
  const json = JSON.stringify(exportData(), null, 2)
  const name = `tien-do-hoc-tieng-anh-${dayKey()}.json`
  const file = new File([json], name, { type: 'application/json' })
  // iOS (nhất là khi đã cài lên màn hình chính) tải file kém → dùng bảng Chia sẻ để lưu vào Tệp/Drive/Zalo
  if (ios && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Tiến độ học tiếng Anh' })
      return
    } catch (err) {
      if (err?.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  toast('Đã xuất file sao lưu.', { type: 'ok' })
}

/** Cài đặt: giao diện, phát âm, sao lưu/khôi phục tiến độ, nội dung bài học, cài đặt PWA. */
export default function Settings() {
  const st = useStore()
  const s = st.settings
  const pwa = usePwaState()
  useVoices() // vẽ lại khi danh sách giọng đọc tải xong
  const { say, speakingKey } = useSpeaker()
  const [dialog, setDialog] = useState(null) // { kind: 'import' | 'reset', data? }
  const fileRef = useRef(null)
  const supported = isSupported()
  const { vocab, grammar, warnings } = content

  async function onFileChosen(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    let data = null
    try {
      if (file.size <= 5 * 1024 * 1024) data = parseImport(JSON.parse(await file.text()))
    } catch {
      data = null
    }
    if (!data) {
      toast('File không hợp lệ. Hãy chọn file .json được xuất từ ứng dụng này.', { type: 'error', duration: 4000 })
      return
    }
    setDialog({ kind: 'import', data })
  }

  function confirmDialog() {
    if (dialog.kind === 'import') {
      replaceState(dialog.data)
      toast('Đã khôi phục tiến độ.', { type: 'ok' })
    } else {
      resetProgress()
      toast('Đã xoá toàn bộ tiến độ.', { type: 'ok' })
    }
    setDialog(null)
  }

  return (
    <>
      <header className="page-head">
        <h1 className="h-title">Cài đặt</h1>
        <p className="h-sub">Giao diện, phát âm và sao lưu tiến độ học.</p>
      </header>

      {!isStorageOk() && (
        <p className="note is-warn mt-4">
          Trình duyệt đang chặn lưu trữ (chế độ riêng tư?). Tiến độ sẽ mất khi đóng trang.
        </p>
      )}

      {/* Điện thoại: 1 cột. Máy tính: 2 cột kiểu masonry (xem .settings-grid trong App.css) */}
      <div className="settings-grid mt-4">
        <section className="sheet">
          <h2 className="section-label">Giao diện</h2>
          <Segmented
            label="Chế độ màu"
            value={s.theme}
            onChange={(theme) => updateSettings({ theme })}
            options={[
              ['light', '☀️ Sáng'],
              ['dark', '🌙 Tối'],
              ['system', '📱 Theo máy'],
            ]}
          />
        </section>

        <section className="sheet">
          <h2 className="section-label">Phát âm</h2>
          {!supported && <p className="note is-warn mt-2">Trình duyệt này không hỗ trợ đọc phát âm (Web Speech API).</p>}
          <Segmented
            label="Giọng đọc"
            value={s.accent}
            onChange={(accent) => {
              updateSettings({ accent })
              say(SAMPLE_SENTENCE, 'test')
            }}
            options={[
              ['en-US', 'Anh – Mỹ (US)'],
              ['en-GB', 'Anh – Anh (UK)'],
            ]}
          />
          <p className="voice-name mt-2">
            Giọng đọc: <span>{supported ? voiceLabel(s.accent) || 'giọng mặc định của máy' : 'không khả dụng'}</span>
          </p>
          <div className="row">
            <label htmlFor="rate" className="row-label">
              Tốc độ đọc
            </label>
            <output htmlFor="rate" className="row-value">
              {s.rate.toFixed(1)}×
            </output>
          </div>
          <input
            id="rate"
            className="range"
            type="range"
            min="0.6"
            max="1.2"
            step="0.1"
            value={s.rate}
            onChange={(e) => updateSettings({ rate: Number(e.target.value) })}
            onPointerUp={() => say(SAMPLE_SENTENCE, 'test')}
            onKeyUp={() => say(SAMPLE_SENTENCE, 'test')}
          />
          <div className="row">
            <label htmlFor="auto-speak" className="row-label">
              Tự động phát âm
              <small>Đọc từ ngay khi chuyển sang thẻ mới</small>
            </label>
            <span className="switch">
              <input
                type="checkbox"
                id="auto-speak"
                checked={s.autoSpeak}
                onChange={(e) => updateSettings({ autoSpeak: e.target.checked })}
              />
              <span />
            </span>
          </div>
          <button
            className={`btn is-ghost w-full mt-3 ${speakingKey === 'test' ? 'is-speaking' : ''}`}
            onClick={() => say(SAMPLE_SENTENCE, 'test')}
            disabled={!supported}
          >
            <Icon name="volume" /> Nghe thử
          </button>
        </section>

        <section className="sheet">
          <h2 className="section-label">Sao lưu tiến độ</h2>
          <p className="h-sub mt-1">
            Tiến độ chỉ lưu trên thiết bị này. Hãy xuất file để chuyển sang máy khác hoặc phòng khi xoá dữ liệu trình duyệt.
          </p>
          <div className="grid-2 mt-3">
            <button className="btn is-primary" onClick={() => downloadBackup(pwa.ios)}>
              <Icon name="download" /> Xuất file
            </button>
            <button className="btn is-gold" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" /> Nhập file
            </button>
          </div>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFileChosen} />
          <button className="btn is-danger-soft w-full mt-3" onClick={() => setDialog({ kind: 'reset' })}>
            <Icon name="trash" /> Xoá toàn bộ tiến độ
          </button>
        </section>

        <section className="sheet">
          <h2 className="section-label">Nội dung bài học</h2>
          <ul className="kv mt-1">
            <li>
              <span>Từ vựng</span>
              <b>
                {vocab.words.length} từ · {vocab.topics.length} bộ thẻ · {vocab.categories.length} nhóm
              </b>
            </li>
            <li>
              <span>Ngữ pháp</span>
              <b>
                {grammar.questions.length} câu · {grammar.topics.length} chủ đề
              </b>
            </li>
          </ul>
          <p className="h-sub mt-2">
            Soạn bằng Markdown trong <code>data/vocab/</code> và <code>data/grammar/</code>.
          </p>
          {warnings.length > 0 && (
            <div className="note is-warn mt-3">
              <b>{warnings.length} mục sai định dạng đã bị bỏ qua:</b>
              <ul>
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="sheet">
          <h2 className="section-label">Ứng dụng</h2>
          <div className="mt-2">
            <InstallBox pwa={pwa} />
          </div>
          <ul className="kv mt-2">
            <li>
              <span>Học offline</span>
              <b>{OFFLINE_TEXT[pwa.offline]}</b>
            </li>
            <li>
              <span>Phiên bản</span>
              <b>{__APP_VERSION__}</b>
            </li>
          </ul>
        </section>
      </div>

      {dialog?.kind === 'import' && (
        <ConfirmDialog
          title="Khôi phục tiến độ"
          message={`File chứa tiến độ của ${Object.keys(dialog.data.vocab).length} từ vựng và ${
            Object.keys(dialog.data.grammar).length
          } câu ngữ pháp.\nTiến độ hiện tại trên máy sẽ bị thay thế. Tiếp tục?`}
          okText="Khôi phục"
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'reset' && (
        <ConfirmDialog
          title="Xoá tiến độ"
          message={
            'Toàn bộ từ đã học, kết quả ngữ pháp và chuỗi ngày học sẽ bị xoá. Không thể hoàn tác.\nBạn nên xuất file sao lưu trước.'
          }
          okText="Xoá hết"
          danger
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  )
}
