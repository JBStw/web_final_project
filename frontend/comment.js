const COMMENT_LIMIT = 20;
const MAX_COMMENT_LENGTH = 1000;

const params = new URLSearchParams(location.search);
const examId = params.get("exam");

if (!examId) {
    location.replace("lesson.html");
}

const { token, username } = getStoredUser();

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
const commentForm = document.querySelector("#commentForm");
const commentTextInput = document.querySelector("#commentTextInput");
const commentCharCount = document.querySelector("#commentCharCount");
const commentFormError = document.querySelector("#commentFormError");
const commentSubmitBtn = document.querySelector("#commentSubmitBtn");
const commentListError = document.querySelector("#commentListError");
const commentEmptyState = document.querySelector("#commentEmptyState");
const commentList = document.querySelector("#commentList");

const commentPagination = document.querySelector("#commentPagination");
const prevCommentPageBtn = document.querySelector("#prevCommentPageBtn");
const commentPageInfo = document.querySelector("#commentPageInfo");
const nextCommentPageBtn = document.querySelector("#nextCommentPageBtn");

const editCommentModal = document.querySelector("#editCommentModal");
const editCommentForm = document.querySelector("#editCommentForm");
const editCommentTextInput = document.querySelector("#editCommentTextInput");
const editCommentCharCount = document.querySelector("#editCommentCharCount");
const editCommentError = document.querySelector("#editCommentError");
const editCommentCancelBtn = document.querySelector("#editCommentCancelBtn");
const editCommentSaveBtn = document.querySelector("#editCommentSaveBtn");

const deleteCommentModal = document.querySelector("#deleteCommentModal");
const deleteCommentError = document.querySelector("#deleteCommentError");
const deleteCommentCancelBtn = document.querySelector("#deleteCommentCancelBtn");
const deleteCommentConfirmBtn = document.querySelector("#deleteCommentConfirmBtn");

let currentPage = 1;
let totalPages = 1;
let lastCommentCount = 0;
let editingCommentId = null;
let deletingCommentId = null;

function setViewState(state, message = "") {
    loadingState.classList.toggle("is-hidden", state !== "loading");
    errorState.classList.toggle("is-hidden", state !== "error");
    contentWrapper.classList.toggle("is-hidden", state !== "content");
    if (state === "error" && message) {
        errorStateMessage.textContent = message;
    }
}

function updateCharCounter(input, counterEl) {
    counterEl.textContent = `${input.value.length} / ${MAX_COMMENT_LENGTH}`;
}

function renderExamContent(content) {
    examContent.replaceChildren();

    if (content && !Array.isArray(content) && Array.isArray(content.questions)) {
        const list = document.createElement("div");
        list.className = "question-list";

        content.questions.forEach((q, idx) => {
            const card = document.createElement("div");
            card.className = "question-card";

            const heading = document.createElement("h3");
            heading.className = "question-title";
            const numberLabel = q.no !== undefined ? q.no : idx + 1;
            heading.textContent = `第 ${numberLabel} 題：${q.question || ""}`;
            card.appendChild(heading);

            if (Array.isArray(q.options) && q.options.length > 0) {
                const optionsList = document.createElement("ol");
                optionsList.className = "question-options";
                q.options.forEach((opt, optIdx) => {
                    const li = document.createElement("li");
                    li.textContent = String(opt);
                    if (typeof q.answer === "number" && q.answer === optIdx) {
                        li.classList.add("is-answer");
                    }
                    optionsList.appendChild(li);
                });
                card.appendChild(optionsList);
            }

            if (q.answer !== undefined && q.answer !== null && q.answer !== "") {
                const ans = document.createElement("p");
                ans.className = "question-answer";
                if (typeof q.answer === "number" && Array.isArray(q.options) && q.options[q.answer] !== undefined) {
                    ans.textContent = `參考解答：${q.options[q.answer]}`;
                } else {
                    ans.textContent = `參考解答：${String(q.answer)}`;
                }
                card.appendChild(ans);
            }

            list.appendChild(card);
        });

        examContent.appendChild(list);
        return;
    }

    const pre = document.createElement("pre");
    pre.className = "json-block";
    pre.textContent = JSON.stringify(content ?? {}, null, 2);
    examContent.appendChild(pre);
}

function renderExamDetail(exam) {
    if (exam.lesson && exam.teacher) {
        const q = new URLSearchParams({ lesson: exam.lesson, teacher: exam.teacher });
        backToExamsLink.href = "exam.html?" + q.toString();
        backLinkText.textContent = `返回 ${exam.lesson}（${exam.teacher}）`;
        examCourseBadge.textContent = `${exam.lesson} · ${exam.teacher}`;
    }

    const titleText = `${exam.year || "未知學期"} ${exam.type || "考古題"}`;
    examTitle.textContent = titleText;
    document.title = `${exam.lesson ? exam.lesson + " - " : ""}${titleText}`;

    const metaParts = [];
    if (exam.post_user) metaParts.push(`發布者：${exam.post_user}`);
    const dateText = formatDate(exam.createdAt, true);
    if (dateText) metaParts.push(dateText);
    examMeta.textContent = metaParts.join(" · ");

    renderExamContent(exam.content);
}

function buildCommentCard(item) {
    const card = document.createElement("article");
    card.className = "comment-card";

    const header = document.createElement("div");
    header.className = "comment-card-header";

    const metaWrap = document.createElement("div");
    metaWrap.className = "comment-card-meta";

    const author = document.createElement("span");
    author.className = "comment-author";
    author.textContent = item.post_user || "匿名";

    const date = document.createElement("span");
    date.className = "comment-date";
    date.textContent = formatDate(item.createdAt, true);

    metaWrap.appendChild(author);
    if (date.textContent) metaWrap.appendChild(date);
    header.appendChild(metaWrap);

    if (token && username && item.post_user === username) {
        header.appendChild(buildOwnerActions({
            onEdit: () => openEditCommentModal(item),
            onDelete: () => openDeleteCommentModal(item),
            editLabel: "編輯留言",
            deleteLabel: "刪除留言",
        }));
    }

    const body = document.createElement("p");
    body.className = "comment-body";
    body.textContent = item.text || "";

    card.appendChild(header);
    card.appendChild(body);
    return card;
}

function renderCommentsResult(result) {
    if (!result || !result.res || !result.res.ok || !result.data || !Array.isArray(result.data.items)) {
        commentListError.textContent = getApiErrorMessage(result, "無法載入留言列表，請稍後再試。");
        commentListError.classList.remove("is-hidden");
        commentEmptyState.classList.add("is-hidden");
        commentList.classList.add("is-hidden");
        commentPagination.classList.add("is-hidden");
        return;
    }

    commentListError.classList.add("is-hidden");
    const total = Number(result.data.total) || 0;
    const limit = Number(result.data.limit) || COMMENT_LIMIT;
    const items = result.data.items;
    lastCommentCount = items.length;
    totalPages = Math.max(1, Math.ceil(total / limit));

    commentCount.textContent = `${total} 則`;
    commentEmptyState.classList.toggle("is-hidden", items.length > 0);
    commentList.classList.toggle("is-hidden", items.length === 0);
    commentList.replaceChildren(...items.map(buildCommentCard));

    commentPagination.classList.toggle("is-hidden", totalPages <= 1);
    commentPageInfo.textContent = `第 ${currentPage} / ${totalPages} 頁（共 ${total} 則）`;
    prevCommentPageBtn.disabled = currentPage <= 1;
    nextCommentPageBtn.disabled = currentPage >= totalPages;
}

async function reloadCommentsOnly(page = currentPage) {
    currentPage = Math.max(1, page);
    const result = await readComments(examId, { page: currentPage, limit: COMMENT_LIMIT });
    renderCommentsResult(result);
}

async function loadExamAndComments() {
    if (!examId) return;

    setViewState("loading");

    const [examResult, commentsResult] = await Promise.all([
        readExamById(examId),
        readComments(examId, { page: currentPage, limit: COMMENT_LIMIT }),
    ]);

    if (!examResult || !examResult.res || !examResult.res.ok || !examResult.data) {
        setViewState("error", getApiErrorMessage(examResult, "找不到這筆考古題資料或伺服器異常。"));
        return;
    }

    renderExamDetail(examResult.data);
    renderCommentsResult(commentsResult);
    setViewState("content");
}

function openEditCommentModal(item) {
    editingCommentId = item._id;
    editCommentTextInput.value = item.text || "";
    updateCharCounter(editCommentTextInput, editCommentCharCount);
    editCommentError.textContent = "";
    editCommentError.classList.add("is-hidden");
    editCommentModal.classList.remove("is-hidden");
    editCommentTextInput.focus();
}

function closeEditCommentModal() {
    editCommentModal.classList.add("is-hidden");
    editingCommentId = null;
}

function openDeleteCommentModal(item) {
    deletingCommentId = item._id;
    deleteCommentError.textContent = "";
    deleteCommentError.classList.add("is-hidden");
    deleteCommentModal.classList.remove("is-hidden");
    deleteCommentCancelBtn.focus();
}

function closeDeleteCommentModal() {
    deleteCommentModal.classList.add("is-hidden");
    deletingCommentId = null;
}

async function handleCreateComment(event) {
    event.preventDefault();
    const text = commentTextInput.value.trim();

    if (!text) {
        commentFormError.textContent = "留言內容不能為空白。";
        commentFormError.classList.remove("is-hidden");
        return;
    }
    if (text.length > MAX_COMMENT_LENGTH) {
        commentFormError.textContent = `留言內容最多 ${MAX_COMMENT_LENGTH} 字。`;
        commentFormError.classList.remove("is-hidden");
        return;
    }

    commentSubmitBtn.disabled = true;
    commentFormError.classList.add("is-hidden");

    const result = await createComment(examId, text);

    commentSubmitBtn.disabled = false;

    if (result && result.res && result.res.status === 401) {
        handleUnauthorized();
        return;
    }

    if (!result || !result.res || !result.res.ok) {
        commentFormError.textContent = getApiErrorMessage(result, "新增留言失敗，請稍後再試。");
        commentFormError.classList.remove("is-hidden");
        return;
    }

    commentTextInput.value = "";
    updateCharCounter(commentTextInput, commentCharCount);
    await reloadCommentsOnly(1);
}

async function handleEditCommentSubmit(event) {
    event.preventDefault();
    if (!editingCommentId) return;

    const text = editCommentTextInput.value.trim();
    if (!text) {
        editCommentError.textContent = "留言內容不能為空白。";
        editCommentError.classList.remove("is-hidden");
        return;
    }
    if (text.length > MAX_COMMENT_LENGTH) {
        editCommentError.textContent = `留言內容最多 ${MAX_COMMENT_LENGTH} 字。`;
        editCommentError.classList.remove("is-hidden");
        return;
    }

    editCommentSaveBtn.disabled = true;
    editCommentError.classList.add("is-hidden");

    const result = await updateComment(editingCommentId, text);

    editCommentSaveBtn.disabled = false;

    if (result && result.res && result.res.status === 401) {
        handleUnauthorized();
        return;
    }

    if (!result || !result.res || !result.res.ok) {
        editCommentError.textContent = getApiErrorMessage(result, "修改留言失敗，請稍後再試。");
        editCommentError.classList.remove("is-hidden");
        return;
    }

    closeEditCommentModal();
    await reloadCommentsOnly(currentPage);
}

async function handleDeleteCommentConfirm() {
    if (!deletingCommentId) return;

    deleteCommentConfirmBtn.disabled = true;
    deleteCommentError.classList.add("is-hidden");

    const result = await deleteComment(deletingCommentId);

    deleteCommentConfirmBtn.disabled = false;

    if (result && result.res && result.res.status === 401) {
        handleUnauthorized();
        return;
    }

    if (!result || !result.res || !result.res.ok) {
        deleteCommentError.textContent = getApiErrorMessage(result, "刪除留言失敗，請稍後再試。");
        deleteCommentError.classList.remove("is-hidden");
        return;
    }

    const nextPage = lastCommentCount <= 1 && currentPage > 1 ? currentPage - 1 : currentPage;
    closeDeleteCommentModal();
    await reloadCommentsOnly(nextPage);
}

commentTextInput.addEventListener("input", () => updateCharCounter(commentTextInput, commentCharCount));
editCommentTextInput.addEventListener("input", () => updateCharCounter(editCommentTextInput, editCommentCharCount));

commentForm.addEventListener("submit", handleCreateComment);
editCommentForm.addEventListener("submit", handleEditCommentSubmit);
editCommentCancelBtn.onclick = closeEditCommentModal;
deleteCommentCancelBtn.onclick = closeDeleteCommentModal;
deleteCommentConfirmBtn.onclick = handleDeleteCommentConfirm;

prevCommentPageBtn.onclick = () => {
    if (currentPage > 1) reloadCommentsOnly(currentPage - 1);
};

nextCommentPageBtn.onclick = () => {
    if (currentPage < totalPages) reloadCommentsOnly(currentPage + 1);
};

retryLoadBtn.onclick = loadExamAndComments;

editCommentModal.onclick = (event) => {
    if (event.target === editCommentModal) closeEditCommentModal();
};

deleteCommentModal.onclick = (event) => {
    if (event.target === deleteCommentModal) closeDeleteCommentModal();
};

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        if (!editCommentModal.classList.contains("is-hidden")) closeEditCommentModal();
        if (!deleteCommentModal.classList.contains("is-hidden")) closeDeleteCommentModal();
    }
});

initAuthBar({ showGuestBanner: true, hideOnGuest: [commentForm] });
if (examId) {
    loadExamAndComments();
}