const API_URL = "https://web-final-project-testing-login.onrender.com";
const REQUEST_TIMEOUT_MS = 65000;

async function request(path, { method = "GET", body, token, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
    const headers = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = "Bearer " + token;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const res = await fetch(API_URL + path, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        });
        const rawText = await res.text();
        let data = null;
        if (rawText) {
            try {
                data = JSON.parse(rawText);
            } catch {
                data = null;
            }
        }
        return { res, data };
    } catch (err) {
        if (err.name === "AbortError") {
            return { timedOut: true };
        }
        return {};
    } finally {
        clearTimeout(timer);
    }
}

function getStoredUser() {
    return {
        token: localStorage.getItem("token"),
        username: localStorage.getItem("username"),
        isGuest: localStorage.getItem("isGuest") === "true",
    };
}

function initAuthBar({ showGuestBanner = false, hideOnGuest = [] } = {}) {
    const { token, username, isGuest } = getStoredUser();
    const userBadge = document.querySelector("#userBadge");
    const userStatus = document.querySelector("#userStatus");
    const logoutBtn = document.querySelector("#logoutBtn");
    const logoutText = document.querySelector("#logoutText");
    const guestBanner = document.querySelector("#guestBanner");

    if (token) {
        userStatus.textContent = `已登入（${username || "使用者"}）`;
        userBadge.classList.add("is-logged-in");
        logoutText.textContent = "登出";
    } else if (isGuest) {
        userStatus.textContent = "匿名瀏覽";
        logoutText.textContent = "返回登入頁";
        if (showGuestBanner && guestBanner) {
            guestBanner.classList.remove("is-hidden");
        }
        hideOnGuest.forEach((el) => {
            if (el) el.classList.add("is-hidden");
        });
    }

    if (logoutBtn) {
        logoutBtn.onclick = () => {
            localStorage.removeItem("token");
            localStorage.removeItem("username");
            localStorage.removeItem("isGuest");
            window.location.replace("test_2.0.html");
        };
    }
}

function handleUnauthorized() {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    alert("登入已失效，請重新登入。");
    window.location.replace("test_2.0.html");
}

function getApiErrorMessage(result, fallback) {
    if (result && result.timedOut) {
        return "等待伺服器回應逾時（伺服器喚醒中可能需 30～60 秒），請稍後再試。";
    }
    if (!result || !result.res) {
        return "無法連線至後端伺服器，請確認網路或伺服器狀態。";
    }
    if (result.data && result.data.error) {
        return result.data.error;
    }
    return fallback;
}

function formatDate(dateString, withTime = false) {
    if (!dateString) return "";
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return "";
    if (withTime) {
        return d.toLocaleString("zh-TW", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
        });
    }
    return d.toLocaleDateString("zh-TW", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });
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

function buildOwnerActions({ onEdit = null, onDelete = null, editLabel = "編輯", deleteLabel = "刪除" } = {}) {
    const wrap = document.createElement("div");
    wrap.className = "lesson-owner-actions";

    if (onEdit) {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "icon-btn";
        editBtn.setAttribute("aria-label", editLabel);
        editBtn.appendChild(createSvgIcon([
            { tag: "path", attrs: { d: "M12 20h9" } },
            { tag: "path", attrs: { d: "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" } },
        ]));
        editBtn.onclick = onEdit;
        wrap.appendChild(editBtn);
    }

    if (onDelete) {
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "icon-btn icon-btn-danger";
        deleteBtn.setAttribute("aria-label", deleteLabel);
        deleteBtn.appendChild(createSvgIcon([
            { tag: "polyline", attrs: { points: "3 6 5 6 21 6" } },
            { tag: "path", attrs: { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" } },
            { tag: "path", attrs: { d: "M10 11v6" } },
            { tag: "path", attrs: { d: "M14 11v6" } },
            { tag: "path", attrs: { d: "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" } },
        ]));
        deleteBtn.onclick = onDelete;
        wrap.appendChild(deleteBtn);
    }

    return wrap;
}