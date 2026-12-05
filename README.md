# LeafTask — Full-Stack Student Task & Productivity Planner

LeafTask is a full-stack task manager and student workspace built with **HTML, CSS, and JavaScript** on the frontend, **Node.js and Express** on the backend, and **SQLite** for persistent storage. It includes an interactive intro sequence, keyword- and deadline-based AI priority suggestions, task CRUD operations, and student utilities (exam countdown, timetable, attendance tracker, and club events).

---

## Project Structure

```text
LeafTask/
├── Backend/
│   ├── server.js         # Express REST API & SQLite queries (port 3000)
│   ├── package.json      # Backend dependencies (express, cors, sqlite3)
│   └── package-lock.json # Locked dependency tree
├── DataBase/
│   ├── leaf.db           # SQLite database file (users & tasks tables)
│   └── data.sql          # Database schema / SQL reference
└── Frontend/
    ├── main.html         # Main UI layout, modals, and intro overlay
    ├── script.js         # Frontend logic, API calls, and UI rendering
    └── style.css         # Themes, borders, and layout styles
