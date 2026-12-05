import express from "express";
import cors from "cors";
import sqlite3 from "sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// DataBase/leaf.db file path
const dbPath = path.resolve(__dirname, "../DataBase/leaf.db");
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("SQLite connection error:", err.message);
  } else {
    console.log("Connected to SQLite database at", dbPath);
  }
});

// Helper promises for clean async/await usage
const runAsync = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });

const getAsync = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });

const allAsync = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });

// Create tables automatically
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      title TEXT NOT NULL,
      priority TEXT DEFAULT 'medium',
      done INTEGER DEFAULT 0
    )
  `);
});

// Register
app.post("/api/register", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || password.length < 6) {
    return res.status(400).json({ error: "Username and 6+ char password required" });
  }
  try {
    const existing = await getAsync("SELECT id FROM users WHERE username = ?", [username]);
    if (existing) {
      return res.status(409).json({ error: "Username already exists" });
    }
    await runAsync("INSERT INTO users (username, password) VALUES (?, ?)", [username, password]);
    res.status(201).json({ username });
  } catch (err) {
    res.status(500).json({ error: "Database error during registration" });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await getAsync(
      "SELECT username FROM users WHERE username = ? AND password = ?",
      [username, password]
    );
    if (!user) {
      return res.status(401).json({ error: "Invalid username or password" });
    }
    res.json({ username: user.username });
  } catch (err) {
    res.status(500).json({ error: "Database error during login" });
  }
});

// Get tasks for user
app.get("/api/tasks/:username", async (req, res) => {
  try {
    const rows = await allAsync(
      "SELECT * FROM tasks WHERE username = ? ORDER BY id DESC",
      [req.params.username]
    );
    res.json(
      rows.map((r) => ({
        id: String(r.id),
        title: r.title,
        priority: r.priority || "medium",
        done: Boolean(r.done)
      }))
    );
  } catch (err) {
    res.status(500).json({ error: "Failed to load tasks" });
  }
});

// Add task (returns full object so frontend renders immediately)
app.post("/api/tasks", async (req, res) => {
  const { username, title, priority } = req.body;
  if (!username || !title) {
    return res.status(400).json({ error: "Username and title are required" });
  }
  const finalPriority = priority || "medium";
  try {
    const result = await runAsync(
      "INSERT INTO tasks (username, title, priority, done) VALUES (?, ?, ?, 0)",
      [username, title, finalPriority]
    );
    res.status(201).json({
      id: String(result.lastID),
      title,
      priority: finalPriority,
      done: false
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to create task" });
  }
});

// Toggle done
app.patch("/api/tasks/:id/toggle", async (req, res) => {
  try {
    await runAsync("UPDATE tasks SET done = CASE WHEN done = 0 THEN 1 ELSE 0 END WHERE id = ?", [
      req.params.id
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to toggle task" });
  }
});

// Delete task
app.delete("/api/tasks/:id", async (req, res) => {
  try {
    await runAsync("DELETE FROM tasks WHERE id = ?", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete task" });
  }
});

app.listen(PORT, () => {
  console.log(`LeafTask backend running on http://localhost:${PORT}`);
});