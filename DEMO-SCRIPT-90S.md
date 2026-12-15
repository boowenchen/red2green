# Red2Green — 90 秒 1080p 黃金 Demo 影片分鏡與逐字旁白腳本

- **賽事**：Fireworks Ultra-Fast Buildathon（`Indie Track` · `Solo: Boowen Chen` · `Codex` · `Open-weight models only`）
- **Live 正式站**：https://red2green.pages.dev
- **Cross-Site OOPIF 沙盒**：https://red2green-sandbox.pages.dev
- **公開 Repo**：https://github.com/boowenchen/red2green
- **成片規格**：`1920×1080` · `60 fps` · `90.0 秒（1:30）黃金母帶`（相容 90s / 120s / 180s 上限）
- **合規鐵律**：
  1. 完整涵蓋官方 `/what-to-submit` 指定 **4 大章節**：`01 The problem`、`02 Your walkthrough`、`03 A working demo`、`04 Your favorite Nexus feature`。
  2. **一字不差包含強制台詞**：`"My favorite feature about Fireworks Nexus is..."`，並直接引用我們真實實測數據（`model: "auto"` → `deepseek-v4p1-flash-1017-ultrafast`、`1,586 tok/s`、`84.9%` KV Cache Hit、`$0.0086` 估算單次成本、`9.5s` 將 `async-wallet-ledger` TOCTOU 競態漏洞由 `7 RED` 打爆修至 `9/9 GREEN`、`0` 筆閉源 turn）。
  3. 嚴守 Rules §8：明確區分 **實測（Measured / Captured）** 與 **估算參考（Estimated Reference @ 65 tok/s）**，且畫面中真實執行沙盒與現場改碼，絕不做 PPT 投影片或罐頭假跑。
  4. **音畫分軌預留**：先以高品質自然英文 TTS 合成音軌與燒錄英文字幕；待 12/18 HackerSquad 交件頁公告 `presenter rules` 後，若官方規定必須真人獻聲，直接沿用完全相同的無聲 1080p 畫面與本逐字稿覆蓋 90 秒人聲即可（零畫面重剪）。

---

## 一、90 秒四段總控節奏表（總字數：223 英文字，語速 ~152 WPM ≈ 88 秒）

| 時間軸 | 官方強制章節 | 畫面核心節奏（100% 實機操作，零 PPT） | 字數 | 目標秒數 |
|---|---|---|---:|---:|
| **0:00 – 0:15** | **`01 The problem`** | **前 15 秒冷開場爆擊**：滿版 `https://red2green.pages.dev` 預選 `02 · Wallet Race` (`walletLedger.ts`)；`0:02` 直接按 **`RUN RED→GREEN`** → `0:06` 沙盒真爆 **`7 RED`（含 `2 BASELINE LOCK`）** → `0:11` 自動套用 `WeakMap` 佇列鎖 Patch 全轉 **`9/9 GREEN`**，右側同步定格 `9.5s` vs `~141s` 估算參考條 | 39 words | 15s |
| **0:15 – 0:40** | **`02 Your walkthrough`** | 報出賽道身分（Indie · Solo · Codex · Open-weight only）；5 秒乾淨終端機實拍（`nexus auto --providers fireworks`、`nexus auto --json` 零閉源 Key、`0 closed turns`）→ 切回工作台特寫中欄 **Wave 0→1 `x-session-affinity` KV Prefix Caching（`84.9%` 命中）** 與 **3-Layer 1-Test-1-Worker 隔離沙盒**、右欄開源熔斷閘 | 59 words | 25s |
| **0:40 – 1:10** | **`03 A working demo`** | **反罐頭現場實跑**：先點頂部 **`Inject Live Bug`**（展示模式瞬間切換 **`LOCAL SANDBOX`**、零 API Key 真把 `BASELINE` 打爆 RED）；再點 `Reset` 並切至 **`LIVE NEXUS (BYOK)`**，於編輯器手改或對 `walletLedger.ts` 真實串流送出 Fireworks Nexus `model: "auto"` → 特寫 SSE 即時跳動模型 ID、TTFT、TPS、`Patch Diff` 標準 Git Unified Diff 與 **`Export` 一鍵下載 `.patch` / `.test.ts`** | 69 words | 30s |
| **1:10 – 1:30** | **`04 Your favorite Nexus feature`** | 點開右上角 **`Nexus Audit`** 抽屜（特寫 `32 Open-Weight Turns` / `0 CLOSED TURNS` / `$4.42 Est. Saved`）→ 切入 **已去敏之 Fireworks Nexus Dashboard（Analytics & Savings）截圖** → `1:25` 停格在極簡瑞士工業風結尾卡（`red2green.pages.dev` ＋ `github.com/boowenchen/red2green`） | 56 words | 20s |

---

## 二、逐鏡分鏡表與全英文逐字旁白稿（Master Voiceover Script）

> **左上角章節標籤疊層（左下字幕不重疊）**：於影片右上或底部狀態條以瑞士工業風 `JetBrains Mono` 小膠囊依序顯示：`01 THE PROBLEM` → `02 WALKTHROUGH` → `03 WORKING DEMO` → `04 FAVORITE NEXUS FEATURE`。

### Segment 01 — `01 The problem`（`0:00 – 0:15`，39 words）

- **畫面動作（Playwright 自動化腳本執行）**：
  - `0:00.0`：直接滿版進入 `https://red2green.pages.dev`（`1920×1080`，深色瑞士工業示波器介面），選單已切至 **`02 · Wallet Race`**（`walletLedger.ts`，顯示含有 `await simulatedPersistenceDelay()` TOCTOU 競態視窗的程式碼）。
  - `0:01.8`：滑鼠移動並點擊右上角琥珀色主按鈕 **`RUN RED→GREEN`**。
  - `0:03.5`：中欄 `Wave 0 Primer → Wave 1 Parallel Fan-Out` 四格亮起 `deepseek-v4p1-flash-1017-ultrafast`，KV Cache 飆上 `84.9%`。
  - `0:06.0`：中欄 `Live Browser Sandbox Matrix` 爆出 **`BASELINE LOCK 2/2`** ＋ **`RED 7`**（高亮 `concurrency_1` TOCTOU Double-Spend 反例）。
  - `0:10.5`：自動套用 Structured Patch 並於真實瀏覽器沙盒重跑，狀態全轉 **`GREEN 9/9`**；右欄 `Honest Velocity Race` 清晰對比實測軌與 `ESTIMATED REFERENCE @ 65 tok/s (~140.8s)`。
- **英文逐字旁白（VO-01）**：
  > "AI writes TypeScript in three seconds, but proving it survives race conditions or bad input takes thirty minutes. At sixty-five tokens per second, a five-stage adversarial test-and-patch loop stalls past two minutes. Watch Red2Green finish it under ten seconds."

---

### Segment 02 — `02 Your walkthrough`（`0:15 – 0:40`，59 words）

- **畫面動作**：
  - `0:15.0`：切入精煉半透明終端機實拍（5 秒）：依序顯示 `nexus auto --providers fireworks`、`nexus auto --json`（確認零閉源 Provider Key）、`npm run test`（`23/23 passed`）。
  - `0:20.5`：切回 `Red2Green` 工作台，滑鼠懸停特寫：
    - 中欄上半 **Wave 0 Primer → Wave 1 3-Way Parallel Fan-Out**（共用 byte-identical System Prefix ＋ `x-session-affinity` ＋ `prompt_cache_key`）。
    - 中欄下半 **3-Layer Isolated Sandbox** 標籤（`Null-Origin · 1-Test-1-Worker` ＋ Safari Cross-Site OOPIF 後備域 `red2green-sandbox.pages.dev` ＋ `connect-src 'none'` ＋ Zero-Assertion Gate）。
    - 右欄 **Per-Turn Router & KV Waterfall** 與底部 **Open-Weight Compliance** 綠框（`claude-/gpt-/o1/o3/o4/chatgpt-/bedrock/` 閉源熔斷閘）。
- **英文逐字旁白（VO-02）**：
  > "I built Red2Green solo for the Indie Track using Codex on Fireworks Nexus—open-weight models only. Every run locks model auto and warms the prefix cache in Wave Zero before fanning out Security, Concurrency, and Invariant probes in Wave One with x-session-affinity. Each test runs in its own disposable browser Web Worker, while a client-side circuit breaker blocks closed-weight routes."

---

### Segment 03 — `03 A working demo`（`0:40 – 1:10`，69 words）

- **畫面動作（零罐頭、現場真互動）**：
  - `0:40.0`：點擊頂部紅色按鈕 **`Inject Live Bug`**（將 `ledger.balances[from] = fromBalance - amount` 翻轉為 `+ amount`）。頂部模式徽章立刻自動從 `VERIFIED TRACE` 切換為琥珀色 **`LOCAL SANDBOX`**（`SHA-256` 防穿幫守衛）。
  - `0:43.0`：按下 **`RUN RED→GREEN`** → 無需 API Key，瀏覽器真沙盒當場把 `BASELINE` 打爆成 `RED`，證明 100% 真實執行非罐頭重播。
  - `0:47.5`：點擊 `Reset` → 打開 **`Nexus Audit`** 貼入已就緒之 BYOK Key（錄影腳本使用 `type="password"` 遮蔽，**全程絕不外露明文金鑰**）→ 切入 **`LIVE NEXUS (BYOK)`** 綠燈，按下 **`RUN RED→GREEN`**（現場真串流！）。
    - *備援提示*：若錄製當下網路波動，可事先對 `walletLedger.ts` 加上一行自訂註解或實改條件後進行真實 `LIVE NEXUS (BYOK)` 錄製，保留完整真實串流與 `x-request-id`。
  - `0:56.0`：特寫右欄 `MEASURED · LIVE STREAM` 逐字飆升的 `TTFT`、`Peak TPS`、`KV Cache %` 與真實 `deepseek-v4p1-flash-1017-ultrafast` 路由。
  - `1:01.0`：切到左欄 **`Patch Diff`** 分頁，展示客戶端 `diff` 套件精算出的標準 Git Unified Diff（`WeakMap<Ledger, Promise<void>>` 佇列鎖 ＋ 金額驗證），再切至 **`Export`** 分頁展示一鍵下載 `.patch` 與 `.test.ts`。
- **英文逐字旁白（VO-03）**：
  > "Now let's prove nothing is canned. Clicking Inject Live Bug changes the source hash and triggers Local Sandbox Mode—running real assertions on mutated code with zero API calls and breaking the baseline lock. Next, with a live Nexus key in session memory, Red2Green streams real open-weight probes, catches the double-spend and negative-amount bugs, computes a standard Git unified diff, passes all nine checks, and exports patch and test files."

---

### Segment 04 — `04 Your favorite Nexus feature`（`1:10 – 1:30`，56 words）

- **畫面動作**：
  - `1:10.0`：點擊右上角 **`Nexus Audit`** 抽屜，清楚特寫 `Buildathon Sanitized Proof Snapshot`（`32 Open-Weight Turns`、`0 CLOSED TURNS`、`17,634` Cached Input Tokens、`$0.05220` Est. Cost、`Est. Saved: $4.4202`）。
  - `1:17.0`：切入 **去敏版 Fireworks Nexus Dashboard（Analytics & Savings）截圖**（已遮蔽帳單個資與金鑰，清楚呈現純開源模型清單與用量）。
  - `1:24.5`：平滑淡入 5.5 秒結尾資訊卡（黑底 `#0A0C0F` ＋ 琥珀／綠線條）：
    - `RED2GREEN · Indie Track · Open-Weight Only`
    - `Live: https://red2green.pages.dev`
    - `Code: https://github.com/boowenchen/red2green`
    - `Zero key required to test live in your browser`
- **英文逐字旁白（VO-04 — 一字不差包含官方強制台詞！）**：
  > "**My favorite feature about Fireworks Nexus is** pairing ultra-fast open-weight routing with sticky KV prefix caching. Building Red2Green, model auto hit DeepSeek V4.1 Flash at 1,586 tokens per second and 84.9 percent cache hit rate—turning an async wallet race from seven red tests to nine-for-nine green in nine and a half seconds for under a penny."

---

### 強制台詞逐字查核（Pass/Fail Gate）

- 官方原文要求：`"My favorite feature about Fireworks Nexus is..."` + concrete example from your build
- 本腳本實際句子：
  > **`My favorite feature about Fireworks Nexus is`** `pairing ultra-fast open-weight routing with sticky KV prefix caching. Building Red2Green, model auto hit DeepSeek V4.1 Flash at 1,586 tokens per second and 84.9 percent cache hit rate—turning an async wallet race from seven red tests to nine-for-nine green in nine and a half seconds for under a penny.`
- 數據核對（100% 對齊 `src/data/verified-traces.ts` 與 `src/data/build-proof.json`）：
  - Served Model：`deepseek-v4p1-flash-1017-ultrafast`（純開源，`0` 閉源 turn）
  - Peak TPS：`1,585.8 tok/s`（四捨五入 `1,586 tok/s`）
  - Peak KV Cache Hit：`84.9%`（`728 / 857` prompt tokens）
  - Test Transition：`7 RED`（外加 `2 BASELINE LOCK`）→ **`9/9 GREEN`**
  - End-to-End Wall Time：`9,538 ms`（`9.5 seconds`）
  - Estimated 5-Turn Cost：`$0.008558`（`$0.0086`，確實 under a penny `< $0.01`）

---

## 三、1080p 實機自動化錄製與後製管線參數（Executable Production Spec）

### 3.1 步驟一：Playwright 自動化 1080p 錄影參數

建議將錄影腳本放於本機暫存目錄（不提交測試 key 或巨型 `.webm`/`.mp4` 進 Git），錄製正式站 `https://red2green.pages.dev`：

```ts
// Playwright 錄影核心設定（1920x1080 滿版、無橫向捲軸）
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  colorScheme: 'dark',
  recordVideo: {
    dir: './demo-artifacts/raw-video',
    size: { width: 1920, height: 1080 },
  },
});
```

**已核對之真實 DOM 互動選擇器（對應 `src/components/*.tsx`）**：
- 切換案例至 `02 · Wallet Race`：`page.getByLabel('Select verification case').selectOption('async-wallet-ledger')`
- 觸發主執行按鈕：`page.getByRole('button', { name: /RUN RED→GREEN/i }).click()`
- 觸發防穿幫改碼：`page.getByRole('button', { name: /Inject Live Bug/i }).click()`
- 復原案例原始碼：`page.getByRole('button', { name: /^Reset$/i }).click()`
- 切換左欄分頁：
  - `page.getByRole('tab', { name: /Patch Diff/i }).click()`
  - `page.getByRole('tab', { name: /Export/i }).click()`
- 打開 `Nexus Audit` 抽屜：`page.getByRole('button', { name: /Nexus Audit/i }).click()`
- 填入 BYOK Key（`type="password"` 全程遮蔽）：
  - `page.locator('#r2g-nexus-key').fill(process.env.FIREWORKS_NEXUS_KEY!)`
  - `page.getByRole('button', { name: /Apply Settings/i }).click()`
  - `page.getByRole('button', { name: /Close Nexus Audit drawer/i }).click()`

> **安全護欄**：執行錄影腳本前，先確認已準備好去敏版 Nexus Dashboard 截圖（已塗黑帳單信箱/卡號與任何金鑰字樣）；BYOK Key 一律從環境變數注入 `#r2g-nexus-key` 密碼欄位，絕不出現於剪貼簿浮窗或螢幕上。

### 3.2 步驟二：高質感英文 TTS 旁白與精準字幕生成

**推薦方案 A（免費零延遲高自然度 — `edge-tts`）**：
- 聲線建議：`en-US-AndrewMultilingualNeural` 或 `en-US-AndrewNeural`（沉穩、清晰、工程師評審最愛節奏）
- 語速微調：`--rate="+4%"`（讓 226 字精準落在 `87–89 秒`）
- 同步輸出 `.mp3` 與 `.srt` 字幕檔：

```powershell
# 分段產生 4 段音軌與 SRT，精準對齊 0:00 / 0:15 / 0:40 / 1:10 畫面節拍
edge-tts --voice en-US-AndrewMultilingualNeural --rate="+4%" --text "<VO-01>" --write-media seg01.mp3 --write-subtitles seg01.srt
edge-tts --voice en-US-AndrewMultilingualNeural --rate="+4%" --text "<VO-02>" --write-media seg02.mp3 --write-subtitles seg02.srt
edge-tts --voice en-US-AndrewMultilingualNeural --rate="+4%" --text "<VO-03>" --write-media seg03.mp3 --write-subtitles seg03.srt
edge-tts --voice en-US-AndrewMultilingualNeural --rate="+4%" --text "<VO-04>" --write-media seg04.mp3 --write-subtitles seg04.srt
```

**推薦方案 B（若選 OpenAI TTS API）**：
- 模型：`gpt-4o-mini-tts`（`voice: "ash"` 或 `"onyx"`，`speed: 1.03`，`instructions: "Crisp, confident technical demo narrator, clear articulation of numbers and model names, zero hype."`）。

**12/18 `presenter rules` 雙軌保險**：
- 若 12/18 開放 HackerSquad 交件頁後發現新規要求真人原聲，直接由 Bowen 照上述 4 段逐字稿錄製 `human-vo.wav`（總長 88 秒），套用下方同一條 `ffmpeg` 指令覆蓋音軌即可，畫面完全不重剪。

### 3.3 步驟三：`ffmpeg` 1080p 60fps 母帶合成、響度標準化與字幕燒錄

```bash
# 1. 將 4 段音軌依目標時間點（0ms / 15000ms / 40000ms / 70000ms）精準對位混音並做廣播級響度標準化 (-16 LUFS)
ffmpeg -y \
  -i seg01.mp3 -i seg02.mp3 -i seg03.mp3 -i seg04.mp3 \
  -filter_complex "\
    [0:a]adelay=0|0[a1];\
    [1:a]adelay=15000|15000[a2];\
    [2:a]adelay=40000|40000[a3];\
    [3:a]adelay=70000|70000[a4];\
    [a1][a2][a3][a4]amix=inputs=4:duration=longest:normalize=0,\
    loudnorm=I=-16:TP=-1.5:LRA=11[aout]" \
  -map "[aout]" -ar 48000 -ac 2 -c:a pcm_s16le master_vo.wav

# 2. 合成 1920x1080 60fps H.264 母帶 + 燒錄高對比英文字幕 + 串流秒開 faststart（上限 90.0s）
ffmpeg -y \
  -i raw_capture_1080p.webm \
  -i master_vo.wav \
  -t 90.0 \
  -vf "scale=1920:1080:flags=lanczos,fps=60,subtitles=master_en.srt:force_style='FontName=Space Grotesk,FontSize=20,PrimaryColour=&H00F3F6FA,OutlineColour=&H000A0C0F,BackColour=&H990A0C0F,BorderStyle=4,Outline=1,Shadow=0,MarginV=32,Alignment=2'" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -level 4.2 \
  -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart \
  red2green-demo-90s-1080p.mp4

# 3. 交付前快速自動檢查（時長 <= 90.0s、1920x1080、含音軌）
ffprobe -v error -show_entries format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate -of json red2green-demo-90s-1080p.mp4
```

### 3.4 成片交付前 5 點終檢清單

- [ ] **總時長**：`ffprobe` 確認 `85.0s <= duration <= 90.0s`，`1920×1080`，`yuv420p`，網頁播放器秒開無黑畫面。
- [ ] **四段齊備**：畫面與旁白明確涵蓋 `01 The problem`、`02 Your walkthrough`、`03 A working demo`、`04 Your favorite Nexus feature`。
- [ ] **強制台詞逐字無誤**：重聽 `1:10–1:30` 並比對字幕，確認逐字包含 `"My favorite feature about Fireworks Nexus is..."` 並接上實測數據。
- [ ] **零密鑰外洩**：逐幀快刷 `0:45–0:55`（BYOK 輸入）與 `1:17–1:24`（Nexus Dashboard 截圖），確認 `0` 明文 API Key、`0` 帳單個資。
- [ ] **誠信標示清楚**：畫面清楚可見 `ESTIMATED REFERENCE @ 65 tok/s` 字樣，不將估算對照說成並行實測值。
