const API_BASE = "http://localhost:3000/api";

const STORAGE_KEY = 'leaftask_intro_seen_v29';
const ACTIVE_USER_STORAGE = 'leaftask_active_username';
const THEME_STORAGE = 'leaftask_theme_mode';
const RAINBOW_STORAGE = 'leaftask_rainbow_borders';

let currentUsername = sessionStorage.getItem(ACTIVE_USER_STORAGE) || "guest";
let tasks = [];
let timetable = [];
let attendance = [];
let clubs = [];

const $ = id => document.getElementById(id);

function openLoginOrHome() {
  const activeUser = sessionStorage.getItem(ACTIVE_USER_STORAGE);
  if (activeUser) {
    loadWorkspace(activeUser);
  } else {
    $('auth-overlay').style.opacity = '1';$('auth-overlay').style.display = 'flex';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const hasSeenIntro = localStorage.getItem(STORAGE_KEY);

  const savedTheme = localStorage.getItem(THEME_STORAGE) || 'night';
  if (savedTheme === 'day') {
    document.documentElement.setAttribute('data-theme', 'day');
    $('themeToggle').checked = true;
  }

  const savedRainbow = localStorage.getItem(RAINBOW_STORAGE);
  if (savedRainbow === 'off') {
    $('rainbowToggle').checked = false;
    applyBorderStyles(false);
  } else {
    $('rainbowToggle').checked = true;
    applyBorderStyles(true);
  }

  if (hasSeenIntro === 'true') {
    $('intro-overlay').style.display = 'none';
    openLoginOrHome();
  }
});

/* --- THEME & BORDER CONTROLS --- */
function applyBorderStyles(isRainbow) {
  const cards = document.querySelectorAll('.card');
  cards.forEach(c => {
    if (isRainbow) {
      c.className = c.className.replace('solid-lime-border', 'rainbow-border');
      if (!c.classList.contains('rainbow-border')) c.classList.add('rainbow-border');
    } else {
      c.className = c.className.replace('rainbow-border', 'solid-lime-border');
      if (!c.classList.contains('solid-lime-border')) c.classList.add('solid-lime-border');
    }
  });
}

function toggleThemeMode() {
  const isDay = $('themeToggle').checked;
  if (isDay) {
    document.documentElement.setAttribute('data-theme', 'day');
    localStorage.setItem(THEME_STORAGE, 'day');
  } else {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem(THEME_STORAGE, 'night');
  }
}

function toggleRainbowBorders() {
  const isRainbowOn = $('rainbowToggle').checked;
  if (isRainbowOn) {
    localStorage.setItem(RAINBOW_STORAGE, 'on');
    applyBorderStyles(true);
  } else {
    localStorage.setItem(RAINBOW_STORAGE, 'off');
    applyBorderStyles(false);
  }
}

/* --- AUTHENTICATION (CONNECTED TO BACKEND / leaf.db) --- */
async function handleCreateAccount() {
  const user = $('newUserInput').value.trim();
  const pass = $('newPassInput').value.trim();
  const errorDiv = $('auth-error');

  if (!user || !pass) {
    errorDiv.textContent = "Username and password cannot be empty!";
    errorDiv.style.display = 'block';
    return;
  }
  if (pass.length < 6) {
    errorDiv.textContent = "Password must be at least 6 characters long!";
    errorDiv.style.display = 'block';
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: user, password: pass })
    });
    const data = await res.json();

    if (!res.ok) {
      errorDiv.textContent = data.error || "Username already exists or registration failed!";
      errorDiv.style.display = 'block';
      return;
    }

    errorDiv.style.display = 'none';
    sessionStorage.setItem(ACTIVE_USER_STORAGE, user);
    closeAuthAndOpenApp(user);
  } catch (err) {
    errorDiv.textContent = "Cannot connect to backend server (http://localhost:3000).";
    errorDiv.style.display = 'block';
  }
}

async function handleLoginAccount() {
  const user = $('existingUserInput').value.trim();
  const pass = $('existingPassInput').value.trim();
  const errorDiv = $('auth-error');

  if (!user || !pass) {
    errorDiv.textContent = "Please enter both username and password!";
    errorDiv.style.display = 'block';
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: user, password: pass })
    });
    const data = await res.json();

    if (!res.ok) {
      errorDiv.textContent = data.error || "Invalid username or incorrect password!";
      errorDiv.style.display = 'block';
      return;
    }

    errorDiv.style.display = 'none';
    sessionStorage.setItem(ACTIVE_USER_STORAGE, user);
    closeAuthAndOpenApp(user);
  } catch (err) {
    errorDiv.textContent = "Cannot connect to backend server (http://localhost:3000).";
    errorDiv.style.display = 'block';
  }
}

function closeAuthAndOpenApp(user) {
  const overlay = $('auth-overlay');
  overlay.style.opacity = '0';
  setTimeout(() => {
    overlay.style.display = 'none';
    loadWorkspace(user);
  }, 500);
}

function logoutWorkspace() {
  sessionStorage.removeItem(ACTIVE_USER_STORAGE);
  location.reload();
}

/* --- PROFILE MODAL LOGIC --- */
function openModal(modalId) {
  if (modalId === 'profile-modal') {
    $('modalUsername').textContent = `@${currentUsername}`;
    $('modalTaskCount').textContent = tasks.length;
    $('newChangePass').value = '';$('profile-msg').textContent = '';
  }
  $(modalId).style.display = 'flex';
}

function closeModal(modalId) {
  $(modalId).style.display = 'none';
}

function handleChangePassword() {
  const newPass = $('newChangePass').value.trim();
  const msgDiv = $('profile-msg');

  if (!newPass || newPass.length < 6) {
    msgDiv.style.color = '#ff6b6b';
    msgDiv.textContent = "Password must be at least 6 characters!";
    return;
  }

  localStorage.setItem('leaftask_pwd_' + currentUsername, newPass);
  msgDiv.style.color = '#00ff66';
  msgDiv.textContent = "Password updated successfully!";
  setTimeout(() => { closeModal('profile-modal'); }, 1200);
}

/* --- TIMETABLE, ATTENDANCE & CLUBS DATA LOGIC --- */
function loadExtraData() {
  timetable = JSON.parse(localStorage.getItem('leaftask_tt_' + currentUsername) || "[]");
  attendance = JSON.parse(localStorage.getItem('leaftask_att_' + currentUsername) || "[]");
  clubs = JSON.parse(localStorage.getItem('leaftask_clubs_' + currentUsername) || "[]");

  const savedExamName = localStorage.getItem('leaftask_exname_' + currentUsername) || "";
  const savedExamDate = localStorage.getItem('leaftask_exdate_' + currentUsername) || "";
  if (savedExamName) $('examNameInput').value = savedExamName;
  if (savedExamDate) $('examDateInput').value = savedExamDate;
  updateExamCountdown();

  renderTimetable();
  renderAttendance();
  renderClubs();
}

function saveExtraData() {
  localStorage.setItem('leaftask_tt_' + currentUsername, JSON.stringify(timetable));
  localStorage.setItem('leaftask_att_' + currentUsername, JSON.stringify(attendance));
  localStorage.setItem('leaftask_clubs_' + currentUsername, JSON.stringify(clubs));
}

function saveExamTarget() {
  const name = $('examNameInput').value.trim();
  const date = $('examDateInput').value;
  localStorage.setItem('leaftask_exname_' + currentUsername, name);
  localStorage.setItem('leaftask_exdate_' + currentUsername, date);
  updateExamCountdown();
}

function updateExamCountdown() {
  const name = $('examNameInput').value.trim();
  const date = $('examDateInput').value;
  const titleDisp = $('examTitleDisplay');
  const daysDisp = $('examDaysDisplay');

  if (!date) {
    titleDisp.textContent = name || "No exam set";
    daysDisp.textContent = "-- days";
    return;
  }

  titleDisp.textContent = name || "Upcoming Exam";
  const diffDays = Math.ceil((new Date(date + "T00:00:00") - new Date()) / (1000 * 60 * 60 * 24));
  daysDisp.textContent = diffDays >= 0 ? `${diffDays} days left` : "Exam passed";
}

$('examNameInput').oninput = saveExamTarget;

function addTimetableEntry() {
  const day = $('ttDay').value.trim();
  const sub = $('ttSubject').value.trim();
  if (!day || !sub) return;

  timetable.push({ id: crypto.randomUUID(), day, sub });
  saveExtraData();
  $('ttDay').value = '';$('ttSubject').value = '';
  renderTimetable();
}

function removeTimetable(id) {
  timetable = timetable.filter(x => x.id !== id);
  saveExtraData();
  renderTimetable();
}

function renderTimetable() {
  const list = $('timetableList');
  if (!timetable.length) {
    list.innerHTML = `<div style="text-align:center; padding:15px; color:#777; font-size:12px;">No schedule added yet.</div>`;
    return;
  }
  list.innerHTML = timetable.map(item => `
    <div class="mini-item">
      <div><b>[${escapeHtml(item.day)}]</b> ${escapeHtml(item.sub)}</div>
      <button style="background:transparent; color:#ff3366; border:none; cursor:pointer; font-weight:bold;" onclick="removeTimetable('${item.id}')">✕</button>
    </div>
  `).join('');
}

function addAttendanceEntry() {
  const subject = $('attSubject').value.trim();
  const attended = parseInt($('attAttended').value) || 0;
  const total = parseInt($('attTotal').value) || 0;
  if (!subject || total <= 0) return;

  attendance.push({ id: crypto.randomUUID(), subject, attended, total });
  saveExtraData();
  $('attSubject').value = '';
  $('attAttended').value = '';$('attTotal').value = '';
  renderAttendance();
}

function removeAttendance(id) {
  attendance = attendance.filter(x => x.id !== id);
  saveExtraData();
  renderAttendance();
}

function renderAttendance() {
  const list = $('attendanceList');
  if (!attendance.length) {
    list.innerHTML = `<div style="text-align:center; padding:15px; color:#777; font-size:12px;">No attendance tracked yet.</div>`;
    return;
  }
  list.innerHTML = attendance.map(item => {
    const pct = item.total > 0 ? ((item.attended / item.total) * 100).toFixed(1) : 0;
    const isLow = pct < 75;
    const color = isLow ? '#ff3366' : '#00ff66';
    return `
      <div class="mini-item">
        <div>
          <b>${escapeHtml(item.subject)}</b> ${isLow ? '<span class="alert-badge">⚠️ Low Attendance!</span>' : ''}<br>
          <span style="font-size:11px; color:#aaa;">${item.attended}/${item.total} classes</span>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="color: ${color}; font-weight:bold;">${pct}%</span>
          <button style="background:transparent; color:#ff3366; border:none; cursor:pointer; font-weight:bold;" onclick="removeAttendance('${item.id}')">✕</button>
        </div>
      </div>
    `;
  }).join('');
}

function addClubEventEntry() {
  const club = $('clubName').value.trim();
  const event = $('clubEvent').value.trim();
  const date = $('clubDate').value;
  if (!club || !event) return;

  clubs.push({ id: crypto.randomUUID(), club, event, date });
  saveExtraData();
  $('clubName').value = '';
  $('clubEvent').value = '';$('clubDate').value = '';
  renderClubs();
}

function removeClubEvent(id) {
  clubs = clubs.filter(x => x.id !== id);
  saveExtraData();
  renderClubs();
}

function renderClubs() {
  const modalList = $('clubsList');
  const dashList = $('dashboardClubsList');

  const htmlContent = !clubs.length ? `<div style="text-align:center; padding:15px; color:#777; font-size:12px;">No upcoming club events.</div>` :
    clubs.map(item => `
      <div class="mini-item">
        <div>
          <span style="color: #00ff66; font-weight:bold;">[${escapeHtml(item.club)}]</span> ${escapeHtml(item.event)}<br>
          ${item.date ? `<span style="font-size:11px; color:#aaa;">📅 ${item.date}</span>` : ''}
        </div>
        <button style="background:transparent; color:#ff3366; border:none; cursor:pointer; font-weight:bold;" onclick="removeClubEvent('${item.id}')">✕</button>
      </div>
    `).join('');

  if (modalList) modalList.innerHTML = htmlContent;
  if (dashList) dashList.innerHTML = htmlContent;
}

/* --- INTRO MINI-GAME & STORY --- */
let dragCount = 0;
const maxDrags = 3;
let currentPhase = 'game';

const garbage = $('garbage-target');
const dustbin = $('dustbin');
const instruction = $('instruction-text');
const gameContainer = $('game-container');
const postGameMsg = $('post-game-message');
const cinematicBox = $('cinematic-text-box');
const actionBtn = $('dynamic-action-btn');

garbage.addEventListener('dragstart', (e) => {
  e.dataTransfer.setData('text/plain', 'garbage');
});

dustbin.addEventListener('dragover', (e) => { e.preventDefault(); });
dustbin.addEventListener('drop', (e) => { e.preventDefault(); processDrag(); });

function processDrag() {
  if (currentPhase !== 'game') return;
  dragCount++;
  if (dragCount === 1) {
    instruction.innerHTML = "Just one more pending task... totally fine.<br><span style='font-size:0.9rem; color:#aaaaaa;'>Drag the next file!</span>";
    garbage.innerHTML = "📘";
  } else if (dragCount === 2) {
    instruction.innerHTML = "Wait, when was this deadline actually due?!<br><span style='font-size:0.9rem; color:#aaaaaa;'>Drag the final notification!</span>";
    garbage.innerHTML = "⏰";
  } else if (dragCount >= maxDrags) {
    instruction.innerHTML = "Another surprise notification? Are you kidding me?";
    currentPhase = 'post-game';
    setTimeout(() => {
      gameContainer.style.display = 'none';
      postGameMsg.style.display = 'block';
      setTimeout(() => { postGameMsg.style.opacity = '1'; }, 50);
      actionBtn.innerText = "CONTINUE";
      actionBtn.style.display = 'block';
    }, 1500);
  }
}

actionBtn.addEventListener('click', () => {
  if (currentPhase === 'post-game') {
    currentPhase = 'story';
    postGameMsg.style.opacity = '0';
    setTimeout(() => {
      postGameMsg.style.display = 'none';
      cinematicBox.style.display = 'block';
      playStorySequence();
    }, 500);
    actionBtn.style.display = 'none';
  } else if (currentPhase === 'story-ended') {
    finishIntroAndPromptAuth();
  }
});

function playStorySequence() {
  setTimeout(() => {
    cinematicBox.style.opacity = '1';
    cinematicBox.innerHTML = "Why does daily chaos <b>never end</b>?";
  }, 500);
  setTimeout(() => { cinematicBox.style.opacity = '0'; }, 3500);
  setTimeout(() => {
    cinematicBox.innerHTML = "Because endless tasks, deadlines, and priorities keep piling up all at once...";
    cinematicBox.style.opacity = '1';
  }, 4200);
  setTimeout(() => { cinematicBox.style.opacity = '0'; }, 7500);
  setTimeout(() => {
    cinematicBox.innerHTML = "So instead of stressing out, take control with <b>LeafTask!</b>";
    cinematicBox.style.opacity = '1';
  }, 8200);
  setTimeout(() => {
    currentPhase = 'story-ended';
    actionBtn.innerText = "PROCEED TO LOGIN ➔";
    actionBtn.style.display = 'block';
  }, 11500);
}

function finishIntroAndPromptAuth() {
  localStorage.setItem(STORAGE_KEY, 'true');
  const intro = $('intro-overlay');
  intro.style.opacity = '0';
  setTimeout(() => {
    intro.style.display = 'none';
    openLoginOrHome();
  }, 600);
}

function skipIntro() {
  finishIntroAndPromptAuth();
}

async function loadWorkspace(user) {
  currentUsername = user;
  try {
    const res = await fetch(`${API_BASE}/tasks/${encodeURIComponent(user)}`);
    tasks = res.ok ? await res.json() : [];
  } catch (err) {
    console.error("Failed to fetch tasks from backend:", err);
    tasks = [];
  }

  loadExtraData();

  const main = $('main-content');
  main.style.display = 'block';
  main.style.opacity = '1';
  document.body.style.overflow = 'auto';
  render();
  setTimeout(() => { $('intro-popup').style.display = 'flex'; }, 1000);
}

function resetIntro() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(ACTIVE_USER_STORAGE);
  location.reload();
}

function closePopup1() {
  $('intro-popup').style.display = 'none';
  setTimeout(() => { $('crew-popup').style.display = 'flex'; }, 400);
}
function closePopup2() { $('crew-popup').style.display = 'none'; }

/* --- REPEAT TASK UI --- */
const repeatToggle = $('repeatToggle');
const repeatOptions = $('repeatOptions');
const repeatFrequency = $('repeatFrequency');
const customRow = $('customRow');

repeatToggle.onchange = () => {
  if (repeatToggle.checked) { repeatOptions.classList.add('show'); }
  else { repeatOptions.classList.remove('show'); customRow.classList.remove('show'); }
};
repeatFrequency.onchange = () => {
  if (repeatFrequency.value === 'custom') { customRow.classList.add('show'); }
  else { customRow.classList.remove('show'); }
};

/* --- LEAFTASK APP SCRIPT (CONNECTED TO BACKEND / leaf.db) --- */
function updateDateTime() {
  const now = new Date();
  $("today").textContent = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
updateDateTime();
setInterval(updateDateTime, 1000);

function aiPriority(title, notes, due) {
  const text = (title + " " + notes).toLowerCase();
  let score = 0;
  ["urgent","asap","today","deadline","exam","interview","payment","submit","critical","important","client","meeting"].forEach(w => { if (text.includes(w)) score += 3; });
  ["tomorrow","soon","project","prepare","finish","review","call"].forEach(w => { if (text.includes(w)) score += 1; });
  if (due) {
    const days = (new Date(due + "T23:59:59") - new Date()) / 86400000;
    if (days < 1) score += 4; else if (days < 3) score += 3; else if (days < 7) score += 1;
  }
  return score >= 5 ? "high" : score >= 2 ? "medium" : "low";
}

function priorityLabel(p) {
  const safe = p || "medium";
  return safe.charAt(0).toUpperCase() + safe.slice(1);
}

$("aiSuggest").onclick = () => {
  const title = $("title").value.trim();
  const notes = $("notes").value.trim();
  if (!title) { $("title").focus(); return; }
  const p = aiPriority(title, notes, $("due").value);
  $("priority").value = p;
  $("aiBox").classList.add("show");
  $("aiText").textContent = `I'd mark "${title}" as ${priorityLabel(p)} priority based on its wording and deadline.`;
};

$("taskForm").onsubmit = async e => {
  e.preventDefault();
  const title = $("title").value.trim();
  const notes = $("notes").value.trim();
  const due = $("due").value;
  const reminder = $("reminder").value;
  const chosen = $("priority").value;
  const priority = chosen === "auto" ? aiPriority(title, notes, due) : chosen;

  let repeatInfo = null;
  if ($("repeatToggle").checked) {
    const freq = $("repeatFrequency").value;
    repeatInfo = freq === 'custom' ? `Every ${$("customDays").value || 1} days` : freq === 'daily' ? 'Every Day' : 'Every Week';
  }

  try {
    const res = await fetch(`${API_BASE}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: currentUsername,
        title,
        notes,
        due,
        reminder,
        priority,
        repeatInfo
      })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      tasks.unshift(data);
      e.target.reset();
      $("repeatOptions").classList.remove("show");
      $("customRow").classList.remove("show");
      $("aiBox").classList.remove("show");
      render();
    } else {
      alert(data.error || `Backend error (${res.status}): Could not save task.`);
    }
  } catch (err) {
    console.error("Task submit error:", err);
    alert("Could not reach backend server (http://localhost:3000).");
  }
};

async function toggle(id) {
  try {
    const res = await fetch(`${API_BASE}/tasks/${id}/toggle`, { method: "PATCH" });
    if (res.ok) {
      const t = tasks.find(x => String(x.id) === String(id));
      if (t) t.done = !t.done;
      render();
    }
  } catch (err) {
    console.error("Failed to toggle task:", err);
  }
}

async function removeTask(id) {
  try {
    const res = await fetch(`${API_BASE}/tasks/${id}`, { method: "DELETE" });
    if (res.ok) {
      tasks = tasks.filter(t => String(t.id) !== String(id));
      render();
    }
  } catch (err) {
    console.error("Failed to delete task:", err);
  }
}

function render() {
  const q = $("search").value.toLowerCase().trim();
  const f = $("filter").value;
  const visible = tasks.filter(t => {
    const titleStr = t.title || "";
    const notesStr = t.notes || "";
    const pStr = t.priority || "medium";
    const matchesQ = !q || (titleStr + " " + notesStr).toLowerCase().includes(q);
    const matchesF = f === "all" || (f === "active" && !t.done) || (f === "done" && t.done) || (f === "high" && pStr === "high");
    return matchesQ && matchesF;
  });

  const priorityWeight = { high: 3, medium: 2, low: 1 };
  visible.sort((a, b) => (priorityWeight[b.priority || "medium"] || 0) - (priorityWeight[a.priority || "medium"] || 0));

  $("totalStat").textContent = `${tasks.length} total`;
  $("openStat").textContent = `${tasks.filter(t => !t.done).length} open`;
  $("highStat").textContent = `${tasks.filter(t => (t.priority || "medium") === "high" && !t.done).length} high priority`;

  if (!visible.length) {
    $("taskList").innerHTML = `<div class="empty">No tasks here yet for [<b>@${currentUsername}</b>].<br>Add your first task on the left.</div>`;
    return;
  }

  $("taskList").innerHTML = visible.map(t => {
    const pVal = t.priority || "medium";
    return `
    <article class="task ${t.done ? "done" : ""}">
      <button class="check ${t.done ? "checked" : ""}" onclick="toggle('${t.id}')" aria-label="Complete task">${t.done ? "✓" : ""}</button>
      <div>
        <div class="task-title">${escapeHtml(t.title || "Untitled Task")}</div>
        ${t.notes ? `<div class="task-note">${escapeHtml(t.notes)}</div>` : ""}
        <div class="meta">
          <span class="pill priority-${pVal}">${priorityLabel(pVal)} priority</span>
          ${t.due ? `<span class="pill">📅 ${new Date(t.due + "T12:00:00").toLocaleDateString(undefined, {month:"short", day:"numeric"})}</span>` : ""}
          ${t.reminder ? `<span class="pill reminder">⏰ ${new Date(t.reminder).toLocaleString([], {month:"short", day:"numeric", hour:"numeric", minute:"2-digit"})}</span>` : ""}
          ${t.repeatInfo ? `<span class="pill" style="background:#2a2a1a; color:#ffea80; border:1px solid #5c5122;">🔄 ${t.repeatInfo}</span>` : ""}
        </div>
      </div>
      <div class="actions">
        <button class="icon-btn" onclick="removeTask('${t.id}')" aria-label="Delete task">🗑</button>
      </div>
    </article>
  `;
  }).join("");
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
}

$("search").oninput = render;
$("filter").onchange = render;

function checkReminders() {
  const now = Date.now();
  tasks.forEach(t => {
    if (!t.done && t.reminder && !t.reminded && new Date(t.reminder).getTime() <= now) {
      t.reminded = true;
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("LeafTask reminder", { body: t.title });
      } else {
        alert("⏰ Reminder: " + t.title);
      }
      render();
    }
  });
}

if ("Notification" in window && Notification.permission === "default") {
  document.addEventListener("click", () => Notification.requestPermission(), {once:true});
}
setInterval(checkReminders, 15000);