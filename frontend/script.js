const API_URL = "https://web-final-project-eeho.onrender.com";

fetch(`${API_URL}/api/health`)
    .then((res) => res.json())
    .then((data) => {
        document.querySelector("#status").textContent =
        data.ok ? "後端連線成功 ✅" : "後端回應異常";
    })
    .catch(() => {
        document.querySelector("#status").textContent = "連不到後端 ❌";
    });
/* 測試存資料
fetch(`${API_URL}/api/notes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "第一筆資料" }),
}).then((r) => r.json()).then(console.log);
*/