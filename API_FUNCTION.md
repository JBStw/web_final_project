# 前端 API 函式說明（router.js）

考古題論壇的前端呼叫手冊。共 15 個函式，分成 Lessons（課程）、Exams（考古題）、Comments（留言）三組。

## 目錄

- [共通規則](#共通規則)
- [使用前準備](#使用前準備)
- [Lessons 課程](#lessons-課程)
- [Exams 考古題](#exams-考古題)
- [Comments 留言](#comments-留言)
- [錯誤狀態碼速查](#錯誤狀態碼速查)
- [前端使用範例](#前端使用範例)
- [注意事項](#注意事項)

## 共通規則

所有函式都回傳 `{ res, data }`，連線失敗時回傳空物件 `{}`。

```js
const { res, data } = await readExams({ lesson: "資料結構" });

if (!res) {
    // 連不到後端
} else if (res.ok) {
    // 成功，資料在 data
} else {
    // 失敗：狀態碼 res.status，原因 data.error
}
```

| 用語 | 意思 |
|---|---|
| 公開 | 不用登入就能呼叫 |
| 需登入 | 函式會自動從 `localStorage` 帶 token，不用自己傳；沒登入或 token 過期（7 天）回 `401` |
| 限本人 | 只有發文者（`post_user`）能操作，其他人回 `403` |

- 失敗時後端一律回 `{ "error": "原因" }`，可以直接顯示給使用者。
- `id` 都是資料的 `_id` 字串。

## 使用前準備

`router.js` 依賴三樣東西，需要在載入它的頁面自己提供：

```js
const API_URL = "https://你的後端網址.onrender.com"; // 本機測試：http://localhost:3000

// 回傳 { res, data }；連線失敗回傳 {}
async function request(path, { method = "GET", body, token } = {}) {
    const headers = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = "Bearer " + token;
    try {
        const res = await fetch(API_URL + path, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        let data = null;
        try { data = await res.json(); } catch (e) { data = null; }
        return { res, data };
    } catch (err) {
        return {};
    }
}
```

`router.js` 內已有 `getToken()`（讀取 `localStorage` 的 `token`），不要重複宣告。

### 登入與註冊（不在 router.js 裡，需自己呼叫）

| 功能 | 呼叫 | 成功回傳 |
|---|---|---|
| 註冊 | `request("/api/register", { method: "POST", body: { username, password } })` | `201` `{ message }` |
| 登入 | `request("/api/login", { method: "POST", body: { username, password } })` | `200` `{ message, token, username }` |
| 登出 | `localStorage.removeItem("token")` 和 `localStorage.removeItem("username")` | — |

- 註冊：帳號必填，密碼至少 6 碼，帳號重複回 `409`。
- 登入成功後要把 `token` 和 `username` 存進 `localStorage`，之後需登入的函式才會帶上 token。帳號或密碼錯誤回 `401`。

## Lessons 課程

課程物件：`{ _id, lesson, teacher, post_user, createdAt }`

| 函式 | 參數 | 權限 | 成功回傳 |
|---|---|---|---|
| `createLesson(lesson, teacher)` | 課名、老師（字串，必填） | 需登入 | `201` 課程物件 |
| `readLessons(filters)` | `{ lesson?, teacher? }`，可省略 | 公開 | `200` **陣列**（沒有分頁） |
| `readLessonById(id)` | 課程 id | 公開 | `200` 課程物件 |
| `updateLesson(id, changes)` | `changes` 為 `{ lesson?, teacher? }`，只傳要改的 | 限本人 | `200` 更新後的課程 |
| `deleteLesson(id)` | 課程 id | 限本人 | `200` `{ message, id, deletedExams, deletedComments }` |

說明：

- `readLessons` 的課名、老師是**包含比對**且不分大小寫，例如 `{ teacher: "王" }` 會找到「王老師」。
- 同課名、同老師不能重複，重複新增回 `409`。只有課名或只有老師相同是允許的。
- `deleteLesson` 會**連同底下的考古題和留言一起刪除**。

```js
await createLesson("資料結構", "王老師");
await readLessons({ lesson: "資料", teacher: "王" });
await updateLesson(id, { teacher: "李老師" });
await deleteLesson(id);
```

## Exams 考古題

考古題物件：`{ _id, year, type, lesson, teacher, post_user, content, createdAt }`

| 函式 | 參數 | 權限 | 成功回傳 |
|---|---|---|---|
| `createExam(obj)` | `{ year, type, lesson, teacher, content }`，全部必填 | 需登入 | `201` 考古題物件 |
| `readExams(filters)` | `{ lesson?, teacher?, year?, type?, page?, limit? }`，可省略 | 公開 | `200` `{ total, page, limit, items }` |
| `readExamById(id)` | 考古題 id | 公開 | `200` 完整物件（**含** `content`） |
| `updateExam(id, changes)` | `{ year?, type?, lesson?, teacher?, content? }`，只傳要改的 | 限本人 | `200` 更新後的物件 |
| `deleteExam(id)` | 考古題 id | 限本人 | `200` `{ message, id, deletedComments }` |

欄位規則：

| 欄位 | 規則 |
|---|---|
| `year` | 字串，例如 `"113-1"` |
| `type` | 只能是 `"期中考"`、`"期末考"`、`"小考"`、`"其他"` |
| `lesson`、`teacher` | 必須和 Lessons 裡已存在的課程**完全一致**，否則 `400` |
| `content` | 必須是**物件或陣列**，傳字串回 `400`；內部格式自己定 |

說明：

- `readExams` 的 `lesson`、`teacher` 是包含比對；`year`、`type` 是**完全相符**。
- `limit` 預設 20、最多 100；`page` 從 1 開始。總頁數可用 `Math.ceil(total / limit)` 計算。
- 列表的 `items` **不含 `content`**，要看全文請用 `readExamById`。
- 同學期、同類型、同課、同老師重複新增回 `409`。
- `deleteExam` 會連同這份考古題的留言一起刪除。

```js
await createExam({
    year: "113-1",
    type: "期中考",
    lesson: "資料結構",
    teacher: "王老師",
    content: { questions: [{ no: 1, question: "Stack 的特性是？", options: ["FIFO", "LIFO"], answer: 1 }] },
});
await readExams({ lesson: "資料結構", year: "113-1", page: 1, limit: 10 });
await updateExam(id, { type: "期末考" });
```

## Comments 留言

留言物件：`{ _id, text, exam, post_user, createdAt }`

| 函式 | 參數 | 權限 | 成功回傳 |
|---|---|---|---|
| `createComment(examId, text)` | 考古題 id、留言文字 | 需登入 | `201` 留言物件 |
| `readComments(examId, opts)` | 考古題 id；`opts` 為 `{ page?, limit? }`，可省略 | 公開 | `200` `{ total, page, limit, items }`，新留言在前 |
| `readCommentById(id)` | 留言 id | 公開 | `200` 留言物件 |
| `updateComment(id, text)` | 留言 id、新文字 | 限本人 | `200` 更新後的留言 |
| `deleteComment(id)` | 留言 id | 限本人 | `200` `{ message, id }` |

說明：

- `text` 不能空白，最多 1000 字，否則 `400`。
- `examId` 格式錯誤回 `400`，考古題不存在回 `404`。
- 留言只能改 `text`，不能改掛在哪份考古題。
- `limit` 預設 20、最多 100。

```js
await createComment(examId, "這題答案是 B");
await readComments(examId, { page: 1, limit: 20 });
await updateComment(commentId, "更正：答案是 C");
await deleteComment(commentId);
```

## 錯誤狀態碼速查

| 狀態碼 | 意思 | 常見原因 |
|---|---|---|
| `400` | 資料有誤 | 缺必填欄位、格式錯誤、`content` 不是物件、考古題的課程不存在 |
| `401` | 未登入或登入失效 | 沒登入、token 過期或被竄改 |
| `403` | 沒有權限 | 不是發文者卻想改或刪 |
| `404` | 找不到 | id 不存在（資料已被刪除） |
| `409` | 資料重複 | 同課名同老師的課程、同條件的考古題 |
| `500` | 伺服器錯誤 | 後端或資料庫出問題，看 Render Logs |
| `503` | 資料庫未連線 | `/api/health` 回傳，檢查 `MONGODB_URI` 與 Atlas |

## 前端使用範例

```js
// 課程列表頁
const { data: lessons } = await readLessons();

// 某課的考古題列表（含分頁）
const { data } = await readExams({ lesson: "資料結構", teacher: "王老師", page: 1, limit: 10 });
// data.items 是陣列；data.total 可用來算總頁數

// 點進考古題：讀全文 + 留言
const exam = (await readExamById(id)).data;
const comments = (await readComments(id, { page: 1, limit: 20 })).data;

// 新增留言（需登入）
const r = await createComment(id, "這題答案是 B");
if (r.res?.status === 401) {
    // 導到登入頁
} else if (r.res?.ok) {
    // 重新載入留言
}
```

## 注意事項

1. **正式前端的 `request` 不要把結果印到畫面上**，那是測試頁的寫法。
2. **「改／刪」按鈕的顯示**：用 `post_user === localStorage.getItem("username")` 判斷。這只是介面顯示，真正的權限由後端擋。
3. **課程的老師或課名更新後**，底下已存在的考古題不會跟著改，會和課程對不上。前端建議不要開放修改課名和老師，或之後把關聯改成用 `lessonId`。
4. **Render 免費方案會休眠**，閒置後的第一個請求要等 30 到 60 秒，前端最好顯示載入中的提示。
5. **刪除是連動的**：刪課程會刪掉底下所有考古題和留言（包含別人發的），刪考古題會刪掉底下所有留言。前端在刪除前請加確認視窗。
6. **`token` 存在 `localStorage`**，登出只要刪掉它即可，另外記得處理 `401` 時清除舊的 token 並導向登入。