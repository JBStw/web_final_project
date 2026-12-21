const EXAM_LIMIT = 10;
const EXAM_TYPES = ["期中考", "期末考", "小考", "其他"];
const DEFAULT_EXAM_TEMPLATE = JSON.stringify({
    questions: [
        {
            no: 1,
            question: "請填寫題目內容",
            options: ["選項 A", "選項 B"],
            answer: 0,
        },
    ],
}, null, 2);

const params = new URLSearchParams(location.search);
const lesson = params.get("lesson");
const teacher = params.get("teacher");

if (!lesson || !teacher) {
    location.replace("lesson.html");
}

const { token, username } = getStoredUser();

const openAddExamBtn = document.querySelector("#openAddExamBtn");
const examPageTitle = document.querySelector("#examPageTitle");
const examPageSubtitle = document.querySelector("#examPageSubtitle");
const examCount = document.querySelector("#examCount");

const filterForm = document.querySelector("#filterForm");
const filterYearInput = document.querySelector("#filterYear");
const filterTypeInput = document.querySelector("#filterType");
const resetFilterBtn = document.querySelector("#resetFilterBtn");

const loadingState = document.querySelector("#loadingState");
const errorState = document.querySelector("#errorState");
const errorStateMessage = document.querySelector("#errorStateMessage");
const retryLoadBtn = document.querySelector("#retryLoadBtn");
const emptyState = document.querySelector("#emptyState");
const examList = document.querySelector("#examList");

const pagination = document.querySelector("#pagination");
const prevPageBtn = document.querySelector("#prevPageBtn");
const pageInfo = document.querySelector("#pageInfo");
const nextPageBtn = document.querySelector("#nextPageBtn");

const examModal = document.querySelector("#examModal");
const examModalTitle = document.querySelector("#examModalTitle");
const examForm = document.querySelector("#examForm");
const examYearInput = document.querySelector("#examYearInput");
const examTypeInput = document.querySelector("#examTypeInput");
const examContentInput = document.querySelector("#examContentInput");
const examFormError = document.querySelector("#examFormError");
const examCancelBtn = document.querySelector("#examCancelBtn");
const examSaveBtn = document.querySelector("#examSaveBtn");

const deleteExamModal = document.querySelector("#deleteExamModal");
const deleteExamModalMessage = document.querySelector("#deleteExamModalMessage");
const deleteExamModalError = document.querySelector("#deleteExamModalError");
const deleteExamCancelBtn = document.querySelector("#deleteExamCancelBtn");
const deleteExamConfirmBtn = document.querySelector("#deleteExamConfirmBtn");

let currentPage = 1;
let totalPages = 1;
let lastItemCount = 0;
let lastFilters = { year: "", type: "" };
let editingExamId = null;
let deletingExamId = null;

function setListViewState(state, message = "") {
    loadingState.classList.toggle("is-hidden", state !== "loading");
    errorState.classList.toggle("is-hidden", state !== "error");
    emptyState.classList.toggle("is-hidden", state !== "empty");
    examList.classList.toggle("is-hidden", state !== "list");
    if (state !== "list") {
        pagination.classList.add("is-hidden");
    }
    if (state === "error" && message) {
        errorStateMessage.textContent = message;
    }
}

function buildExamCard(item) {
    const examId = item._id || "";
    const card = document.createElement("article");
    card.className = "exam-card";

    const body = document.createElement("div");
    body.className = "exam-card-body";

    const headerRow = document.createElement("div");
    headerRow.className = "exam-card-top";

    const badge = document.createElement("span");
    badge.className = "lesson-badge";
    badge.textContent = item.type || "考試";
    headerRow.appendChild(badge);

    if (token && username && item.post_user === username) {
        headerRow.appendChild(buildOwnerActions({
            onEdit: () => openEditExamModal(item),
            onDelete: () => openDeleteExamModal(item),
            editLabel: "編輯考古題",
            deleteLabel: "刪除考古題",
        }));
    }

    const title = document.createElement("h3");
    title.className = "exam-card-title";
    title.textContent = `${item.year || "未知學期"} ${item.type || "考古題"}`;

    const meta = document.createElement("div");
    meta.className = "exam-card-meta";
    const author = document.createElement("span");
    author.textContent = `發布者：${item.post_user || "匿名"}`;
    const date = document.createElement("span");
    date.textContent = formatDate(item.createdAt);
    meta.appendChild(author);
    if (date.textContent) meta.appendChild(date);

    body.appendChild(headerRow);
    body.appendChild(title);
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

async function loadExams(page = currentPage) {
    if (!lesson || !teacher) return;

    currentPage = Math.max(1, page);
    examPageTitle.textContent = lesson;
    examPageSubtitle.textContent = `授課老師：${teacher}`;
    document.title = `${lesson} - 考古題列表`;

    setListViewState("loading");

    const result = await readExams({
        lesson,
        teacher,
        year: lastFilters.year,
        type: lastFilters.type,
        page: currentPage,
        limit: EXAM_LIMIT,
    });

    if (!result || !result.res || !result.res.ok || !result.data || !Array.isArray(result.data.items)) {
        examCount.textContent = "0 筆";
        setListViewState("error", getApiErrorMessage(result, "無法取得考古題資料，請稍後再試。"));
        return;
    }

    const total = Number(result.data.total) || 0;
    const limit = Number(result.data.limit) || EXAM_LIMIT;
    const items = result.data.items;
    lastItemCount = items.length;
    totalPages = Math.max(1, Math.ceil(total / limit));

    examCount.textContent = `${total} 筆`;

    if (items.length === 0) {
        setListViewState("empty");
        return;
    }

    examList.replaceChildren(...items.map(buildExamCard));
    setListViewState("list");

    pagination.classList.toggle("is-hidden", totalPages <= 1);
    pageInfo.textContent = `第 ${currentPage} / ${totalPages} 頁（共 ${total} 筆）`;
    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;
}

function openAddExamModal() {
    editingExamId = null;
    examModalTitle.textContent = "新增考古題";
    examSaveBtn.textContent = "新增考古題";
    examSaveBtn.disabled = false;
    examYearInput.value = "";
    examTypeInput.value = "期中考";
    examContentInput.value = DEFAULT_EXAM_TEMPLATE;
    examContentInput.disabled = false;
    examFormError.textContent = "";
    examFormError.classList.add("is-hidden");
    examModal.classList.remove("is-hidden");
    examYearInput.focus();
}

async function openEditExamModal(item) {
    editingExamId = item._id;
    examModalTitle.textContent = "編輯考古題";
    examSaveBtn.textContent = "儲存變更";
    examSaveBtn.disabled = true;
    examYearInput.value = item.year || "";
    examTypeInput.value = EXAM_TYPES.includes(item.type) ? item.type : "其他";
    examContentInput.value = "正在讀取完整題目內容...";
    examContentInput.disabled = true;
    examFormError.textContent = "";
    examFormError.classList.add("is-hidden");
    examModal.classList.remove("is-hidden");

    const result = await readExamById(item._id);
    if (!result || !result.res || !result.res.ok || !result.data) {
        examContentInput.value = "";
        examFormError.textContent = getApiErrorMessage(result, "無法讀取完整題目內容，請關閉後重試。");
        examFormError.classList.remove("is-hidden");
        return;
    }

    if (editingExamId !== item._id) return;

    examYearInput.value = result.data.year || "";
    examTypeInput.value = EXAM_TYPES.includes(result.data.type) ? result.data.type : "其他";
    examContentInput.value = JSON.stringify(result.data.content, null, 2);
    examContentInput.disabled = false;
    examSaveBtn.disabled = false;
    examYearInput.focus();
}

function closeExamModal() {
    examModal.classList.add("is-hidden");
    editingExamId = null;
}

function openDeleteExamModal(item) {
    deletingExamId = item._id;
    deleteExamModalMessage.textContent = `確定要刪除「${item.year} ${item.type}」嗎？這會連同底下所有留言一併刪除，無法復原。`;
    deleteExamModalError.textContent = "";
    deleteExamModalError.classList.add("is-hidden");
    deleteExamModal.classList.remove("is-hidden");
    deleteExamCancelBtn.focus();
}

function closeDeleteExamModal() {
    deleteExamModal.classList.add("is-hidden");
    deletingExamId = null;
}

async function handleExamSubmit(event) {
    event.preventDefault();
    const year = examYearInput.value.trim();
    const type = examTypeInput.value;
    const contentRaw = examContentInput.value.trim();

    if (!year || !EXAM_TYPES.includes(type)) {
        examFormError.textContent = "請填寫學期並選擇有效的考試類型。";
        examFormError.classList.remove("is-hidden");
        return;
    }

    let parsedContent;
    try {
        parsedContent = JSON.parse(contentRaw);
    } catch {
        examFormError.textContent = "試題內容不是合法的 JSON 格式，請檢查引號、逗號與括號。";
        examFormError.classList.remove("is-hidden");
        return;
    }

    if (parsedContent === null || typeof parsedContent !== "object") {
        examFormError.textContent = "試題內容必須是 JSON 物件（{...}）或陣列（[...]）。";
        examFormError.classList.remove("is-hidden");
        return;
    }

    examSaveBtn.disabled = true;
    examFormError.classList.add("is-hidden");

    const result = editingExamId
        ? await updateExam(editingExamId, { year, type, content: parsedContent })
        : await createExam({ year, type, lesson, teacher, content: parsedContent });

    examSaveBtn.disabled = false;

    if (result && result.res && result.res.status === 401) {
        handleUnauthorized();
        return;
    }

    if (!result || !result.res || !result.res.ok) {
        examFormError.textContent = getApiErrorMessage(result, "儲存失敗，請稍後再試。");
        examFormError.classList.remove("is-hidden");
        return;
    }

    const nextPage = editingExamId ? currentPage : 1;
    closeExamModal();
    loadExams(nextPage);
}

async function handleDeleteExamConfirm() {
    if (!deletingExamId) return;

    deleteExamConfirmBtn.disabled = true;
    deleteExamModalError.classList.add("is-hidden");

    const result = await deleteExam(deletingExamId);

    deleteExamConfirmBtn.disabled = false;

    if (result && result.res && result.res.status === 401) {
        handleUnauthorized();
        return;
    }

    if (!result || !result.res || !result.res.ok) {
        deleteExamModalError.textContent = getApiErrorMessage(result, "刪除失敗，請稍後再試。");
        deleteExamModalError.classList.remove("is-hidden");
        return;
    }

    const nextPage = lastItemCount <= 1 && currentPage > 1 ? currentPage - 1 : currentPage;
    closeDeleteExamModal();
    loadExams(nextPage);
}

filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    lastFilters = {
        year: filterYearInput.value.trim(),
        type: filterTypeInput.value,
    };
    loadExams(1);
});

resetFilterBtn.onclick = () => {
    filterYearInput.value = "";
    filterTypeInput.value = "";
    lastFilters = { year: "", type: "" };
    loadExams(1);
};

prevPageBtn.onclick = () => {
    if (currentPage > 1) loadExams(currentPage - 1);
};

nextPageBtn.onclick = () => {
    if (currentPage < totalPages) loadExams(currentPage + 1);
};

retryLoadBtn.onclick = () => loadExams(currentPage);
openAddExamBtn.onclick = openAddExamModal;
examCancelBtn.onclick = closeExamModal;
examForm.addEventListener("submit", handleExamSubmit);
deleteExamCancelBtn.onclick = closeDeleteExamModal;
deleteExamConfirmBtn.onclick = handleDeleteExamConfirm;

examModal.onclick = (event) => {
    if (event.target === examModal) closeExamModal();
};

deleteExamModal.onclick = (event) => {
    if (event.target === deleteExamModal) closeDeleteExamModal();
};

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        if (!examModal.classList.contains("is-hidden")) closeExamModal();
        if (!deleteExamModal.classList.contains("is-hidden")) closeDeleteExamModal();
    }
});

initAuthBar({ showGuestBanner: true, hideOnGuest: [openAddExamBtn] });
if (lesson && teacher) {
    loadExams(1);
}