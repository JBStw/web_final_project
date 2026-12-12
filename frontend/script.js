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