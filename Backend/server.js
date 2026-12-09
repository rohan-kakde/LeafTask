import express from "express";
import cors from "cors";
import sqlite3 from "sqlite3";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const dbPath = path.resolve(__dirname, "../DataBase/leaf.db");
const schemaPath = path.resolve(__dirname, "../DataBase/data.sql");

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("SQLite connection error:", err.message);
    process.exit(1);
  }
  console.log("Connected to SQLite database at", dbPath);
});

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

const execAsync = (sql) =>
  new Promise((resolve, reject) => {
    db.exec(sql, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

async function initDatabase() {
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await execAsync(schemaSql);
}

// --- AUTH ---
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

// --- TASKS ---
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
        done: Boolean(r.done),
      }))
    );
  } catch (err) {
    res.status(500).json({ error: "Failed to load tasks" });
  }
});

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
      done: false,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to create task" });
  }
});

app.patch("/api/tasks/:id/toggle", async (req, res) => {
  try {
    await runAsync("UPDATE tasks SET done = CASE WHEN done = 0 THEN 1 ELSE 0 END WHERE id = ?", [
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to toggle task" });
  }
});

app.delete("/api/tasks/:id", async (req, res) => {
  try {
    await runAsync("DELETE FROM tasks WHERE id = ?", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete task" });
  }
});

// --- TIMETABLE ---
app.get("/api/timetable/:username", async (req, res) => {
  try {
    const rows = await allAsync(
      "SELECT * FROM timetable WHERE username = ? ORDER BY day_of_week, start_time",
      [req.params.username]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to load timetable" });
  }
});

app.post("/api/timetable", async (req, res) => {
  const {
    username,
    course_code = null,
    course_name,
    day_of_week,
    start_time,
    end_time,
    location = null,
  } = req.body;

  if (!username || !course_name || !day_of_week || !start_time || !end_time) {
    return res.status(400).json({ error: "Missing required timetable fields" });
  }

  try {
    const result = await runAsync(
      `INSERT INTO timetable
       (username, course_code, course_name, day_of_week, start_time, end_time, location)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [username, course_code, course_name, day_of_week, start_time, end_time, location]
    );
    const created = await getAsync("SELECT * FROM timetable WHERE id = ?", [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: "Failed to create timetable entry" });
  }
});

app.patch("/api/timetable/:id", async (req, res) => {
  const { course_code, course_name, day_of_week, start_time, end_time, location } = req.body;
  try {
    const existing = await getAsync("SELECT * FROM timetable WHERE id = ?", [req.params.id]);
    if (!existing) {
      return res.status(404).json({ error: "Timetable entry not found" });
    }
    await runAsync(
      `UPDATE timetable
       SET course_code = ?, course_name = ?, day_of_week = ?, start_time = ?, end_time = ?, location = ?
       WHERE id = ?`,
      [
        course_code ?? existing.course_code,
        course_name ?? existing.course_name,
        day_of_week ?? existing.day_of_week,
        start_time ?? existing.start_time,
        end_time ?? existing.end_time,
        location ?? existing.location,
        req.params.id,
      ]
    );
    const updated = await getAsync("SELECT * FROM timetable WHERE id = ?", [req.params.id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update timetable entry" });
  }
});

app.delete("/api/timetable/:id", async (req, res) => {
  try {
    const result = await runAsync("DELETE FROM timetable WHERE id = ?", [req.params.id]);
    if (!result.changes) return res.status(404).json({ error: "Entry not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete timetable entry" });
  }
});

// --- ATTENDANCE ---
app.get("/api/attendance/:username", async (req, res) => {
  try {
    const rows = await allAsync(
      "SELECT * FROM attendance WHERE username = ? ORDER BY course_name",
      [req.params.username]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to load attendance" });
  }
});

app.put("/api/attendance", async (req, res) => {
  const {
    username,
    course_name,
    attended = 0,
    total = 0,
    target_percentage = 75.0,
  } = req.body;

  if (!username || !course_name) {
    return res.status(400).json({ error: "username and course_name are required" });
  }

  try {
    await runAsync(
      `INSERT INTO attendance (username, course_name, attended, total, target_percentage, updated_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(username, course_name) DO UPDATE SET
         attended = excluded.attended,
         total = excluded.total,
         target_percentage = excluded.target_percentage,
         updated_at = CURRENT_TIMESTAMP`,
      [username, course_name, attended, total, target_percentage]
    );
    const record = await getAsync(
      "SELECT * FROM attendance WHERE username = ? AND course_name = ?",
      [username, course_name]
    );
    res.json(record);
  } catch (err) {
    res.status(500).json({ error: "Failed to save attendance" });
  }
});

app.delete("/api/attendance/:id", async (req, res) => {
  try {
    const result = await runAsync("DELETE FROM attendance WHERE id = ?", [req.params.id]);
    if (!result.changes) return res.status(404).json({ error: "Record not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete attendance record" });
  }
});

// --- EXAM TARGETS ---
app.get("/api/exam-targets/:username", async (req, res) => {
  try {
    const rows = await allAsync(
      "SELECT * FROM exam_targets WHERE username = ? ORDER BY exam_date ASC, id DESC",
      [req.params.username]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to load exam targets" });
  }
});

app.post("/api/exam-targets", async (req, res) => {
  const {
    username,
    exam_name,
    subject = null,
    exam_date = null,
    target_score = null,
    current_score = null,
    notes = null,
  } = req.body;

  if (!username || !exam_name) {
    return res.status(400).json({ error: "username and exam_name are required" });
  }

  try {
    const result = await runAsync(
      `INSERT INTO exam_targets
       (username, exam_name, subject, exam_date, target_score, current_score, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [username, exam_name, subject, exam_date, target_score, current_score, notes]
    );
    const created = await getAsync("SELECT * FROM exam_targets WHERE id = ?", [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: "Failed to create exam target" });
  }
});

app.patch("/api/exam-targets/:id", async (req, res) => {
  const { exam_name, subject, exam_date, target_score, current_score, notes } = req.body;
  try {
    const existing = await getAsync("SELECT * FROM exam_targets WHERE id = ?", [req.params.id]);
    if (!existing) {
      return res.status(404).json({ error: "Exam target not found" });
    }
    await runAsync(
      `UPDATE exam_targets
       SET exam_name = ?, subject = ?, exam_date = ?, target_score = ?, current_score = ?, notes = ?
       WHERE id = ?`,
      [
        exam_name ?? existing.exam_name,
        subject ?? existing.subject,
        exam_date ?? existing.exam_date,
        target_score ?? existing.target_score,
        current_score ?? existing.current_score,
        notes ?? existing.notes,
        req.params.id,
      ]
    );
    const updated = await getAsync("SELECT * FROM exam_targets WHERE id = ?", [req.params.id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update exam target" });
  }
});

app.delete("/api/exam-targets/:id", async (req, res) => {
  try {
    const result = await runAsync("DELETE FROM exam_targets WHERE id = ?", [req.params.id]);
    if (!result.changes) return res.status(404).json({ error: "Exam target not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete exam target" });
  }
});

// --- CLUB EVENTS ---
app.get("/api/club-events/:username", async (req, res) => {
  try {
    const rows = await allAsync(
      "SELECT * FROM club_events WHERE username = ? ORDER BY event_date ASC, id DESC",
      [req.params.username]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to load club events" });
  }
});

app.post("/api/club-events", async (req, res) => {
  const {
    username,
    club_name,
    title,
    event_date,
    location = null,
    rsvp_status = "going",
    notes = null,
  } = req.body;

  if (!username || !club_name || !title || !event_date) {
    return res.status(400).json({ error: "Missing required club event fields" });
  }

  try {
    const result = await runAsync(
      `INSERT INTO club_events
       (username, club_name, title, event_date, location, rsvp_status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [username, club_name, title, event_date, location, rsvp_status, notes]
    );
    const created = await getAsync("SELECT * FROM club_events WHERE id = ?", [result.lastID]);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: "Failed to create club event" });
  }
});

app.patch("/api/club-events/:id", async (req, res) => {
  const { club_name, title, event_date, location, rsvp_status, notes } = req.body;
  try {
    const existing = await getAsync("SELECT * FROM club_events WHERE id = ?", [req.params.id]);
    if (!existing) {
      return res.status(404).json({ error: "Club event not found" });
    }
    await runAsync(
      `UPDATE club_events
       SET club_name = ?, title = ?, event_date = ?, location = ?, rsvp_status = ?, notes = ?
       WHERE id = ?`,
      [
        club_name ?? existing.club_name,
        title ?? existing.title,
        event_date ?? existing.event_date,
        location ?? existing.location,
        rsvp_status ?? existing.rsvp_status,
        notes ?? existing.notes,
        req.params.id,
      ]
    );
    const updated = await getAsync("SELECT * FROM club_events WHERE id = ?", [req.params.id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update club event" });
  }
});

app.delete("/api/club-events/:id", async (req, res) => {
  try {
    const result = await runAsync("DELETE FROM club_events WHERE id = ?", [req.params.id]);
    if (!result.changes) return res.status(404).json({ error: "Event not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete club event" });
  }
});

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`LeafTask backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err.message);
    process.exit(1);
  });
