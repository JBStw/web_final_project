require("dotenv").config();
const express = require("express");
const cors = require("cors");

const jwt = require("jsonwebtoken");

const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

app.get("/", (req, res) => res.send("Backend is running!"));
/*app.get("/api/health", (req, res) => res.json({ ok: true }));  2026.12.17未修改前*/

const isStr = (v) => typeof v === "string";
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lessonExists = (lesson, teacher) => Lessons.exists({ lesson, teacher });

const mongoose = require("mongoose");

app.get("/api/health", (req, res) => {
    if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({
            ok: false,
            error: "資料庫尚未連線或目前連線異常",
        });
    }
    res.json({ ok: true });
});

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

        // 先找出這門課底下所有考古題的 id
        const exams = await Exams.find({ lesson: item.lesson, teacher: item.teacher }).select("_id");
        const examIds = exams.map((e) => e._id);

        // 由低到高刪：留言 → 考古題 → 課程
        const c = await Comments.deleteMany({ exam: { $in: examIds } });
        const e = await Exams.deleteMany({ _id: { $in: examIds } });
        await item.deleteOne();

        res.json({
            message: "已刪除",
            id: item._id,
            deletedExams: e.deletedCount,
            deletedComments: c.deletedCount,
        });
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
    }
});

// -----------考古題 collection-----------
const examSchema = new mongoose.Schema({
    year: { type: String, required: true, trim: true },      // 例如 "113-1"
    type: { type: String, required: true, enum: ["期中考", "期末考", "小考", "其他"] },
    lesson: { type: String, required: true, trim: true },
    teacher: { type: String, required: true, trim: true },
    post_user: { type: String, required: true, trim: true },
    content: { type: mongoose.Schema.Types.Mixed, required: true }, // 直接存 JSON 物件或陣列
    createdAt: { type: Date, default: Date.now },
});
examSchema.index({ year: 1, type: 1, lesson: 1, teacher: 1 }, { unique: true });
const Exams = mongoose.model("Exams", examSchema);

// 新增
app.post("/api/exams", auth, async (req, res) => {
    try {
        const { year, type, lesson, teacher, content } = req.body;

        if (![year, type, lesson, teacher].every(isStr) || !year.trim() || !lesson.trim() || !teacher.trim()) {
            return res.status(400).json({ error: "year、type、lesson、teacher 必填且須為文字" });
        }
        if (typeof content !== "object" || content === null) {
            return res.status(400).json({ error: "content 必須是 JSON 物件或陣列" });
        }
        if (!(await lessonExists(lesson.trim(), teacher.trim()))) {
            return res.status(400).json({ error: "找不到這門課，請先新增課程" });
        }

        const created = await Exams.create({
            year, type, lesson, teacher, content,
            post_user: req.user.username, // 從 token 取得
        });
        res.status(201).json(created);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: "這份考古題（同學期、類型、課程、老師）已經存在" });
        }
        res.status(400).json({ error: err.message });
    }
});

// R：讀取全部（不含內容，可搜尋、可分頁）
// // 例：/api/exams?lesson=資料&year=113-1&type=期中考&page=1&limit=20
app.get("/api/exams", async (req, res) => {
    try {
        const filter = {};
        for (const key of ["lesson", "teacher"]) {
            if (isStr(req.query[key]) && req.query[key]) {
                filter[key] = new RegExp(escapeRegex(req.query[key]), "i");
            }
        }
        for (const key of ["year", "type"]) {
            if (isStr(req.query[key]) && req.query[key]) filter[key] = req.query[key];
        }

        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const page = Math.max(parseInt(req.query.page) || 1, 1);

        const [items, total] = await Promise.all([
            Exams.find(filter)
                .select("-content") // 列表不回傳大量內容
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Exams.countDocuments(filter),
        ]);
        res.json({ total, page, limit, items });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// R：讀取單筆（含完整內容）
app.get("/api/exams/:id", async (req, res) => {
    try {
        const item = await Exams.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這份考古題" });
        res.json(item);
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
    }
});

// U：更新（需登入，只有發文者能改）
app.put("/api/exams/:id", auth, async (req, res) => {
    try {
        const item = await Exams.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這份考古題" });
        if (item.post_user !== req.user.username) {
            return res.status(403).json({ error: "只有發文者可以修改" });
        }

        const allowed = ["year", "type", "lesson", "teacher", "content"]; // post_user 不能改
        for (const key of allowed) {
            if (req.body[key] === undefined) continue;
            if (key !== "content" && !isStr(req.body[key])) {
                return res.status(400).json({ error: `${key} 必須是文字` });
            }
            if (key === "content" && (typeof req.body.content !== "object" || req.body.content === null)) {
                return res.status(400).json({ error: "content 必須是 JSON 物件或陣列" });
            }
            item[key] = req.body[key];
        }

        if (req.body.lesson !== undefined || req.body.teacher !== undefined) {
            if (!(await lessonExists(item.lesson, item.teacher))) {
                return res.status(400).json({ error: "找不到這門課，請先新增課程" });
            }
        }

        await item.save();
        res.json(item);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: "已有相同的考古題" });
        }
        res.status(400).json({ error: err.message });
    }
});

// D：刪除（需登入，只有發文者能刪）
app.delete("/api/exams/:id", auth, async (req, res) => {
    try {
        const item = await Exams.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這份考古題" });
        if (item.post_user !== req.user.username) {
            return res.status(403).json({ error: "只有發文者可以刪除" });
        }

        // 由低到高：先刪留言，再刪考古題
        const c = await Comments.deleteMany({ exam: item._id });
        await item.deleteOne();

        res.json({ message: "已刪除", id: item._id, deletedComments: c.deletedCount });
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
    }
});

//---------------使用者評論------------------------
const commentSchema = new mongoose.Schema({
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exams", required: true },
    post_user: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
});
commentSchema.index({ exam: 1, createdAt: -1 });
const Comments = mongoose.model("Comments", commentSchema);

// C：新增留言（需登入）
app.post("/api/comments", auth, async (req, res) => {
    try {
        const { exam, text } = req.body;

        if (!isStr(exam) || !mongoose.isValidObjectId(exam)) {
            return res.status(400).json({ error: "exam id 格式錯誤" });
        }
        if (!isStr(text) || !text.trim()) {
            return res.status(400).json({ error: "留言內容不能空白" });
        }
        if (!(await Exams.exists({ _id: exam }))) {
            return res.status(404).json({ error: "找不到這份考古題" });
        }

        const created = await Comments.create({
            exam,
            text,
            post_user: req.user.username, // 從 token 取得
        });
        res.status(201).json(created);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// R：讀取某份考古題的留言（可分頁
// 例：/api/comments?exam=考古題id&page=1&limit=20
app.get("/api/comments", async (req, res) => {
    try {
        const { exam } = req.query;
        if (!isStr(exam) || !mongoose.isValidObjectId(exam)) {
            return res.status(400).json({ error: "請提供正確的 exam id" });
        }

        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const page = Math.max(parseInt(req.query.page) || 1, 1);

        const [items, total] = await Promise.all([
            Comments.find({ exam })
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Comments.countDocuments({ exam }),
        ]);
        res.json({ total, page, limit, items });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// R：讀取單筆留言
app.get("/api/comments/:id", async (req, res) => {
    try {
        const item = await Comments.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這則留言" });
        res.json(item);
    } catch (err) {
        res.status(400).json({ error: "id 格式錯誤" });
    }
});

// U：修改留言（需登入，只有留言者能改，只能改 text)
app.put("/api/comments/:id", auth, async (req, res) => {
    try {
        const item = await Comments.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這則留言" });
        if (item.post_user !== req.user.username) {
            return res.status(403).json({ error: "只有留言者可以修改" });
        }

        if (!isStr(req.body.text) || !req.body.text.trim()) {
            return res.status(400).json({ error: "留言內容不能空白" });
        }
        item.text = req.body.text;

        await item.save();
        res.json(item);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// D：刪除留言（需登入，只有留言者能刪）
app.delete("/api/comments/:id", auth, async (req, res) => {
    try {
        const item = await Comments.findById(req.params.id);
        if (!item) return res.status(404).json({ error: "找不到這則留言" });
        if (item.post_user !== req.user.username) {
            return res.status(403).json({ error: "只有留言者可以刪除" });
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