import express from "express";
import { createServer as createViteServer } from "vite";
import session from "express-session";
import bcrypt from "bcryptjs";
import Database from "better-sqlite3";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database("notes.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER,
    title TEXT,
    content TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(userId) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS attachments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    noteId INTEGER,
    filename TEXT,
    path TEXT,
    mimeType TEXT,
    FOREIGN KEY(noteId) REFERENCES notes(id) ON DELETE CASCADE
  );
`);

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(
  session({
    secret: "notestream-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  }),
);

// File Upload Config
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage });

// Auth Routes
app.post("/api/auth/signup", async (req, res) => {
  const { email, password } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const info = db
      .prepare("INSERT INTO users (email, password) VALUES (?, ?)")
      .run(email, hashedPassword);
    (req.session as any).userId = Number(info.lastInsertRowid);
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: "Email already exists" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user: any = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email);
  if (user && (await bcrypt.compare(password, user.password))) {
    (req.session as any).userId = user.id;
    res.json({ success: true });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

app.get("/api/auth/me", (req, res) => {
  const userId = (req.session as any).userId;
  if (userId) {
    const user: any = db
      .prepare("SELECT id, email FROM users WHERE id = ?")
      .get(userId);
    res.json({ user });
  } else {
    res.status(401).json({ user: null });
  }
});

// Notes Routes
const requireAuth = (req: any, res: any, next: any) => {
  if (req.session.userId) next();
  else res.status(401).json({ error: "Unauthorized" });
};

app.get("/api/notes", requireAuth, (req: any, res) => {
  const notes = db
    .prepare(
      `
    SELECT n.*, 
    (SELECT json_group_array(json_object('id', a.id, 'filename', a.filename, 'path', a.path, 'mimeType', a.mimeType)) 
     FROM attachments a WHERE a.noteId = n.id) as attachments
    FROM notes n 
    WHERE n.userId = ? 
    ORDER BY n.updatedAt DESC
  `,
    )
    .all(req.session.userId);

  res.json(
    notes.map((n: any) => ({
      ...n,
      attachments: JSON.parse(n.attachments),
    })),
  );
});

app.post("/api/notes", requireAuth, (req: any, res) => {
  const { title, content } = req.body;
  const info = db
    .prepare("INSERT INTO notes (userId, title, content) VALUES (?, ?, ?)")
    .run(req.session.userId, title || "Untitled", content || "");
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put("/api/notes/:id", requireAuth, (req: any, res) => {
  const { title, content } = req.body;
  db.prepare(
    "UPDATE notes SET title = ?, content = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ? AND userId = ?",
  ).run(title, content, req.params.id, req.session.userId);
  res.json({ success: true });
});

app.delete("/api/notes/:id", requireAuth, (req: any, res) => {
  // Get attachments to delete files from disk
  const attachments: any[] = db
    .prepare("SELECT path FROM attachments WHERE noteId = ?")
    .all(req.params.id);

  attachments.forEach((att) => {
    const filePath = path.join(__dirname, att.path);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error(`Failed to delete file: ${filePath}`, err);
      }
    }
  });

  db.prepare("DELETE FROM notes WHERE id = ? AND userId = ?").run(
    req.params.id,
    req.session.userId,
  );
  res.json({ success: true });
});

// File Upload Route
app.post(
  "/api/upload/:noteId",
  requireAuth,
  upload.single("file"),
  (req: any, res) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const info = db
      .prepare(
        "INSERT INTO attachments (noteId, filename, path, mimeType) VALUES (?, ?, ?, ?)",
      )
      .run(
        req.params.noteId,
        req.file.originalname,
        `/uploads/${req.file.filename}`,
        req.file.mimetype,
      );

    res.json({
      id: Number(info.lastInsertRowid),
      filename: req.file.originalname,
      path: `/uploads/${req.file.filename}`,
      mimeType: req.file.mimetype,
    });
  },
);

app.use("/uploads", express.static(uploadDir));

// Vite Middleware
if (process.env.NODE_ENV !== "production") {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static("dist"));
  app.get("*", (req, res) =>
    res.sendFile(path.join(__dirname, "dist/index.html")),
  );
}

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
