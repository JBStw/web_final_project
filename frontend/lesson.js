const { token, username } = getStoredUser();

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

let deletingLessonId = null;
let lastFilters = { lesson: "", teacher: "" };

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
        top.appendChild(buildOwnerActions({
            onDelete: () => openDeleteModal(item),
            deleteLabel: "刪除課程",
        }));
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

    const result = await readLessons({
        lesson: lastFilters.lesson,
        teacher: lastFilters.teacher,
    });

    if (!result || !result.res || !result.res.ok || !Array.isArray(result.data)) {
        resultCount.textContent = "0 門課程";
        setListViewState("error", getApiErrorMessage(result, "無法載入課程資料，請稍後再試。"));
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

function openAddLessonModal() {
    lessonModalTitle.textContent = "新增課程";
    lessonSaveBtn.textContent = "新增課程";
    lessonNameInput.value = "";
    teacherNameInput.value = "";
    lessonFormError.textContent = "";
    lessonFormError.classList.add("is-hidden");
    lessonModal.classList.remove("is-hidden");
    lessonNameInput.focus();
}

function closeLessonModal() {
    lessonModal.classList.add("is-hidden");
}

function openDeleteModal(item) {
    deletingLessonId = item._id;
    deleteModalMessage.textContent = `確定要刪除「${item.lesson}（${item.teacher}）」嗎？這會連同底下所有考古題與留言（包含其他人發布的內容）一併刪除，無法復原。`;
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

    const result = await createLesson(lesson, teacher);

    lessonSaveBtn.disabled = false;

    if (result && result.res && result.res.status === 401) {
        handleUnauthorized();
        return;
    }

    if (!result || !result.res || !result.res.ok) {
        lessonFormError.textContent = getApiErrorMessage(result, "新增失敗，請稍後再試。");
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

    const result = await deleteLesson(deletingLessonId);

    deleteConfirmBtn.disabled = false;

    if (result && result.res && result.res.status === 401) {
        handleUnauthorized();
        return;
    }

    if (!result || !result.res || !result.res.ok) {
        deleteModalError.textContent = getApiErrorMessage(result, "刪除失敗，請稍後再試。");
        deleteModalError.classList.remove("is-hidden");
        return;
    }

    closeDeleteModal();
    loadLessons(lastFilters);
}

async function checkBackendHealth() {
    const result = await request("/api/health");
    if (result && result.res && result.res.ok && result.data && result.data.ok === true) {
        backendStatus.textContent = "後端連線正常";
        healthDot.classList.add("is-online");
        healthDot.classList.remove("is-offline");
    } else if (result && result.res && result.res.status === 503) {
        backendStatus.textContent = (result.data && result.data.error) || "資料庫未連線";
        healthDot.classList.add("is-offline");
        healthDot.classList.remove("is-online");
    } else {
        backendStatus.textContent = result && result.timedOut ? "伺服器回應逾時" : "後端連線異常";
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
openAddLessonBtn.onclick = openAddLessonModal;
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

initAuthBar({ showGuestBanner: true, hideOnGuest: [openAddLessonBtn] });
checkBackendHealth();
loadLessons();