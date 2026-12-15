require("dotenv").config();
const express = require("express");
const cors = require("cors");

const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => res.send("Backend is running!"));
app.get("/api/health", (req, res) => res.json({ ok: true }));

const mongoose = require("mongoose");
mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log("MongoDB 連線成功"))
    .catch((err) => console.error("MongoDB 連線失敗:", err.message));

//身分驗證
function auth(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: "請先登入" });

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET); // 驗證成功，取得 id、username
        next(); // 放行，繼續執行路由
    } catch (err) {
        res.status(401).json({ error: "登入已失效，請重新登入" });
    }
}

//帳號管理
const User_account = mongoose.model("User_account", new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true },
        password: { type: String, required: true, trim: true } //store hash
    }
))

const bcrypt = require("bcrypt");
app.post("/api/register", async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password || password.length < 6) {
        return res.status(400).json({ error: "帳號必填，密碼至少 6 碼" });
        }

        const hash = await bcrypt.hash(password, 10); // 10 是加密強度
        await User_account.create({ username, password: hash });
        res.status(201).json({ message: "註冊成功" });
    } catch (err) {
        if (err.code === 11000) {
        return res.status(409).json({ error: "帳號已存在" });
        }
        res.status(500).json({ error: err.message });
    }
});

app.post("/api/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        const user = await User_account.findOne({ username });
        if (!user) return res.status(401).json({ error: "帳號或密碼錯誤" });

        const ok = await bcrypt.compare(password, user.password);
        if (!ok) return res.status(401).json({ error: "帳號或密碼錯誤" });

        res.json({ message: "登入成功", username: user.username });
        const token = jwt.sign(
            { id: user._id, username: user.username }, // 放進 token 的資料（不要放密碼）
            process.env.JWT_SECRET,
            { expiresIn: "7d" } // 7 天後過期
        );
        res.json({ message: "登入成功", token, username: user.username });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// CRUD 範例寫法
const Note = mongoose.model("Note", new mongoose.Schema(
    {
        text: { type: String, required: true, trim: true },
        createdAt: { type: Date, default: Date.now },
    }
));

// Create
app.post("/api/notes", auth, async (req, res) => {
    try {
        const note = await Note.create({ text: req.body.text });
        res.status(201).json(note);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// Read All
app.get("/api/notes", auth, async (req, res) => {
    try {
        const notes = await Note.find().sort({ createdAt: -1 });
        res.json(notes);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Read single data
app.get("/api/notes/:id", auth, async (req, res) => {
    try {
        const note = await Note.findById(req.params.id);
        if (!note) return res.status(404).json({ error: "找不到這筆資料" });
        res.json(note);
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
    }
});

// Update
app.put("/api/notes/:id", auth, async (req, res) => {
    try {
        const note = await Note.findByIdAndUpdate(
            req.params.id,
            { text: req.body.text },
            { new: true, runValidators: true }
        );
        if (!note) return res.status(404).json({ error: "找不到這筆資料" });
        res.json(note);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// Delete
app.delete("/api/notes/:id", auth, async (req, res) => {
    try {
        const note = await Note.findByIdAndDelete(req.params.id);
        if (!note) return res.status(404).json({ error: "找不到這筆資料" });
        res.json({ message: "已刪除", id: note._id });
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
    }
});


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server on ${PORT}`));