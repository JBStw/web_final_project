// ============ Lessons 測試函式 ============
// 依賴：API_URL、out、request(path, { method, body, token })（test.html 已有）

const getToken = () => localStorage.getItem("token");

// C：新增課程（需登入）
function createLesson(lesson, teacher) {
    return request("/api/lessons", {
        method: "POST",
        body: { lesson, teacher },
        token: getToken(),
    });
}

// R：讀取全部，可選擇帶搜尋條件
// 例：readLessons({ lesson: "資料結構" })、readLessons({ teacher: "王" })
function readLessons(filters = {}) {
    const query = new URLSearchParams(
        Object.entries(filters).filter(([, v]) => v) // 濾掉空值
    ).toString();
    return request(`/api/lessons${query ? "?" + query : ""}`);
}

// R：讀取單筆
function readLessonById(id) {
    return request(`/api/lessons/${id}`);
}

// U：更新（需登入，只有發文者能改）
// 只傳要改的欄位，例如 updateLesson(id, { teacher: "李老師" })
function updateLesson(id, changes) {
    return request(`/api/lessons/${id}`, {
        method: "PUT",
        body: changes,
        token: getToken(),
    });
}

// D：刪除（需登入，只有發文者能刪）
function deleteLesson(id) {
    return request(`/api/lessons/${id}`, {
        method: "DELETE",
        token: getToken(),
    });
}

// ============ Exams 測試函式 ============
// 依賴：API_URL、out、request(path, { method, body, token })、getToken()（前面已宣告）
// 注意：新增考古題前，對應的 lesson + teacher 必須已存在於 Lessons

// C：新增考古題（需登入）
function createExam({ year, type, lesson, teacher, content }) {
    return request("/api/exams", {
        method: "POST",
        body: { year, type, lesson, teacher, content },
        token: getToken(),
    });
}

// R：讀取列表（不含 content），可搜尋、分頁
// 例：readExams({ lesson: "資料", year: "113-1", type: "期中考", page: 1, limit: 10 })
function readExams(filters = {}) {
    const query = new URLSearchParams(
        Object.entries(filters).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/api/exams${query ? "?" + query : ""}`);
}

// R：讀取單筆（含完整 content）
function readExamById(id) {
    return request(`/api/exams/${id}`);
}

// U：更新（需登入，只有發文者能改），只傳要改的欄位
// 例：updateExam(id, { type: "期末考" })
function updateExam(id, changes) {
    return request(`/api/exams/${id}`, {
        method: "PUT",
        body: changes,
        token: getToken(),
    });
}

// D：刪除（需登入，只有發文者能刪）
function deleteExam(id) {
    return request(`/api/exams/${id}`, {
        method: "DELETE",
        token: getToken(),
    });
}

// ============ Comments 測試函式 ============
// 依賴：API_URL、out、request()、getToken()、createLesson/deleteLesson、createExam/deleteExam

// C：新增留言（需登入）
function createComment(examId, text) {
    return request("/api/comments", {
        method: "POST",
        body: { exam: examId, text },
        token: getToken(),
    });
}

// R：讀取某份考古題的留言（可分頁）
function readComments(examId, { page, limit } = {}) {
    const query = new URLSearchParams(
        Object.entries({ exam: examId, page, limit }).filter(([, v]) => v !== undefined && v !== "")
    ).toString();
    return request(`/api/comments?${query}`);
}

// R：讀取單筆留言
function readCommentById(id) {
    return request(`/api/comments/${id}`);
}

// U：修改留言（需登入，只有留言者，只能改 text）
function updateComment(id, text) {
    return request(`/api/comments/${id}`, {
        method: "PUT",
        body: { text },
        token: getToken(),
    });
}

// D：刪除留言（需登入，只有留言者）
function deleteComment(id) {
    return request(`/api/comments/${id}`, {
        method: "DELETE",
        token: getToken(),
    });
}