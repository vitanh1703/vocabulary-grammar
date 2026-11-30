# Học Tiếng Anh – Từ vựng & Ngữ pháp

Ứng dụng web học từ vựng bằng thẻ ghi nhớ và luyện ngữ pháp tiếng Anh có giải thích chi tiết.
Chạy 100% trên trình duyệt (không backend, không database), cài được lên màn hình chính điện thoại (PWA) và học offline.
Bài học được soạn bằng **file Markdown** trong thư mục `data/`. Giao diện responsive cho điện thoại, tablet và máy tính.

**Điện thoại**

| Trang chủ | Từ vựng (theo nhóm) | Thẻ từ vựng | Ngữ pháp |
| --- | --- | --- | --- |
| ![Trang chủ](docs/screenshots/mobile-home.png) | ![Từ vựng](docs/screenshots/mobile-vocab.png) | ![Thẻ từ vựng](docs/screenshots/mobile-flashcard.png) | ![Ngữ pháp](docs/screenshots/mobile-quiz.png) |

**Máy tính**

| Trang chủ | Từ vựng | Ngữ pháp (giao diện tối) |
| --- | --- | --- |
| ![Trang chủ](docs/screenshots/desktop-home.png) | ![Từ vựng](docs/screenshots/desktop-vocab.png) | ![Ngữ pháp](docs/screenshots/desktop-quiz-dark.png) |

## Tính năng

- **Trang chủ**: chuỗi ngày học (streak), số từ đã thuộc, % hoàn thành ngữ pháp, lịch 7 ngày gần đây, nút học tiếp.
- **Từ vựng**: chia theo cây **Nhóm → Bộ thẻ → Chủ đề** (ví dụ: Từ Vựng Thông Dụng → 1000 common English words →
  Gia đình). Mỗi nhóm / bộ thẻ / chủ đề có trang riêng với tiến độ và **5 chế độ học**:
  - **Flashcard**: thẻ lật 3D (mặt trước: từ, IPA, nút nghe; mặt sau: nghĩa, định nghĩa tiếng Anh, ví dụ). Tự đánh giá
    **Chưa nhớ / Hơi nhớ / Đã thuộc** để xếp lịch ôn kiểu Leitner (ôn lại ngay → 1 → 3 → 7 → 14 → 30 → 60 ngày).
  - **Trắc nghiệm**: xem từ tiếng Anh, chọn nghĩa đúng trong 4 đáp án.
  - **Trắc nghiệm đảo**: xem nghĩa tiếng Việt, chọn từ tiếng Anh.
  - **Đoán từ**: xem nghĩa, định nghĩa và câu ví dụ đã che từ, gõ từ tiếng Anh (có gợi ý từng chữ cái).
  - **Lặp lại**: chỉ ôn các từ đã đến hạn theo lịch.

  Trả lời sai ở trắc nghiệm hoặc đoán từ thì từ đó chuyển sang “Chưa nhớ” và vào danh sách ôn.
- **Ngữ pháp**: trắc nghiệm từng câu, thanh tiến trình, chọn xong hiện ngay đúng/sai bằng màu, kèm giải thích
  **vì sao đúng / vì sao sai** bằng tiếng Việt. Có điểm số và nút làm lại các câu sai.
- **Ôn tập**: từ đến hạn ôn, câu ngữ pháp làm sai, danh sách từ theo mức độ nhớ.
- **Phát âm**: Web Speech API, chọn giọng Anh-Mỹ (en-US) hoặc Anh-Anh (en-GB), chỉnh tốc độ, tự đọc khi sang thẻ mới.
- **Cài đặt**: giao diện Sáng/Tối/Theo máy, xuất/nhập tiến độ ra file `.json`, xoá tiến độ, nút cài ứng dụng.
- **Responsive**: điện thoại dùng thanh điều hướng dưới, nút ≥ 44px. Tablet có nội dung rộng hơn, danh sách 2 cột.
  Máy tính có sidebar bên trái, trang chủ, ôn tập và cài đặt chia nhiều cột, hiệu ứng rê chuột, gợi ý phím tắt.
  Màu nền đổi theo mùa.

## Công nghệ

- React 19 + Vite 8, CSS thuần (không UI framework), lint bằng oxlint.
- Tiến độ lưu trong `localStorage` của trình duyệt; sao lưu bằng file JSON.
- PWA: `public/manifest.json` + `public/sw.js` (Service Worker tự viết; danh sách file cần cache được plugin trong
  `vite.config.js` tự điền lúc build).
- `canvas-confetti` cho hiệu ứng hoàn thành.

## Cấu trúc thư mục

```text
/
├── index.html                 # Khung HTML, meta PWA
├── data/                      # ← BÀI HỌC (Markdown) — sửa ở đây
│   ├── vocab/<nhóm>/...       #   từ vựng: thư mục = nhóm, file = bộ thẻ (bộ lớn: thư mục, mỗi file một chủ đề)
│   └── grammar/*.md           #   câu hỏi ngữ pháp
├── public/
│   ├── manifest.json          # Cấu hình PWA (tên app, icon, màu)
│   ├── sw.js                  # Service Worker (cache offline)
│   ├── _headers               # Header HTTP cho Cloudflare Pages
│   └── icons/                 # Icon app (SVG + PNG 192/512/maskable/apple-touch)
├── src/
│   ├── main.jsx               # Điểm vào React
│   ├── App.jsx                # Điều hướng, khung app (thanh trên, thanh dưới)
│   ├── App.css / index.css    # Giao diện, hiệu ứng lật thẻ 3D, dark mode
│   ├── components/            # Màn hình & thành phần: Home, Flashcards, Quiz, Review, Settings...
│   └── lib/
│       ├── content.js         # Bộ đọc Markdown → dữ liệu
│       ├── data.js            # Gom file trong data/ lúc build
│       ├── practice.js        # Dựng câu hỏi trắc nghiệm / đoán từ
│       ├── store.js           # Trạng thái, localStorage, SRS, streak, xuất/nhập
│       ├── speech.js          # Phát âm (Web Speech API)
│       ├── pwa.js             # Đăng ký Service Worker, nút cài đặt
│       ├── theme.js, router.js, toast.js, format.js
├── tests/                     # Kiểm tra bộ đọc Markdown, toàn bộ file trong data/, câu hỏi luyện tập
├── vite.config.js
├── Dockerfile, nginx.conf     # Tự host bằng Docker (tuỳ chọn)
├── CLAUDE.md                  # Ghi chú kỹ thuật (kiến trúc, quy ước code) cho Claude Code / lập trình viên
└── README.md
```

## Chạy trên máy

Yêu cầu: Node.js 20.19+ (khuyên dùng 22) và npm.

```bash
npm install
npm run dev        # http://localhost:5173 — sửa file .md là trang tự cập nhật
```

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev` | Chạy dev server (Service Worker tắt khi dev) |
| `npm test` | Kiểm tra cú pháp toàn bộ bài học trong `data/` và bộ đọc Markdown |
| `npm run lint` | Lint bằng oxlint |
| `npm run build` | Build ra thư mục `dist/` |
| `npm run preview` | Chạy thử bản build (có Service Worker, thử được offline) |

## Thêm từ vựng

Từ vựng chia theo cây **Nhóm → Bộ thẻ → (Chủ đề) → Từ**. Repo có sẵn khung 8 nhóm / 21 bộ thẻ. Năm bộ thẻ đã có từ;
các bộ thẻ khác chưa có từ (hiện “Chưa có từ” trong app):

- **1000 common English words**: 20 chủ đề × 50 từ = 1000 từ.
- **Conversational English Vocabulary** (từ vựng giao tiếp): 10 chủ đề, 325 từ và cụm từ hay dùng khi nói chuyện
  (Ngoại hình 30, Hoạt động 30, Mua sắm 36, Thể thao 30, Thói quen 33, Ngày lễ / Kỳ nghỉ 30, Điện thoại / Di động 49,
  Cảm xúc 36, Từ chỉ số lượng 17, Thời tiết 34). Không trùng với bộ 1000 từ.
- **3000 Oxford Vocabulary A1**: 35 bài (Bài 1–35, 21–22 từ mỗi bài) = 759 từ cấp A1 của Oxford 3000, xếp theo
  bảng chữ cái. Bỏ mạo từ, đại từ, giới từ, trợ động từ, số đếm và vài biến thể trùng nghĩa (photograph, bike, TV…).
  Nhiều từ trùng với bộ 1000 từ — các mục trùng dùng chung tiến độ.
- **3000 Oxford Vocabulary A2**: 38 bài (21–22 từ mỗi bài) = 827 từ cấp A2, xếp theo bảng chữ cái, không trùng A1.
- **600 essential words for the TOEIC**: 29 bài (21–22 từ mỗi bài) = 622 từ / cụm từ công sở, kinh doanh, du lịch,
  xếp theo bảng chữ cái.

```text
data/vocab/
├── 01-thong-dung/           📗 Từ Vựng Tiếng Anh Thông Dụng
│   ├── 01-1000-common-words/        ← bộ thẻ lớn: thư mục, mỗi file một chủ đề
│   │   ├── 01-gia-dinh.md
│   │   └── … 20-co-the-nguoi.md
│   └── 02-conversational/
│       ├── 01-ngoai-hinh.md
│       └── … 10-thoi-tiet.md
├── 02-oxford/               🎓 Từ Vựng Oxford — bộ thẻ thường: mỗi file một bộ
│   ├── 01-oxford-3000-a1/           ← 01-bai-1.md … 35-bai-35.md
│   ├── 02-oxford-3000-a2/           ← 01-bai-1.md … 38-bai-38.md
│   ├── 03-oxford-3000-b1.md         (3000 B1, B2 · 5000 B2, C1: mỗi file một bộ)
│   └── …
├── 03-toeic/                💼 Từ Vựng TOEIC
│   ├── 01-600-essential-words/      ← 01-bai-1.md … 29-bai-29.md
├── 04-ielts/                🌏 Từ Vựng IELTS
├── 05-on-thi-hoc-thuat/     🏫 Từ Vựng Ôn Thi Học Thuật
├── 06-sat/                  📝 Từ Vựng SAT
├── 07-toefl/                🗽 Từ Vựng TOEFL
└── 08-theo-chu-de/          🏷️ Từ Vựng Theo Chủ Đề
```

**Thêm từ vào bộ thẻ có sẵn:** mở file của bộ đó (ví dụ `data/vocab/02-oxford/03-oxford-3000-b1.md`) và viết thêm các
khối `### từ` bên dưới. Mỗi file đã có sẵn mẫu trong khối chú thích `<!-- ... -->`.

**Thêm bộ thẻ mới:** tạo file `.md` mới trong thư mục của nhóm. **Thêm nhóm mới:** tạo thư mục mới. Không cần sửa code.

- Thư mục và file được sắp theo tên → đặt tiền tố `01-`, `02-`… để chọn thứ tự hiển thị.
- File bắt đầu bằng `_` (ví dụ `_nhap.md`) bị bỏ qua, dùng để soạn nháp.
- Nội dung trong `<!-- ... -->` bị bỏ qua.
- Tên thư mục chỉ để sắp xếp; nhóm, bộ thẻ, chủ đề được xác định bằng dòng `#`, `##`, `###` trong file. Nhiều file
  ghi cùng tên nhóm / bộ thẻ / chủ đề sẽ được gộp lại, nên mỗi file chủ đề chỉ cần lặp lại 2 dòng `#` và `##` ở đầu.

Nội dung một file bộ thẻ thường:

```markdown
# 🍜 Từ Vựng Theo Chủ Đề
> Mô tả nhóm (tuỳ chọn)

## Ẩm thực
> Mô tả bộ thẻ (tuỳ chọn, hiện dưới tên bộ thẻ)

### delicious
- ipa: /dɪˈlɪʃ.əs/
- type: adjective
- meaning: ngon
- example: This soup is delicious.
- translation: Món súp này ngon quá.

### recipe
- ipa: /ˈres.ə.pi/
- type: noun
- meaning: công thức nấu ăn
- example: Can you share the recipe?
- translation: Bạn chia sẻ công thức được không?
- note: Đừng nhầm với **receipt** (hoá đơn).
```

Nội dung một file **chủ đề** của bộ thẻ lớn (ví dụ `01-1000-common-words/01-gia-dinh.md`):

```markdown
# 📗 Từ Vựng Tiếng Anh Thông Dụng

## 1000 common English words
> 1000 từ tiếng Anh thông dụng

### 👨‍👩‍👧 Gia đình

#### parents
- ipa: /ˈperənts/
- type: noun
- meaning: cha mẹ
- definition: The mother and father of a person. The people who raise a child.
- example: My parents taught me to be kind.
```

| Dòng | Ý nghĩa |
| --- | --- |
| `# Tên nhóm` | Nhóm chứa bộ thẻ. Emoji ở đầu (🍜) là biểu tượng. Thiếu dòng này thì bộ thẻ vào nhóm “Khác”. |
| `## Tên bộ thẻ` | Bắt đầu một bộ thẻ. |
| `### Tên chủ đề` | (Tuỳ chọn) chủ đề con trong bộ thẻ — tiêu đề `###` **không có** dòng `- khoá: giá trị` bên dưới. |
| `> ...` | Mô tả, đặt ngay dưới `#`, `##` hoặc `###` chủ đề. |
| `### từ` hoặc `#### từ` | Bắt đầu một từ (khối tiêu đề có các dòng `- khoá: giá trị`). Trong chủ đề nên dùng `####` cho dễ đọc. |
| `- meaning:` | Nghĩa tiếng Việt — **bắt buộc** (thiếu thì từ bị bỏ qua). |
| `- ipa:` | Phiên âm (giọng Mỹ). Có hay không có dấu `/…/` đều được. |
| `- ipa-uk:` | Phiên âm giọng Anh (tuỳ chọn) — hiện khi chọn giọng Anh-Anh. |
| `- type:` | Từ loại: `noun`, `verb`, `adjective`, `adverb`, `phrase`… (viết tắt `n`, `v`, `adj` hoặc tiếng Việt `Danh từ`, `Tính từ`, `Cụm từ` cũng được; nhiều loại: `noun, verb`). |
| `- definition:` | Định nghĩa tiếng Anh (tuỳ chọn) — hiện ở mặt sau thẻ và dùng làm gợi ý khi đoán từ. |
| `- example:` / `- translation:` | Câu ví dụ và câu dịch ngay sau nó. Lặp lại cặp này để có nhiều ví dụ. |
| `- note:` | Ghi chú / mẹo nhớ (tuỳ chọn). |

- Khoá viết tiếng Việt cũng được: `nghĩa` / `bản dịch`, `định nghĩa`, `phiên âm`, `loại từ`, `ví dụ`, `dịch`, `ghi chú`.
- Trong nghĩa, ví dụ, ghi chú có thể dùng `**đậm**`, `*nghiêng*`.
- Tiến độ học gắn với chính từ (`### delicious`). Đổi cách viết từ thì từ đó được tính là từ mới. Chuyển từ sang bộ
  thẻ khác không mất tiến độ. Cùng một từ có mặt ở nhiều bộ thẻ (ví dụ vừa ở Oxford A1 vừa ở 1000 từ thông dụng) là
  bình thường: các mục đó dùng chung tiến độ, thuộc ở bộ này thì bộ kia cũng tính là đã thuộc.

## Thêm câu hỏi ngữ pháp

Mỗi file trong `data/grammar/` chứa một hoặc nhiều chủ đề, quy tắc đặt tên file giống phần từ vựng.

```markdown
## ⏳ Thì tương lai
> will, be going to

### Look at those clouds! It ___ rain.
- [ ] will
  - "will" dùng cho dự đoán không có căn cứ hoặc quyết định tức thời.
- [x] is going to
- [ ] rains
  - Hiện tại đơn không dùng cho dự đoán.

Giải thích: Có **dấu hiệu rõ ràng** ở hiện tại (mây đen) → dùng **be going to**.
- Cấu trúc: S + am / is / are + going to + V
```

| Dòng | Ý nghĩa |
| --- | --- |
| `## Tên chủ đề` / `> ...` | Như phần từ vựng. |
| `### Câu hỏi` | Nội dung câu hỏi. Các dòng ngay sau (trước đáp án) được nối vào câu hỏi. |
| `___` | Chỗ trống (từ 2 dấu `_` trở lên). Nếu câu có đúng 1 chỗ trống, đáp án đúng được điền vào sau khi trả lời và có nút “Nghe cả câu”. |
| `- [x] ...` | Đáp án đúng — **mỗi câu đúng 1 đáp án**. |
| `- [ ] ...` | Đáp án sai (tổng cộng ít nhất 2 đáp án). |
| `  - ...` (thụt 2 dấu cách) | Giải thích riêng cho đáp án ngay trên: vì sao sai (hoặc vì sao đúng). |
| Đoạn văn sau các đáp án | Lời giải thích chung. Chữ `Giải thích:` ở đầu sẽ được bỏ đi; dùng được `- gạch đầu dòng` và `**đậm**`. |

- Đáp án hiển thị theo đúng thứ tự trong file.
- Tiến độ của câu hỏi gắn với nội dung câu hỏi + đáp án. Sửa nội dung thì câu đó được tính là câu mới.

### Kiểm tra trước khi đẩy lên

```bash
npm test
```

Lệnh báo chính xác file và số dòng sai định dạng, ví dụ:
`grammar/04-tuong-lai.md:12 – câu "Look at those clouds!…" phải có đúng 1 đáp án "- [x]" (đang có 0) nên bị bỏ qua.`
Cảnh báo cũng hiện trong terminal khi chạy `npm run dev` / `npm run build` và trong mục **Cài đặt → Nội dung bài học**.

## Triển khai lên Cloudflare Pages

1. Đẩy code lên GitHub.
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → chọn repo.
3. Cấu hình build:
   - Framework preset: `Vite` (hoặc `None`)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Phiên bản Node lấy từ file `.node-version` (22).
4. **Save and Deploy**.

Từ đó mỗi lần push (ví dụ thêm file bài học), Cloudflare tự build lại. Người dùng đang mở app sẽ thấy thông báo
**“Đã có phiên bản mới”**, bấm **Cập nhật** là có nội dung mới. Header cache cho Cloudflare nằm trong `public/_headers`.

## Chạy bằng Docker (tự host, tuỳ chọn)

```bash
docker build -t hoc-tieng-anh .
docker run -d -p 8080:80 --name hoc-tieng-anh hoc-tieng-anh
# mở http://localhost:8080
```

Dockerfile build qua 2 bước: Node 22 chạy `npm test` + `npm run build`, sau đó nginx phục vụ thư mục `dist/` theo
`nginx.conf` (gzip, `sw.js`/`index.html` không cache, file trong `assets/` cache lâu dài).
Không cần biến môi trường. Lưu ý: Service Worker chỉ chạy trên HTTPS hoặc `localhost`.

## Cài lên điện thoại & học offline

- **Android (Chrome)**: mục **Cài đặt → Ứng dụng → Cài đặt ứng dụng**, hoặc menu ⋮ → *Cài đặt ứng dụng*.
- **iPhone/iPad (Safari)**: nút **Chia sẻ** → **Thêm vào MH chính**.

Sau lần mở đầu tiên (có mạng), toàn bộ app và bài học được lưu lại để dùng offline. Phát âm offline dùng giọng đọc
có sẵn trên máy (chất lượng tuỳ thiết bị).

## Sao lưu tiến độ

Tiến độ chỉ nằm trên thiết bị đang dùng. Vào **Cài đặt → Sao lưu tiến độ**:

- **Xuất file**: tải về `tien-do-hoc-tieng-anh-YYYY-MM-DD.json` (trên iPhone mở bảng Chia sẻ để lưu vào Tệp/Drive).
- **Nhập file**: chọn file đã xuất để khôi phục (thay thế tiến độ hiện tại, có hỏi xác nhận).

Safari trên iPhone có thể xoá dữ liệu của trang web không mở trong 7 ngày nếu chưa cài lên màn hình chính.
Hãy cài app hoặc xuất file sao lưu định kỳ.

## Phím tắt (máy tính)

| Màn hình | Phím |
| --- | --- |
| Thẻ từ vựng | `Space`/`Enter` lật thẻ · `1` Chưa nhớ · `2` Hơi nhớ · `3` Đã thuộc · `S` nghe phát âm |
| Ngữ pháp, trắc nghiệm từ vựng | `1`–`4` hoặc `A`–`D` chọn đáp án · `Enter` câu tiếp theo · `S` nghe từ (trắc nghiệm từ vựng) |
| Đoán từ | `Enter` kiểm tra, rồi `Enter` sang câu tiếp theo |
