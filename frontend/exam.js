const params = new URLSearchParams(location.search);
const lesson = params.get("lesson");
const teacher = params.get("teacher");

if (!lesson || !teacher) {
    location.replace("lesson.html");
}

const token = localStorage.getItem("token");
const username = localStorage.getItem("username");
const isGuest = localStorage.getItem("isGuest") === "true";

const userBadge = document.querySelector("#userBadge");
const userStatus = document.querySelector("#userStatus");
const logoutBtn = document.querySelector("#logoutBtn");
const logoutText = document.querySelector("#logoutText");
const guestBanner = document.querySelector("#guestBanner");

const examPageTitle = document.querySelector("#examPageTitle");
const examPageSubtitle = document.querySelector("#examPageSubtitle");
const examCount = document.querySelector("#examCount");
const loadingState = document.querySelector("#loadingState");
const errorState = document.querySelector("#errorState");
const errorStateMessage = document.querySelector("#errorStateMessage");
const retryLoadBtn = document.querySelector("#retryLoadBtn");
const emptyState = document.querySelector("#emptyState");
const examList = document.querySelector("#examList");

function initAuthBar() {
    if (token) {
        userStatus.textContent = `已登入（${username || "使用者"}）`;
        userBadge.classList.add("is-logged-in");
        logoutText.textContent = "登出";
    } else if (isGuest) {
        userStatus.textContent = "匿名瀏覽";
        logoutText.textContent = "返回登入頁";
        guestBanner.classList.remove("is-hidden");
    }

    logoutBtn.onclick = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        localStorage.removeItem("isGuest");
        window.location.replace("test_2.0.html");
    };
}

function createSvgIcon(paths, className = "icon") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", className);
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    paths.forEach(({ tag, attrs }) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
        Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
        svg.appendChild(el);
    });
    return svg;
}

function formatDate(dateString) {
    if (!dateString) return "";
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("zh-TW", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function setListViewState(state, message = "") {
    loadingState.classList.toggle("is-hidden", state !== "loading");
    errorState.classList.toggle("is-hidden", state !== "error");
    emptyState.classList.toggle("is-hidden", state !== "empty");
    examList.classList.toggle("is-hidden", state !== "list");
    if (state === "error" && message) {
        errorStateMessage.textContent = message;
    }
}

function buildExamCard(item) {
    const examId = item._id || item.id || "";
    const card = document.createElement("article");
    card.className = "exam-card";

    const body = document.createElement("div");
    body.className = "exam-card-body";

    const title = document.createElement("h3");
    title.className = "exam-card-title";
    title.textContent = item.title || item.exam_title || "未命名考古題";

    const excerptText = item.content || item.text || "";
    const excerpt = document.createElement("p");
    excerpt.className = "exam-card-excerpt";
    excerpt.textContent = excerptText.length > 140 ? excerptText.slice(0, 140) + "..." : excerptText;

    const meta = document.createElement("div");
    meta.className = "exam-card-meta";
    const author = document.createElement("span");
    author.textContent = `發布者：${item.post_user || item.author || "匿名"}`;
    const date = document.createElement("span");
    date.textContent = formatDate(item.createdAt);
    meta.appendChild(author);
    if (date.textContent) meta.appendChild(date);

    body.appendChild(title);
    if (excerptText) body.appendChild(excerpt);
    body.appendChild(meta);

    const q = new URLSearchParams({ exam: examId });
    const viewLink = document.createElement("a");
    viewLink.className = "btn btn-primary btn-sm btn-view-comments";
    viewLink.href = "comment.html?" + q.toString();
    const label = document.createElement("span");
    label.textContent = "查看詳情與留言";
    viewLink.appendChild(label);
    viewLink.appendChild(createSvgIcon([
        { tag: "line", attrs: { x1: "5", x2: "19", y1: "12", y2: "12" } },
        { tag: "polyline", attrs: { points: "12 5 19 12 12 19" } },
    ]));

    card.appendChild(body);
    card.appendChild(viewLink);
    return card;
}

async function loadExams() {
    if (!lesson || !teacher) return;

    examPageTitle.textContent = lesson;
    examPageSubtitle.textContent = `授課老師：${teacher}`;
    document.title = `${lesson} - 考古題列表`;

    setListViewState("loading");

    if (typeof readExams !== "function") {
        setListViewState("error", "找不到 readExams 函式，請先在 exam.html 引入定義該函式的 API JS 檔案。");
        return;
    }

    try {
        const result = await readExams({ lesson, teacher });
        const exams = Array.isArray(result)
            ? result
            : Array.isArray(result && result.exams)
                ? result.exams
                : Array.isArray(result && result.data)
                    ? result.data
                    : [];

        examCount.textContent = `${exams.length} 筆`;

        if (exams.length === 0) {
            setListViewState("empty");
            return;
        }

        examList.replaceChildren(...exams.map(buildExamCard));
        setListViewState("list");
    } catch (err) {
        examCount.textContent = "0 筆";
        setListViewState("error", (err && err.message) || "無法取得考古題資料，請稍後再試。");
    }
}

retryLoadBtn.onclick = loadExams;

initAuthBar();
loadExams();