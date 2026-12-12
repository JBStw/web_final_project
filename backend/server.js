require("dotenv").config();
const express = require("express");
const cors = require("cors");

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

const noteSchema = new mongoose.Schema({
    text: String,
    createdAt: { type: Date, default: Date.now },
});
const Note = mongoose.model("Note", noteSchema);

app.post("/api/notes", async (req, res) => {
    const note = await Note.create({ text: req.body.text });
    res.json(note);
});

app.get("/api/notes", async (req, res) => {
    const notes = await Note.find().sort({ createdAt: -1 });
    res.json(notes);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server on ${PORT}`));