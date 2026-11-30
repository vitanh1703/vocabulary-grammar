# CLAUDE.md

Học Tiếng Anh – ứng dụng web học từ vựng (thẻ ghi nhớ + SRS) và luyện ngữ pháp (trắc nghiệm có giải thích).
Chạy 100% phía client, không backend/database, là PWA học offline, deploy lên Cloudflare Pages.
Hướng dẫn cho người dùng và người soạn bài: `README.md`. File này là ghi chú kỹ thuật khi sửa code.

## 1. Trạng thái

- Xong: trang chủ (streak, thống kê, lịch 7 ngày), thẻ từ vựng lật 3D + đánh giá Chưa nhớ/Hơi nhớ/Đã thuộc (Leitner),
  trắc nghiệm ngữ pháp có giải thích đúng/sai, ôn tập (từ đến hạn, câu làm sai, lọc theo mức nhớ), cài đặt (theme,
  giọng en-US/en-GB, tốc độ, tự phát âm, xuất/nhập/xoá tiến độ), PWA offline + thông báo cập nhật, Docker.
  Responsive: điện thoại / tablet / máy tính (sidebar).
- Từ vựng: **chưa có từ nào** — chỉ có khung 8 nhóm / 21 bộ thẻ (Thông dụng, Oxford, TOEIC, IELTS, Ôn thi học thuật,
  SAT, TOEFL, Theo chủ đề). Người dùng tự thêm từ; không tự ý thêm từ mẫu vào `data/vocab/`.
- Ngữ pháp: 10 câu mẫu (3 chủ đề).

## 2. Tech stack

React 19 + Vite 8 (rolldown), CSS thuần, oxlint, `canvas-confetti`. Không router, không state library, không UI kit.
Theo khuôn dự án mẫu `blockchain/frontend` (xem mục 10). Node 20.19+ (Cloudflare dùng `.node-version` = 22).

## 3. Lệnh

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev` | Dev server (Service Worker tắt khi dev) |
| `npm test` | `node --test` — kiểm tra parser Markdown + **toàn bộ** file trong `data/` (phải 0 cảnh báo) |
| `npm run lint` | oxlint, cấu hình `.oxlintrc.json` (cảnh báo cũng phải sửa) |
| `npm run build` | Build ra `dist/` + plugin ghi danh sách cache vào `dist/sw.js` |
| `npm run preview` | Chạy bản build — cách duy nhất để thử Service Worker/offline trên máy |

## 4. Cấu trúc

```text
data/vocab/<nhóm>/<bộ>.md            Từ vựng (Markdown): thư mục = nhóm (chỉ để sắp xếp), file = bộ thẻ
data/grammar/*.md                    Ngữ pháp. Cả hai gom lúc build (kể cả thư mục con), sắp theo đường dẫn, bỏ qua "_*.md"
public/                              manifest.json, sw.js, _headers (Cloudflare), icons/
src/main.jsx                         Điểm vào
src/App.jsx                          Khung app + chọn màn hình theo route (component Screen)
src/App.css, src/index.css           Toàn bộ giao diện (token, dark mode, màu theo mùa) / reset
src/components/                      Mỗi file một component (default export)
  Home, VocabTopics, Flashcards, GrammarTopics, Quiz, Review, Settings   màn hình
  TopBar, BottomNav, SessionHeader, TopicItem, ConfirmDialog, Empty, Toasts, Icon, Md
src/lib/
  content.js   Parser Markdown → dữ liệu (hàm thuần, dùng chung cho app, vite.config.js và test)
  data.js      import.meta.glob các file trong data/ → export `content` (tĩnh, đồng bộ)
  store.js     State + localStorage + SRS + streak + xuất/nhập; hooks useStore(), useNow()
  speech.js    Web Speech API; hooks useSpeaker(), useVoices()
  pwa.js       Đăng ký SW, cài app (beforeinstallprompt); hook usePwaState()
  router.js    Điều hướng bằng hash; hook useRoute(), navigate()
  theme.js     useAppliedTheme(): data-theme + data-seasonal-theme trên <html>
  toast.js     toast(), useToasts()
  format.js    Escape HTML, markdown nội dòng, nhãn trạng thái/từ loại, câu có chỗ trống "___"
tests/content.test.js
vite.config.js                       Plugin check-content (cảnh báo bài học) + sw-precache
Dockerfile, nginx.conf, .dockerignore
```

## 5. Kiến trúc

- **Nội dung**: `data.js` dùng `import.meta.glob(..., { query: '?raw', eager: true })` → nội dung nằm trong bundle JS,
  có sẵn khi offline. Sửa bài học = build lại (Cloudflare tự build mỗi lần push). Không fetch file `.md` lúc chạy.
- **Cây từ vựng**: `parseVocabFiles` trả về `{ categories, topics, words, byId, warnings }`. `categories[]` (nhóm, từ
  `#`) chứa `decks[]` (bộ thẻ, từ `##`) và `words` (từ không trùng của cả nhóm). `topics` = danh sách phẳng mọi bộ thẻ,
  **kể cả bộ trống** (UI hiện "Chưa có từ", không bấm được). Nhóm trùng tên giữa các file được gộp. Nhóm và bộ thẻ
  dùng chung không gian ID. Ngữ pháp vẫn phẳng (`#` bị bỏ qua, `##` = chủ đề, bộ trống bị lọc bỏ).
- **Định tuyến**: hash (`#/vocab`, `#/vocab/<deckId | categoryId | all>`, `#/grammar/<topicId | all>`,
  `#/review/vocab[/again|hard|known]`, `#/review/grammar`, `#/settings`). Danh sách route ở `ROUTES` trong `router.js`.
  Route `session: true` ẩn TopBar và BottomNav. `all` = "học tất cả" nên parser không cấp ID `all`.
  `App` đặt `key={route.path}` cho trang → đổi route là mount lại component.
- **State** (`store.js`): một object bất biến, lưu ở localStorage khoá `vg:v1`:
  `{ version, settings, vocab: {[wordId]: {status, box, due, reviews, last}}, grammar: {[qid]: {attempts, correct, everCorrect, last}}, activity: {'YYYY-MM-DD': n} }`.
  Mọi thay đổi đi qua `commit()` và tạo object mới (useSyncExternalStore cần tham chiếu mới). Selector nhận `st`
  làm tham số đầu (`statusOf(st, id)`, `dueWords(st, words, now)`…). Dữ liệu từ localStorage và file nhập đều qua
  `sanitize()`. Đổi cấu trúc state → tăng `version` và viết chuyển đổi trong `sanitize()`, đừng làm mất tiến độ cũ.
- **SRS**: `INTERVALS = [0, 1, 3, 7, 14, 30, 60]` ngày theo hộp 0..6 (`computeNext`). Chưa nhớ → hộp 0, đến hạn ngay,
  và trong phiên gặp lại một lần ở cuối. Hơi nhớ → hộp 1. Đã thuộc → +1 hộp (lần đầu đã thuộc ngay → hộp 2; ôn sớm
  khi chưa đến hạn thì giữ hộp). "Đã thuộc" trên dashboard = trạng thái gần nhất là `known`.
  "Tiến độ ngữ pháp" = số câu `everCorrect`. "Câu làm sai" = lần trả lời gần nhất sai.
- **Phiên học** (`Flashcards`, `Quiz`): chốt danh sách vào state lúc mount (`useState(words)`), không phụ thuộc prop
  về sau, vì đánh giá xong thì danh sách "đến hạn" ở component cha thay đổi.
- **ID tiến độ**: từ = `slugify(word)` (trùng từ ở nhiều bộ thẻ là bình thường, không cảnh báo, dùng chung tiến độ); câu hỏi =
  `q + FNV-1a(prompt | các đáp án)`. Sửa chữ trong câu hỏi/đáp án = câu mới, mất tiến độ câu đó. Ghi rõ điều này
  khi người dùng hỏi về sửa dữ liệu.

## 6. Quy ước code

- Giữ phong cách của `blockchain/frontend`: **không dấu chấm phẩy**, nháy đơn, thụt 2 dấu cách, dòng ~120 ký tự,
  function component + `export default`, logic dùng chung đặt trong `src/lib/`. Comment và chữ trên giao diện bằng
  tiếng Việt.
- oxlint bật các quy tắc React: **không đọc `ref.current` trong lúc render** (trình xử lý phím/sự kiện toàn cục dùng
  `useEffectEvent`), **không gọi `Date.now()` trong lúc render** (dùng `useNow()`; trong initializer của `useState` hoặc
  event handler thì được).
- HTML sinh từ nội dung Markdown chỉ được tạo qua `lib/format.js` (`inlineHtml`, `richHtml`, `promptHtml`,
  `highlightHtml` — luôn escape trước) và hiển thị qua `<Html>`/`<Md>` trong `components/Md.jsx`. Không đưa chuỗi
  chưa escape vào `dangerouslySetInnerHTML`.
- CSS: token màu khai báo trên `:root`, ghi đè ở `:root[data-theme='dark']` (đặt **sau** các khối
  `data-seasonal-theme`). Nền của phần tử nằm trực tiếp trên nền trang (đáp án, ô giải thích) phải dùng màu đặc, không
  dùng rgba, nếu không chấm trang trí của nền sẽ lộ ra ở dark mode. Vùng chạm ≥ 44px, có tính `env(safe-area-inset-*)`.
- Responsive (mobile-first, breakpoint cuối `App.css`): < 640px điện thoại (`--content-w` 480, thanh dưới);
  ≥ 640px tablet (760, danh sách và đáp án 2 cột); ≥ 900px Cài đặt 2 cột (CSS columns); ≥ 1024px máy tính —
  **sidebar dựng bằng CSS từ chính `TopBar` + `BottomNav`** (không có component sidebar riêng; `.app::before` là nền
  sidebar), lưới cho `.home` / `.review-layout` / `.settings-grid`. Màn học (`.is-session`) luôn căn giữa, không sidebar.
  Hover và `.kbd-hint` chỉ bật trong `@media (hover: hover) and (pointer: fine)`.
- Hạn chế thêm thư viện; cần gì nhỏ thì tự viết trong `src/lib/`.

## 7. Bài học Markdown

- Cú pháp đầy đủ ở README (mục "Thêm từ vựng", "Thêm câu hỏi ngữ pháp"); parser ở `src/lib/content.js`.
- Từ vựng: `# nhóm` → `## bộ thẻ` → `### từ` → `- khoá: giá trị` (`meaning` bắt buộc; khoá tiếng Việt cũng nhận qua
  `VOCAB_KEYS`). `>` ngay dưới `#` = mô tả nhóm, dưới `##` = mô tả bộ thẻ. Thiếu `#` → nhóm "Khác".
- Ngữ pháp: `### câu hỏi` → `- [x]`/`- [ ]` (đúng 1 `[x]`, ≥ 2 đáp án) → dòng thụt 2 dấu cách = ghi chú cho đáp án
  ngay trên → đoạn văn sau đó = giải thích chung (bỏ tiền tố `Giải thích:`).
- Mục sai định dạng bị bỏ qua kèm cảnh báo `file:dòng – lý do`. Cảnh báo hiện ở `npm test`, terminal dev/build và mục
  Cài đặt. Khi thêm hoặc sửa bài học: chạy `npm test`. Khi đổi parser: thêm test vào `tests/content.test.js`.
- Kiểm tra lại nội dung tiếng Anh (IPA, ngữ pháp) và tiếng Việt (dấu) trước khi thêm.

## 8. PWA / Service Worker

- `public/sw.js` có 2 dòng `BUILD_VERSION` / `PRECACHE_URLS`. Plugin `sw-precache` trong `vite.config.js` thay 2 dòng
  này sau khi build (version = hash nội dung `dist/`). **Không sửa tay** 2 dòng đó, và giữ đúng dạng
  `const BUILD_VERSION = ...` / `const PRECACHE_URLS = ...` để regex của plugin còn khớp.
- `index.html` được cache dưới địa chỉ `./`, vì Cloudflare Pages chuyển hướng `/index.html` → `/` và Chrome không
  chấp nhận phản hồi chuyển hướng cho request điều hướng.
- Chiến lược: điều hướng = mạng trước (quá 4 giây thì dùng cache); file cùng origin = cache trước; Google Fonts =
  stale-while-revalidate. Có bản mới → `pwa.js` gọi `onUpdateReady` → toast "Cập nhật" → `SKIP_WAITING` → reload.
- SW chỉ đăng ký khi `import.meta.env.PROD`. `vite.config.js` đặt `base: './'` để chạy được cả ở đường dẫn con.
- Header cache: `public/_headers` (Cloudflare) và `nginx.conf` (Docker) — sửa một chỗ thì xem lại chỗ kia.

## 9. Kiểm tra trước khi báo xong

1. `npm test` và `npm run lint` sạch, `npm run build` thành công (`[data] … 0 cảnh báo`).
2. Đổi giao diện: xem ở 390px (điện thoại), 820px (tablet), 1440px (máy tính), cả sáng lẫn tối, không được có cuộn
   ngang. Đổi SW/PWA: thử qua `npm run preview`
   (DevTools → Application → Service Workers, rồi bật Offline và tải lại).
3. Đổi Dockerfile/nginx: `docker build -t hoc-tieng-anh . && docker run -p 8080:80 hoc-tieng-anh`.

## 10. Lưu ý về repo

- `blockchain/` là **repo riêng** (có `.git` riêng), chỉ dùng làm mẫu giao diện và quy ước code (`blockchain/frontend`).
  Đã nằm trong `.gitignore`: không sửa, không commit, không copy file của nó vào repo này.
- Deploy Cloudflare Pages: build `npm run build`, output `dist`. Docker: Node 22 build (chạy cả `npm test`) → nginx.
- Không có biến môi trường, không có API, không có bí mật nào trong repo.
