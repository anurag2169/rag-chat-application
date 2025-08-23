import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import fs from "fs";
import path from "path";
import { chat } from "./ragChat.js";
import { indexing } from "./ragIndexing.js";
import { reWriteUserQuery } from "./rewriteQuery.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());
app.use(cors());

const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 20 * 1024 * 1024 },
});
// Health check endpoint
app.get("/", (req, res) => {
  res.json({ message: "Express server with OpenAI is running!" });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { userQuery } = req.body;
    if (!userQuery) {
      return res.status(400).json({ error: "userQuery is required" });
    }

    const answer = await chat(userQuery);
    res.json({ response: answer });
  } catch (error) {
    console.error("Error in /api/chat:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// 1️⃣ File upload (PDF, CSV, TXT)
app.post("/api/index/file", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const filePath = path.resolve(req.file.path);
    const result = await indexing(filePath);

    fs.unlinkSync(filePath); // cleanup
    res.json({ message: result });
  } catch (error) {
    console.error("Error in /api/index/file:", error);
    res.status(500).json({ error: "Indexing failed" });
  }
});

// 2️⃣ Website URL
app.post("/api/index/url", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });

    const result = await indexing(url);
    res.json({ message: result });
  } catch (error) {
    console.error("Error in /api/index/url:", error);
    res.status(500).json({ error: "Indexing failed" });
  }
});

// 3️⃣ Plain Text
app.post("/api/index/text", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: "Text is required" });

    const result = await indexing(text, true);
    res.json({ message: result });
  } catch (error) {
    console.error("Error in /api/index/text:", error);
    res.status(500).json({ error: "Indexing failed" });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});

export default app;
