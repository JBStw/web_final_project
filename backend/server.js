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

//--------帳號管理---------- 
const User_account = mongoose.model("User_account", new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true },
        password: { type: String, required: true, trim: true } //store hash
    }
))

const bcrypt = require("bcrypt");  //加密用
//註冊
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
//登入
app.post("/api/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        const user = await User_account.findOne({ username });
        if (!user) return res.status(401).json({ error: "帳號或密碼錯誤" });

        const ok = await bcrypt.compare(password, user.password);
        if (!ok) return res.status(401).json({ error: "帳號或密碼錯誤" });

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

//-----------課程collection---------------
const lessonSchema = new mongoose.Schema({
    lesson: { type: String, required: true, trim: true },
    teacher: { type: String, required: true, trim: true },
    post_user: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
});
// lesson + teacher 的組合必須唯一（單獨一樣沒關係，兩個都一樣才算重複）
lessonSchema.index({ lesson: 1, teacher: 1 }, { unique: true });
const Lessons = mongoose.model("Lessons", lessonSchema);

//新增課程
app.post("/api/lessons", auth, async (req, res) => {
    try {
        const { lesson, teacher } = req.body;
        if (!lesson || !teacher) {
            return res.status(400).json({ error: "課程名稱和老師都必填" });
        }

        const created = await Lessons.create({
            lesson,
            teacher,
            post_user: req.user.username, // 從 token 取得，不信任前端傳來的
        });
        res.status(201).json(created);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: "這門課（同課名、同老師）已經存在" });
        }
        res.status(400).json({ error: err.message });
    }
});

// 讀取全部
// 例：/api/lessons?lesson=資料結構&teacher=王
app.get("/api/lessons", async (req, res) => {
    try {
        const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // 避免特殊字元被當成正規表示式
        const filter = {};
        if (req.query.lesson) filter.lesson = new RegExp(escape(req.query.lesson), "i");
        if (req.query.teacher) filter.teacher = new RegExp(escape(req.query.teacher), "i");

        const lessons = await Lessons.find(filter).sort({ createdAt: -1 });
        res.json(lessons);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 讀取單筆
app.get("/api/lessons/:id", async (req, res) => {
    try {
        const item = await Lessons.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這門課" });
        res.json(item);
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
    }
});

// U：更新（需登入，只有發文者能改）
app.put("/api/lessons/:id", auth, async (req, res) => {
    try {
        const item = await Lessons.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這門課" });
        if (item.post_user !== req.user.username) {
            return res.status(403).json({ error: "只有發文者可以修改" });
        }

        // 只允許改這兩個欄位，post_user 不能被改
        if (req.body.lesson !== undefined) item.lesson = req.body.lesson;
        if (req.body.teacher !== undefined) item.teacher = req.body.teacher;

        await item.save(); // save 會跑驗證，也會觸發唯一索引檢查
        res.json(item);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: "已有同課名、同老師的課程" });
        }
        res.status(400).json({ error: err.message });
    }
});

//  D：刪除（需登入，只有發文者能刪）
app.delete("/api/lessons/:id", auth, async (req, res) => {
    try {
        const item = await Lessons.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這門課" });
        if (item.post_user !== req.user.username) {
            return res.status(403).json({ error: "只有發文者可以刪除" });
        }

        await item.deleteOne();
        res.json({ message: "已刪除", id: item._id });
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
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