const API_URL = "https://web-final-project-testing-login.onrender.com";
const REQUEST_TIMEOUT_MS = 20000;

const out = document.querySelector("#output");
const statusEl = document.querySelector("#status");
const statusBadge = document.querySelector("#statusBadge");
const registerBtn = document.querySelector("#register");
const loginBtn = document.querySelector("#login");
const guestLoginBtn = document.querySelector("#guestLogin");
const loginBtnLabel = loginBtn.querySelector("span");
const guestLoginBtnLabel = guestLoginBtn.querySelector("span");
const defaultLoginText = loginBtnLabel.textContent;
const defaultGuestText = guestLoginBtnLabel.textContent;

const errorModal = document.querySelector("#errorModal");
const errorModalTitle = document.querySelector("#errorModalTitle");
const errorModalMessage = document.querySelector("#errorModalMessage");
const errorModalDetail = document.querySelector("#errorModalDetail");
const errorCloseBtn = document.querySelector("#errorCloseBtn");
const errorRetryBtn = document.querySelector("#errorRetryBtn");

let lastRetryAction = null;

function updateStatus() {
    const token = localStorage.getItem("token");
    const name = localStorage.getItem("username");
    const isGuest = localStorage.getItem("isGuest") === "true";
    if (token) {
        statusEl.textContent = `已登入（${name}）`;
    } else if (isGuest) {
        statusEl.textContent = "匿名瀏覽";
    } else {
        statusEl.textContent = "未登入";
    }
    statusBadge.classList.toggle("is-logged-in", Boolean(token));
}

function setLoading(loading, target) {
    registerBtn.disabled = loading;
    loginBtn.disabled = loading;
    guestLoginBtn.disabled = loading;
    loginBtnLabel.textContent = loading && target === "login" ? "登入中..." : defaultLoginText;
    guestLoginBtnLabel.textContent = loading && target === "guest" ? "連線檢查中..." : defaultGuestText;
}

function showErrorModal({ title, message, detail = "", retryAction = null }) {
    errorModalTitle.textContent = title;
    errorModalMessage.textContent = message;
    errorModalDetail.textContent = detail;
    errorModalDetail.classList.toggle("is-hidden", !detail);
    lastRetryAction = retryAction;
    errorRetryBtn.classList.toggle("is-hidden", !retryAction);
    errorModal.classList.remove("is-hidden");
    errorCloseBtn.focus();
}

function hideErrorModal() {
    errorModal.classList.add("is-hidden");
}

function getServerErrorInfo(result) {
    if (result.timedOut) {
        return {
            title: "伺服器回應逾時",
            message: `等待伺服器回應超過 ${REQUEST_TIMEOUT_MS / 1000} 秒，伺服器可能正在喚醒或暫時無回應，請稍後再試。`,
            detail: "錯誤類型：連線逾時（Timeout）",
        };
    }
    if (result.networkError) {
        return {
            title: "無法連線至伺服器",
            message: "目前無法連上後端伺服器，可能是伺服器未啟動、維護中、CORS 設定異常，或您的網路連線有問題。",
            detail: `錯誤訊息：${result.errorMessage || "Network Error"}`,
        };
    }
    if (result.res && result.res.status >= 500) {
        const backendMsg = result.isJson && result.data && result.data.error
            ? result.data.error
            : "後端伺服器目前異常，暫時無法進入主畫面，請稍後再試。";
        return {
            title: "伺服器發生錯誤",
            message: backendMsg,
            detail: `HTTP 狀態碼：${result.res.status}`,
        };
    }
    if (result.res && !result.isJson) {
        return {
            title: "伺服器回傳格式異常",
            message: "後端沒有回傳預期的 JSON 資料（伺服器可能正在啟動或發生代理錯誤），暫時無法進入主畫面。",
            detail: `HTTP 狀態碼：${result.res.status}`,
        };
    }
    if (result.res && !result.res.ok) {
        const backendMsg = result.isJson && result.data && result.data.error
            ? result.data.error
            : "後端回傳異常狀態，暫時無法確認伺服器是否正常。";
        return {
            title: "無法進入主畫面",
            message: backendMsg,
            detail: `HTTP 狀態碼：${result.res.status}`,
        };
    }
    return {
        title: "伺服器回傳資料不完整",
        message: "後端沒有回傳預期的資料，暫時無法進入主畫面，請稍後再試。",
        detail: result.res ? `HTTP 狀態碼：${result.res.status}` : "",
    };
}

async function request(path, { method = "GET", body, token, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const res = await fetch(`${API_URL}${path}`, {
            method,
            headers,
            body: body ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        });

        const rawText = await res.text();
        let data = null;
        let isJson = false;
        if (rawText) {
            try {
                data = JSON.parse(rawText);
                isJson = true;
            } catch {
                isJson = false;
            }
        }

        const serverError = res.status >= 500 || (res.ok && !isJson);
        out.dataset.state = res.ok && isJson ? "ok" : "error";
        if (isJson) {
            out.textContent = `狀態碼：${res.status}\n` + JSON.stringify(data, null, 2);
        } else {
            const preview = rawText.slice(0, 200) || "（空白回應）";
            out.textContent = `狀態碼：${res.status}\n伺服器回傳非 JSON 內容：${preview}`;
        }

        return {
            res,
            data,
            isJson,
            serverError,
            networkError: false,
            timedOut: false,
        };
    } catch (err) {
        const timedOut = err.name === "AbortError";
        out.dataset.state = "error";
        out.textContent = timedOut
            ? `連線逾時：超過 ${timeoutMs / 1000} 秒未收到伺服器回應`
            : `連線失敗：${err.message}`;

        return {
            res: null,
            data: null,
            isJson: false,
            serverError: true,
            networkError: !timedOut,
            timedOut,
            errorMessage: err.message,
        };
    } finally {
        clearTimeout(timer);
    }
}

function getAccount() {
    return {
        username: document.querySelector("#username").value,
        password: document.querySelector("#password").value,
    };
}

async function handleLogin() {
    let navigating = false;
    setLoading(true, "login");
    try {
        const result = await request("/api/login", {
            method: "POST",
            body: getAccount(),
        });

        if (result.res && result.res.ok && result.isJson && result.data && result.data.token) {
            localStorage.setItem("token", result.data.token);
            localStorage.setItem("username", result.data.username);
            localStorage.removeItem("isGuest");
            updateStatus();
            navigating = true;
            window.location.href = "lesson.html";
            return;
        }

        updateStatus();

        if (result.serverError || (result.res && result.res.ok)) {
            showErrorModal({
                ...getServerErrorInfo(result),
                retryAction: handleLogin,
            });
        }
    } finally {
        if (!navigating) setLoading(false);
    }
}

async function handleGuestLogin() {
    let navigating = false;
    setLoading(true, "guest");
    try {
        const result = await request("/api/health", { method: "GET" });

        if (result.res && result.res.ok && result.isJson && result.data && result.data.ok === true) {
            localStorage.removeItem("token");
            localStorage.removeItem("username");
            localStorage.setItem("isGuest", "true");
            navigating = true;
            window.location.href = "lesson.html";
            return;
        }

        showErrorModal({
            ...getServerErrorInfo(result),
            retryAction: handleGuestLogin,
        });
    } finally {
        if (!navigating) setLoading(false);
    }
}

registerBtn.onclick = () =>
    request("/api/register", { method: "POST", body: getAccount() });

loginBtn.onclick = handleLogin;

guestLoginBtn.onclick = handleGuestLogin;

errorCloseBtn.onclick = hideErrorModal;
errorRetryBtn.onclick = () => {
    const action = lastRetryAction;
    hideErrorModal();
    if (action) action();
};
errorModal.onclick = (event) => {
    if (event.target === errorModal) hideErrorModal();
};
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !errorModal.classList.contains("is-hidden")) {
        hideErrorModal();
    }
});

document.querySelector("#readAll").onclick = () => request("/api/notes");

function noteBody() {
    return { text: document.querySelector("#noteText").value };
}

document.querySelector("#createNoToken").onclick = () =>
    request("/api/notes", { method: "POST", body: noteBody() });

document.querySelector("#createWithToken").onclick = () =>
    request("/api/notes", {
        method: "POST",
        body: noteBody(),
        token: localStorage.getItem("token"),
    });

document.querySelector("#createBadToken").onclick = () =>
    request("/api/notes", {
        method: "POST",
        body: noteBody(),
        token: (localStorage.getItem("token") || "abc") + "x",
    });

updateStatus();