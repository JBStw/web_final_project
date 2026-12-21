const API_URL = "https://web-final-project-testing-login.onrender.com";
const REQUEST_TIMEOUT_MS = 20000;

const token = localStorage.getItem("token");
const username = localStorage.getItem("username");
const isGuest = localStorage.getItem("isGuest") === "true";

const userBadge = document.querySelector("#userBadge");
const userStatus = document.querySelector("#userStatus");
const logoutBtn = document.querySelector("#logoutBtn");
const logoutText = document.querySelector("#logoutText");
const guestBanner = document.querySelector("#guestBanner");
const openAddLessonBtn = document.querySelector("#openAddLessonBtn");

const searchForm = document.querySelector("#searchForm");
const searchLessonInput = document.querySelector("#searchLesson");
const searchTeacherInput = document.querySelector("#searchTeacher");
const resetSearchBtn = document.querySelector("#resetSearchBtn");

const resultCount = document.querySelector("#resultCount");
const loadingState = document.querySelector("#loadingState");
const errorState = document.querySelector("#errorState");
const errorStateMessage = document.querySelector("#errorStateMessage");
const retryLoadBtn = document.querySelector("#retryLoadBtn");
const emptyState = document.querySelector("#emptyState");
const lessonList = document.querySelector("#lessonList");

const healthDot = document.querySelector("#healthDot");
const backendStatus = document.querySelector("#status");

const lessonModal = document.querySelector("#lessonModal");
const lessonModalTitle = document.querySelector("#lessonModalTitle");
const lessonForm = document.querySelector("#lessonForm");
const lessonNameInput = document.querySelector("#lessonNameInput");
const teacherNameInput = document.querySelector("#teacherNameInput");
const lessonFormError = document.querySelector("#lessonFormError");
const lessonCancelBtn = document.querySelector("#lessonCancelBtn");
const lessonSaveBtn = document.querySelector("#lessonSaveBtn");

const deleteModal = document.querySelector("#deleteModal");
const deleteModalMessage = document.querySelector("#deleteModalMessage");
const deleteModalError = document.querySelector("#deleteModalError");
const deleteCancelBtn = document.querySelector("#deleteCancelBtn");
const deleteConfirmBtn = document.querySelector("#deleteConfirmBtn");

let editingLessonId = null;
let deletingLessonId = null;
let lastFilters = { lesson: "", teacher: "" };

function initAuthBar() {
    if (token) {
        userStatus.textContent = `已登入（${username || "使用者"}）`;
        userBadge.classList.add("is-logged-in");
        logoutText.textContent = "登出";
    } else if (isGuest) {
        userStatus.textContent = "匿名瀏覽";
        logoutText.textContent = "返回登入頁";
        guestBanner.classList.remove("is-hidden");
        openAddLessonBtn.classList.add("is-hidden");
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

async function fetchJson(path, { method = "GET", body, auth = false, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
    const headers = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth && token) headers["Authorization"] = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const res = await fetch(`${API_URL}${path}`, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        });
        const text = await res.text();
        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                data = null;
            }
        }
        return { res, data, timedOut: false, networkError: false };
    } catch (err) {
        return {
            res: null,
            data: null,
            timedOut: err.name === "AbortError",
            networkError: err.name !== "AbortError",
            errorMessage: err.message,
        };
    } finally {
        clearTimeout(timer);
    }
}

function getRequestErrorMessage(result, fallback) {
    if (result.timedOut) return "等待伺服器回應逾時，請稍後再試。";
    if (result.networkError) return "無法連線至後端伺服器，請確認網路或伺服器狀態。";
    if (result.data && result.data.error) return result.data.error;
    return fallback;
}

function setListViewState(state, message = "") {
    loadingState.classList.toggle("is-hidden", state !== "loading");
    errorState.classList.toggle("is-hidden", state !== "error");
    emptyState.classList.toggle("is-hidden", state !== "empty");
    lessonList.classList.toggle("is-hidden", state !== "list");
    if (state === "error" && message) {
        errorStateMessage.textContent = message;
    }
}

function buildLessonCard(item) {
    const card = document.createElement("article");
    card.className = "lesson-card";
    card.dataset.id = item._id || "";
    card.dataset.lesson = item.lesson || "";
    card.dataset.teacher = item.teacher || "";
    card.dataset.postUser = item.post_user || "";

    const top = document.createElement("div");
    top.className = "lesson-card-top";

    const badge = document.createElement("span");
    badge.className = "lesson-badge";
    badge.textContent = "課程";
    top.appendChild(badge);

    if (token && username && item.post_user === username) {
        const ownerActions = document.createElement("div");
        ownerActions.className = "lesson-owner-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "icon-btn btn-edit-lesson";
        editBtn.setAttribute("aria-label", "編輯課程");
        editBtn.appendChild(createSvgIcon([
            { tag: "path", attrs: { d: "M12 20h9" } },
            { tag: "path", attrs: { d: "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" } },
        ]));
        editBtn.onclick = () => openLessonModal("edit", item);

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "icon-btn icon-btn-danger btn-delete-lesson";
        deleteBtn.setAttribute("aria-label", "刪除課程");
        deleteBtn.appendChild(createSvgIcon([
            { tag: "polyline", attrs: { points: "3 6 5 6 21 6" } },
            { tag: "path", attrs: { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" } },
            { tag: "path", attrs: { d: "M10 11v6" } },
            { tag: "path", attrs: { d: "M14 11v6" } },
            { tag: "path", attrs: { d: "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" } },
        ]));
        deleteBtn.onclick = () => openDeleteModal(item);

        ownerActions.appendChild(editBtn);
        ownerActions.appendChild(deleteBtn);
        top.appendChild(ownerActions);
    }

    const info = document.createElement("div");
    info.className = "lesson-info";

    const title = document.createElement("h3");
    title.className = "lesson-title";
    title.textContent = item.lesson || "未命名課程";

    const teacher = document.createElement("p");
    teacher.className = "lesson-teacher";
    teacher.appendChild(createSvgIcon([
        { tag: "path", attrs: { d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" } },
        { tag: "circle", attrs: { cx: "12", cy: "7", r: "4" } },
    ]));
    const teacherName = document.createElement("span");
    teacherName.textContent = item.teacher || "未標註老師";
    teacher.appendChild(teacherName);

    info.appendChild(title);
    info.appendChild(teacher);

    const meta = document.createElement("div");
    meta.className = "lesson-meta";
    const postUser = document.createElement("span");
    postUser.textContent = `建立者：${item.post_user || "未知"}`;
    const createdAt = document.createElement("span");
    createdAt.textContent = formatDate(item.createdAt);
    meta.appendChild(postUser);
    meta.appendChild(createdAt);

    const q = new URLSearchParams({ lesson: item.lesson, teacher: item.teacher });
    const viewLink = document.createElement("a");
    viewLink.className = "btn btn-primary btn-full btn-view-exams";
    viewLink.href = "exam.html?" + q.toString();
    viewLink.appendChild(createSvgIcon([
        { tag: "path", attrs: { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" } },
        { tag: "polyline", attrs: { points: "14 2 14 8 20 8" } },
        { tag: "line", attrs: { x1: "16", x2: "8", y1: "13", y2: "13" } },
        { tag: "line", attrs: { x1: "16", x2: "8", y1: "17", y2: "17" } },
    ]));
    const linkLabel = document.createElement("span");
    linkLabel.textContent = "查看考古題";
    viewLink.appendChild(linkLabel);
    viewLink.appendChild(createSvgIcon([
        { tag: "line", attrs: { x1: "5", x2: "19", y1: "12", y2: "12" } },
        { tag: "polyline", attrs: { points: "12 5 19 12 12 19" } },
    ], "icon icon-arrow"));

    card.appendChild(top);
    card.appendChild(info);
    card.appendChild(meta);
    card.appendChild(viewLink);
    return card;
}

async function loadLessons(filters = lastFilters) {
    lastFilters = {
        lesson: (filters.lesson || "").trim(),
        teacher: (filters.teacher || "").trim(),
    };

    setListViewState("loading");

    const params = new URLSearchParams();
    if (lastFilters.lesson) params.set("lesson", lastFilters.lesson);
    if (lastFilters.teacher) params.set("teacher", lastFilters.teacher);
    const query = params.toString();
    const path = query ? `/api/lessons?${query}` : "/api/lessons";

    const result = await fetchJson(path);

    if (!result.res || !result.res.ok || !Array.isArray(result.data)) {
        resultCount.textContent = "0 門課程";
        setListViewState("error", getRequestErrorMessage(result, "無法載入課程資料，請稍後再試。"));
        return;
    }

    const lessons = result.data;
    resultCount.textContent = `${lessons.length} 門課程`;

    if (lessons.length === 0) {
        setListViewState("empty");
        return;
    }

    lessonList.replaceChildren(...lessons.map(buildLessonCard));
    setListViewState("list");
}

function openLessonModal(mode, item = null) {
    editingLessonId = mode === "edit" && item ? item._id : null;
    lessonModalTitle.textContent = mode === "edit" ? "編輯課程" : "新增課程";
    lessonSaveBtn.textContent = mode === "edit" ? "儲存變更" : "儲存課程";
    lessonNameInput.value = item ? item.lesson || "" : "";
    teacherNameInput.value = item ? item.teacher || "" : "";
    lessonFormError.textContent = "";
    lessonFormError.classList.add("is-hidden");
    lessonModal.classList.remove("is-hidden");
    lessonNameInput.focus();
}

function closeLessonModal() {
    lessonModal.classList.add("is-hidden");
    editingLessonId = null;
}

function openDeleteModal(item) {
    deletingLessonId = item._id;
    deleteModalMessage.textContent = `確定要刪除「${item.lesson}（${item.teacher}）」嗎？此動作無法復原。`;
    deleteModalError.textContent = "";
    deleteModalError.classList.add("is-hidden");
    deleteModal.classList.remove("is-hidden");
    deleteCancelBtn.focus();
}

function closeDeleteModal() {
    deleteModal.classList.add("is-hidden");
    deletingLessonId = null;
}

async function handleLessonSubmit(event) {
    event.preventDefault();
    const lesson = lessonNameInput.value.trim();
    const teacher = teacherNameInput.value.trim();

    if (!lesson || !teacher) {
        lessonFormError.textContent = "課程名稱和授課老師都必填。";
        lessonFormError.classList.remove("is-hidden");
        return;
    }

    lessonSaveBtn.disabled = true;
    lessonFormError.classList.add("is-hidden");

    const path = editingLessonId ? `/api/lessons/${editingLessonId}` : "/api/lessons";
    const method = editingLessonId ? "PUT" : "POST";

    const result = await fetchJson(path, {
        method,
        body: { lesson, teacher },
        auth: true,
    });

    lessonSaveBtn.disabled = false;

    if (!result.res || !result.res.ok) {
        lessonFormError.textContent = getRequestErrorMessage(result, "儲存失敗，請稍後再試。");
        lessonFormError.classList.remove("is-hidden");
        return;
    }

    closeLessonModal();
    loadLessons(lastFilters);
}

async function handleDeleteConfirm() {
    if (!deletingLessonId) return;

    deleteConfirmBtn.disabled = true;
    deleteModalError.classList.add("is-hidden");

    const result = await fetchJson(`/api/lessons/${deletingLessonId}`, {
        method: "DELETE",
        auth: true,
    });

    deleteConfirmBtn.disabled = false;

    if (!result.res || !result.res.ok) {
        deleteModalError.textContent = getRequestErrorMessage(result, "刪除失敗，請稍後再試。");
        deleteModalError.classList.remove("is-hidden");
        return;
    }

    closeDeleteModal();
    loadLessons(lastFilters);
}

async function checkBackendHealth() {
    const result = await fetchJson("/api/health");
    if (result.res && result.res.ok && result.data && result.data.ok === true) {
        backendStatus.textContent = "後端連線正常";
        healthDot.classList.add("is-online");
        healthDot.classList.remove("is-offline");
    } else {
        backendStatus.textContent = "後端連線異常";
        healthDot.classList.add("is-offline");
        healthDot.classList.remove("is-online");
    }
}

searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadLessons({
        lesson: searchLessonInput.value,
        teacher: searchTeacherInput.value,
    });
});

resetSearchBtn.onclick = () => {
    searchLessonInput.value = "";
    searchTeacherInput.value = "";
    loadLessons({ lesson: "", teacher: "" });
};

retryLoadBtn.onclick = () => loadLessons(lastFilters);
openAddLessonBtn.onclick = () => openLessonModal("add");
lessonCancelBtn.onclick = closeLessonModal;
lessonForm.addEventListener("submit", handleLessonSubmit);
deleteCancelBtn.onclick = closeDeleteModal;
deleteConfirmBtn.onclick = handleDeleteConfirm;

lessonModal.onclick = (event) => {
    if (event.target === lessonModal) closeLessonModal();
};

deleteModal.onclick = (event) => {
    if (event.target === deleteModal) closeDeleteModal();
};

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        if (!lessonModal.classList.contains("is-hidden")) closeLessonModal();
        if (!deleteModal.classList.contains("is-hidden")) closeDeleteModal();
    }
});

initAuthBar();
checkBackendHealth();
loadLessons();