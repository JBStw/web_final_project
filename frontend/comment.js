const params = new URLSearchParams(location.search);
const examId = params.get("exam");

if (!examId) {
    location.replace("lesson.html");
}

const token = localStorage.getItem("token");
const username = localStorage.getItem("username");
const isGuest = localStorage.getItem("isGuest") === "true";

const userBadge = document.querySelector("#userBadge");
const userStatus = document.querySelector("#userStatus");
const logoutBtn = document.querySelector("#logoutBtn");
const logoutText = document.querySelector("#logoutText");

const backToExamsLink = document.querySelector("#backToExamsLink");
const backLinkText = document.querySelector("#backLinkText");

const loadingState = document.querySelector("#loadingState");
const errorState = document.querySelector("#errorState");
const errorStateMessage = document.querySelector("#errorStateMessage");
const retryLoadBtn = document.querySelector("#retryLoadBtn");
const contentWrapper = document.querySelector("#contentWrapper");

const examCourseBadge = document.querySelector("#examCourseBadge");
const examTitle = document.querySelector("#examTitle");
const examMeta = document.querySelector("#examMeta");
const examContent = document.querySelector("#examContent");

const commentCount = document.querySelector("#commentCount");
const commentEmptyState = document.querySelector("#commentEmptyState");
const commentList = document.querySelector("#commentList");

function initAuthBar() {
    if (token) {
        userStatus.textContent = `已登入（${username || "使用者"}）`;
        userBadge.classList.add("is-logged-in");
        logoutText.textContent = "登出";
    } else if (isGuest) {
        userStatus.textContent = "匿名瀏覽";
        logoutText.textContent = "返回登入頁";
    }

    logoutBtn.onclick = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        localStorage.removeItem("isGuest");
        window.location.replace("test_2.0.html");
    };
}

function formatDate(dateString) {
    if (!dateString) return "";
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("zh-TW", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function setViewState(state, message = "") {
    loadingState.classList.toggle("is-hidden", state !== "loading");
    errorState.classList.toggle("is-hidden", state !== "error");
    contentWrapper.classList.toggle("is-hidden", state !== "content");
    if (state === "error" && message) {
        errorStateMessage.textContent = message;
    }
}

function renderExamDetail(exam) {
    if (exam.lesson && exam.teacher) {
        const q = new URLSearchParams({ lesson: exam.lesson, teacher: exam.teacher });
        backToExamsLink.href = "exam.html?" + q.toString();
        backLinkText.textContent = `返回 ${exam.lesson}（${exam.teacher}）`;
        examCourseBadge.textContent = `${exam.lesson} · ${exam.teacher}`;
    }

    const titleText = exam.title || exam.exam_title || "未命名考古題";
    examTitle.textContent = titleText;
    document.title = `${titleText} - NTOU 考古題題庫`;

    const metaParts = [];
    if (exam.post_user || exam.author) metaParts.push(`發布者：${exam.post_user || exam.author}`);
    const dateText = formatDate(exam.createdAt);
    if (dateText) metaParts.push(dateText);
    examMeta.textContent = metaParts.join(" · ");

    examContent.textContent = exam.content || exam.text || "尚無全文內容";
}

function buildCommentCard(item) {
    const card = document.createElement("article");
    card.className = "comment-card";

    const header = document.createElement("div");
    header.className = "comment-card-header";

    const author = document.createElement("span");
    author.className = "comment-author";
    author.textContent = item.post_user || item.author || item.username || "匿名";

    const date = document.createElement("span");
    date.className = "comment-date";
    date.textContent = formatDate(item.createdAt);

    header.appendChild(author);
    if (date.textContent) header.appendChild(date);

    const body = document.createElement("p");
    body.className = "comment-body";
    body.textContent = item.content || item.text || "";

    card.appendChild(header);
    card.appendChild(body);
    return card;
}

async function loadExamAndComments() {
    if (!examId) return;

    setViewState("loading");

    if (typeof readExamById !== "function" || typeof readComments !== "function") {
        setViewState("error", "找不到 readExamById 或 readComments 函式，請先在 comment.html 引入定義它們的 API JS 檔案。");
        return;
    }

    try {
        const [examResult, commentsResult] = await Promise.all([
            readExamById(examId),
            readComments(examId),
        ]);

        const exam = examResult && examResult.data ? examResult.data : examResult;
        if (!exam) {
            setViewState("error", "找不到這筆考古題資料。");
            return;
        }

        renderExamDetail(exam);

        const comments = Array.isArray(commentsResult)
            ? commentsResult
            : Array.isArray(commentsResult && commentsResult.comments)
                ? commentsResult.comments
                : Array.isArray(commentsResult && commentsResult.data)
                    ? commentsResult.data
                    : [];

        commentCount.textContent = `${comments.length} 則`;
        commentEmptyState.classList.toggle("is-hidden", comments.length > 0);
        commentList.classList.toggle("is-hidden", comments.length === 0);
        commentList.replaceChildren(...comments.map(buildCommentCard));

        setViewState("content");
    } catch (err) {
        setViewState("error", (err && err.message) || "無法載入考古題詳情與留言，請稍後再試。");
    }
}

retryLoadBtn.onclick = loadExamAndComments;

initAuthBar();
loadExamAndComments();