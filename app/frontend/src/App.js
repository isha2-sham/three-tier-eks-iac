import React, { useState, useEffect, useMemo } from "react";
import "./App.css";
import plannerBg from "./assets/planner-bg.jpg";
import LoginPage from "./components/LoginPage";
import {
  SparkleIcon,
  CheckIcon,
  CopyIcon,
  EditIcon,
  TrashIcon,
  SearchIcon,
  CalendarIcon,
  TargetIcon,
  LogOutIcon,
  MenuIcon,
  CloseIcon,
} from "./components/Icons";
import {
  getTasks,
  addTask,
  updateTask,
  deleteTask,
  parseTaskText,
  getAiPlan,
} from "./services/taskServices";

const PRIORITIES = ["High", "Medium", "Low"];
const CATEGORIES = ["Study", "Work", "Personal", "Shopping", "Health", "Travel"];
const BG_MOODS = ["dusk", "crimson", "midnight"];
const PRIORITY_COLORS = { High: "#ef4444", Medium: "#f59e0b", Low: "#22c55e" };
const CATEGORY_COLORS = {
  Study: "#818cf8",
  Work: "#38bdf8",
  Personal: "#f472b6",
  Shopping: "#fb923c",
  Health: "#34d399",
  Travel: "#a78bfa",
};
const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };
const AI_EXAMPLES = [
  "Submit DBMS assignment tomorrow, high priority",
  "Review sprint PRs today, work",
  "Pick up groceries this evening, shopping",
];

const USER_STORAGE_KEY = "taskflow_user";
const MOOD_STORAGE_KEY = "taskflow_mood";

const readStoredUser = () => {
  try {
    const raw =
      localStorage.getItem(USER_STORAGE_KEY) || sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const readStoredMood = () => {
  try {
    const saved = localStorage.getItem(MOOD_STORAGE_KEY);
    return BG_MOODS.includes(saved) ? saved : "dusk";
  } catch {
    return "dusk";
  }
};

const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "TF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const catOf = (t) => t.category || "Personal";
const prioOf = (t) => t.priority || "Medium";
const pad = (n) => String(n).padStart(2, "0");
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dueKey = (t) => (t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : null);
const dueStatus = (t) => {
  const k = dueKey(t);
  if (!k || t.completed) return null;
  const today = todayKey();
  if (k < today) return "overdue";
  if (k === today) return "today";
  return "upcoming";
};
const formatDue = (k) =>
  new Date(`${k}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function Donut({ done, total }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  return (
    <svg viewBox="0 0 100 100" className="donut">
      <circle cx="50" cy="50" r={r} className="donut-bg" />
      {pct > 0 && (
        <circle
          cx="50"
          cy="50"
          r={r}
          className="donut-fg"
          strokeDasharray={`${pct * c} ${c}`}
          transform="rotate(-90 50 50)"
        />
      )}
      <text x="50" y="56" textAnchor="middle" className="donut-text">
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}

function BarRow({ label, count, max, color }) {
  return (
    <div className="bar-row">
      <span className="bar-label">{label}</span>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${(count / max) * 100}%`, background: color }} />
      </div>
      <span className="bar-count">{count}</span>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(readStoredUser);
  const [bgMood, setBgMood] = useState(readStoredMood);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bareMinimum, setBareMinimum] = useState(false);

  const [text, setText] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [category, setCategory] = useState("Personal");
  const [dueDate, setDueDate] = useState("");

  const [aiPrompt, setAiPrompt] = useState("");
  const [parsing, setParsing] = useState(false);
  const [aiPlan, setAiPlan] = useState("");
  const [aiSource, setAiSource] = useState("");
  const [planning, setPlanning] = useState(false);
  const [copiedPlan, setCopiedPlan] = useState(false);

  const [activeList, setActiveList] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [sortBy, setSortBy] = useState("Newest");
  const [search, setSearch] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({});

  useEffect(() => {
    try {
      localStorage.setItem(MOOD_STORAGE_KEY, bgMood);
    } catch {
      // Ignore storage quota errors
    }
  }, [bgMood]);

  useEffect(() => {
    if (user) {
      fetchTasks();
    }
  }, [user]);

  const handleLogin = (userData, remember) => {
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
    } catch {
      // Ignore storage errors
    }
    setLoading(true);
    setUser(userData);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setUser(null);
    setSidebarOpen(false);
    setEditingId(null);
    setError("");
  };

  const fetchTasks = async () => {
    try {
      const res = await getTasks();
      setTasks(Array.isArray(res.data) ? res.data : []);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not load tasks. Is the backend reachable?");
    } finally {
      setLoading(false);
    }
  };

  const handleAiSmartAdd = async (e) => {
    e.preventDefault();
    if (!aiPrompt.trim() || parsing) return;
    setParsing(true);
    try {
      const res = await parseTaskText(aiPrompt.trim());
      const data = res.data || {};
      const parsedTask = data.task || aiPrompt.trim();
      const parsedCategory = CATEGORIES.includes(data.category) ? data.category : "Personal";
      const parsedPriority = PRIORITIES.includes(data.priority) ? data.priority : "Medium";
      const parsedDue = data.dueDate ? String(data.dueDate).slice(0, 10) : null;

      const created = await addTask({
        task: parsedTask,
        category: parsedCategory,
        priority: parsedPriority,
        dueDate: parsedDue,
      });
      setTasks((prev) => [...prev, created.data]);
      setAiPrompt("");
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not create task with AI.");
    } finally {
      setParsing(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (planning) return;
    setPlanning(true);
    try {
      const res = await getAiPlan({});
      setAiPlan(res.data?.plan || "");
      setAiSource(res.data?.source || "");
      setCopiedPlan(false);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not generate AI focus plan.");
    } finally {
      setPlanning(false);
    }
  };

  const handleCopyPlan = async () => {
    if (!aiPlan) return;
    try {
      await navigator.clipboard.writeText(aiPlan);
      setCopiedPlan(true);
      setTimeout(() => setCopiedPlan(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const res = await addTask({
        task: text.trim(),
        priority,
        category,
        dueDate: dueDate || null,
      });
      setTasks((prev) => [...prev, res.data]);
      setText("");
      setDueDate("");
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not add the task.");
    }
  };

  const duplicateTask = async (t) => {
    try {
      const res = await addTask({
        task: t.task,
        priority: prioOf(t),
        category: catOf(t),
        dueDate: dueKey(t) || null,
      });
      setTasks((prev) => [...prev, res.data]);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not duplicate the task.");
    }
  };

  const clearCompleted = async () => {
    const done = tasks.filter((t) => t.completed);
    if (!done.length) return;
    try {
      await Promise.all(done.map((t) => deleteTask(t._id)));
      setTasks((prev) => prev.filter((t) => !t.completed));
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not clear completed tasks.");
    }
  };

  const resetFilters = () => {
    setActiveList("All");
    setStatusFilter("All");
    setPriorityFilter("All");
    setSortBy("Newest");
    setSearch("");
    setBareMinimum(false);
  };

  const patchTask = async (id, changes) => {
    try {
      await updateTask(id, changes);
      setTasks((prev) => prev.map((t) => (t._id === id ? { ...t, ...changes } : t)));
      setError("");
      return true;
    } catch (err) {
      console.error(err);
      setError("Could not update the task.");
      return false;
    }
  };

  const toggle = (t) => patchTask(t._id, { completed: !t.completed });

  const remove = async (id) => {
    try {
      await deleteTask(id);
      setTasks((prev) => prev.filter((t) => t._id !== id));
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not delete the task.");
    }
  };

  const startEdit = (t) => {
    setEditingId(t._id);
    setDraft({
      task: t.task,
      priority: prioOf(t),
      category: catOf(t),
      dueDate: dueKey(t) || "",
    });
  };

  const saveEdit = async () => {
    if (!draft.task.trim()) return;
    const ok = await patchTask(editingId, {
      task: draft.task.trim(),
      priority: draft.priority,
      category: draft.category,
      dueDate: draft.dueDate || null,
    });
    if (ok) setEditingId(null);
  };

  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const overdue = tasks.filter((t) => dueStatus(t) === "overdue").length;
  const dueToday = tasks.filter((t) => dueStatus(t) === "today").length;
  const progress = total ? Math.round((completed / total) * 100) : 0;

  const hasActiveFilter =
    activeList !== "All" ||
    statusFilter !== "All" ||
    priorityFilter !== "All" ||
    sortBy !== "Newest" ||
    search.trim() !== "" ||
    bareMinimum;

  const oneThingTask = useMemo(() => {
    const active = tasks.filter((t) => !t.completed);
    if (!active.length) return null;
    return [...active].sort((a, b) => {
      const sa = dueStatus(a) === "overdue" ? 0 : dueStatus(a) === "today" ? 1 : 2;
      const sb = dueStatus(b) === "overdue" ? 0 : dueStatus(b) === "today" ? 1 : 2;
      if (sa !== sb) return sa - sb;
      return PRIORITY_RANK[prioOf(a)] - PRIORITY_RANK[prioOf(b)];
    })[0];
  }, [tasks]);

  const topThreeTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed)
      .sort((a, b) => PRIORITY_RANK[prioOf(a)] - PRIORITY_RANK[prioOf(b)])
      .slice(0, 3);
  }, [tasks]);

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => !t.completed && dueKey(t))
      .sort((a, b) => (dueKey(a) < dueKey(b) ? -1 : dueKey(a) > dueKey(b) ? 1 : 0))
      .slice(0, 5);
  }, [tasks]);

  const perCategory = CATEGORIES.map((c) => ({
    name: c,
    count: tasks.filter((t) => catOf(t) === c).length,
  }));
  const maxCat = Math.max(1, ...perCategory.map((c) => c.count));
  const perPriority = PRIORITIES.map((p) => ({
    name: p,
    count: tasks.filter((t) => prioOf(t) === p).length,
  }));
  const maxPrio = Math.max(1, ...perPriority.map((p) => p.count));

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (activeList !== "All" && catOf(t) !== activeList) return false;
      if (bareMinimum) {
        if (t.completed) return false;
        const st = dueStatus(t);
        if (prioOf(t) !== "High" && st !== "today" && st !== "overdue") return false;
      }
      if (statusFilter === "Active" && t.completed) return false;
      if (statusFilter === "Completed" && !t.completed) return false;
      if (statusFilter === "Overdue" && dueStatus(t) !== "overdue") return false;
      if (priorityFilter !== "All" && prioOf(t) !== priorityFilter) return false;
      if (q && !t.task.toLowerCase().includes(q)) return false;
      return true;
    });
    list.sort((a, b) => {
      if (!!a.completed !== !!b.completed) return a.completed ? 1 : -1;
      if (sortBy === "Due date") {
        const ka = dueKey(a);
        const kb = dueKey(b);
        if (ka && kb) return ka < kb ? -1 : ka > kb ? 1 : 0;
        if (ka) return -1;
        if (kb) return 1;
        return 0;
      }
      if (sortBy === "Priority") return PRIORITY_RANK[prioOf(a)] - PRIORITY_RANK[prioOf(b)];
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    return list;
  }, [tasks, activeList, bareMinimum, statusFilter, priorityFilter, sortBy, search]);

  if (!user) {
    return (
      <LoginPage
        onLogin={handleLogin}
        bgMood={bgMood}
        onChangeMood={setBgMood}
        moods={BG_MOODS}
      />
    );
  }

  const selectList = (listName) => {
    setActiveList(listName);
    setSidebarOpen(false);
  };

  const formattedDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div
      className={`app stranger-theme planner-theme mood--${bgMood}`}
      style={{ "--planner-bg": `url(${plannerBg})` }}
    >
      <div className="ambient-grid" aria-hidden="true" />

      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar--open" : ""}`}>
        <div className="sidebar-top-row">
          <div className="brand">
            <span className="brand-icon-badge">
              <SparkleIcon size={16} />
            </span>
            <div>
              <span className="brand-name stranger-title">TASKFLOW</span>
              <span className="brand-sub">Focus &amp; Task Studio</span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="stats">
          <div className="stat-card">
            <span className="stat-number">{total}</span>
            <span className="stat-label">Total</span>
          </div>
          <div className="stat-card stat-card--green">
            <span className="stat-number">{completed}</span>
            <span className="stat-label">Completed</span>
          </div>
          <div className="stat-card stat-card--amber">
            <span className="stat-number">{pending}</span>
            <span className="stat-label">Pending</span>
          </div>
          <div className="stat-card stat-card--red">
            <span className="stat-number">{overdue}</span>
            <span className="stat-label">Overdue</span>
          </div>
        </div>

        <div className="progress-section">
          <div className="progress-header">
            <span>Daily Progress</span>
            <span className="progress-pct">{progress}%</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <nav className="lists" aria-label="Task lists">
          <p className="legend-title">Lists</p>
          <button
            type="button"
            className={`list-btn ${activeList === "All" ? "list-btn--active" : ""}`}
            onClick={() => selectList("All")}
          >
            <span className="legend-dot" style={{ background: "#ff4d5a" }} />
            <span className="list-name">All tasks</span>
            <span className="legend-count">{total}</span>
          </button>
          {perCategory.map((c) => (
            <button
              key={c.name}
              type="button"
              className={`list-btn ${activeList === c.name ? "list-btn--active" : ""}`}
              onClick={() => selectList(c.name)}
            >
              <span className="legend-dot" style={{ background: CATEGORY_COLORS[c.name] }} />
              <span className="list-name">{c.name}</span>
              <span className="legend-count">{c.count}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar" aria-hidden="true">
              {getInitials(user.name)}
            </div>
            <div className="user-meta">
              <span className="user-name">{user.name}</span>
              <span className="user-email">{user.email}</span>
            </div>
            <button
              type="button"
              className="logout-icon-btn"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOutIcon size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        <div className="mobile-bar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <MenuIcon size={18} />
          </button>
          <div className="brand">
            <span className="brand-icon-badge">
              <SparkleIcon size={14} />
            </span>
            <span className="brand-name">TASKFLOW</span>
          </div>
          <button
            type="button"
            className="mobile-logout-btn"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOutIcon size={15} />
          </button>
        </div>

        <header className="header top-header-row">
          <div>
            <h1 className="page-title stranger-heading">
              {activeList === "All" ? "All Tasks" : `${activeList} List`}
            </h1>
            <p className="page-sub">
              Welcome back, <span className="page-sub-user">{user.name}</span> · {formattedDate}
            </p>
          </div>

          <div className="header-right-controls">
            <button
              type="button"
              className={`filter-btn bare-btn ${bareMinimum ? "filter-btn--active" : ""}`}
              onClick={() => setBareMinimum((v) => !v)}
            >
              {bareMinimum ? (
                <>
                  <CheckIcon size={14} />
                  <span>Bare minimum</span>
                </>
              ) : (
                <span>Bare minimum</span>
              )}
            </button>

            <div className="mood-switcher" role="group" aria-label="Background mood">
              {BG_MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`mood-btn ${bgMood === m ? "mood-btn--active" : ""}`}
                  onClick={() => setBgMood(m)}
                >
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </header>

        {error && <div className="error-banner">{error}</div>}

        <section className="planner-widgets-grid">
          <div className="card focus-spotlight-card">
            <div className="card-head-row">
              <span className="card-title card-title--accent">
                <TargetIcon size={14} />
                <span>One Thing Today</span>
              </span>
              {oneThingTask && (
                <span className="task-badge spotlight-pill">
                  {prioOf(oneThingTask)} · {catOf(oneThingTask)}
                </span>
              )}
            </div>
            {oneThingTask ? (
              <>
                <h2 className="focus-task-title">{oneThingTask.task}</h2>
                <div className="focus-task-actions">
                  <button
                    type="button"
                    className="add-btn btn-with-icon"
                    onClick={() => toggle(oneThingTask)}
                  >
                    <CheckIcon size={14} />
                    <span>Mark Done</span>
                  </button>
                  <button
                    type="button"
                    className="filter-btn"
                    onClick={() => startEdit(oneThingTask)}
                  >
                    Edit
                  </button>
                </div>
              </>
            ) : (
              <p className="card-empty-note">No active tasks right now. Add one below!</p>
            )}
          </div>

          <div className="card">
            <p className="card-title">Today’s Top 3 Priorities</p>
            {topThreeTasks.length === 0 ? (
              <p className="card-empty-note">All active priorities cleared.</p>
            ) : (
              <div className="top3-stack">
                {topThreeTasks.map((t, i) => (
                  <div key={t._id} className="top3-item">
                    <span className="top3-rank">#{i + 1}</span>
                    <span className="top3-text">{t.task}</span>
                    <button
                      type="button"
                      className="icon-btn icon-btn--check"
                      title="Complete"
                      aria-label={`Complete ${t.task}`}
                      onClick={() => toggle(t)}
                    >
                      <CheckIcon size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <p className="card-title card-title--row">
              <CalendarIcon size={14} />
              <span>Scheduled &amp; Deadlines</span>
            </p>
            {upcomingDeadlines.length === 0 ? (
              <p className="card-empty-note">No upcoming due dates set.</p>
            ) : (
              <div className="schedule-stack">
                {upcomingDeadlines.map((t) => {
                  const st = dueStatus(t);
                  return (
                    <div key={t._id} className="schedule-item">
                      <span className={`due due--${st || "plain"}`}>{formatDue(dueKey(t))}</span>
                      <span className="schedule-item-title">{t.task}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="overview">
          <div className="card">
            <p className="card-title">Completion</p>
            <div className="donut-wrap">
              <Donut done={completed} total={total} />
              <div className="donut-legend">
                <div>
                  <b>{completed}</b> of <b>{total}</b> done
                </div>
                <div>
                  <b>{overdue}</b> overdue
                </div>
                <div>
                  <b>{dueToday}</b> due today
                </div>
              </div>
            </div>
          </div>
          <div className="card">
            <p className="card-title">By list</p>
            {perCategory.map((c) => (
              <BarRow
                key={c.name}
                label={c.name}
                count={c.count}
                max={maxCat}
                color={CATEGORY_COLORS[c.name]}
              />
            ))}
          </div>
          <div className="card">
            <p className="card-title">By priority</p>
            {perPriority.map((p) => (
              <BarRow
                key={p.name}
                label={p.name}
                count={p.count}
                max={maxPrio}
                color={PRIORITY_COLORS[p.name]}
              />
            ))}
          </div>
        </section>

        <section className="card ai-hub-card">
          <div className="ai-hub-header">
            <div>
              <p className="card-title card-title--accent" style={{ marginBottom: "4px" }}>
                <SparkleIcon size={14} />
                <span>Hawkins AI &amp; Quick Brain Dump</span>
              </p>
              <small className="ai-hub-subtitle">
                Dump a rough thought to parse &amp; create a task, or generate your daily focus plan.
              </small>
            </div>
            <button
              type="button"
              className="add-btn stranger-btn-outline btn-with-icon"
              onClick={handleGeneratePlan}
              disabled={planning}
            >
              <SparkleIcon size={14} />
              <span>{planning ? "Scanning..." : "Generate Focus Plan"}</span>
            </button>
          </div>

          <form className="add-form ai-add-form" onSubmit={handleAiSmartAdd}>
            <input
              className="add-input"
              type="text"
              placeholder='Brain dump / Smart Add: e.g. "Submit DBMS assignment tomorrow, high priority"'
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
            <button className="add-btn" type="submit" disabled={parsing}>
              {parsing ? "Adding..." : "AI Smart Add"}
            </button>
          </form>

          <div className="ai-examples">
            <span className="ai-examples-label">Try:</span>
            {AI_EXAMPLES.map((sample) => (
              <button
                key={sample}
                type="button"
                className="ai-chip"
                onClick={() => setAiPrompt(sample)}
              >
                {sample}
              </button>
            ))}
          </div>

          {aiPlan && (
            <div className="ai-plan-output">
              <div className="ai-plan-top">
                <span>{aiSource ? `Source: ${aiSource}` : "Focus Plan"}</span>
                <div className="ai-plan-actions">
                  <button type="button" className="ai-clear-btn" onClick={handleCopyPlan}>
                    {copiedPlan ? "Copied" : "Copy"}
                  </button>
                  <button type="button" className="ai-clear-btn" onClick={() => setAiPlan("")}>
                    Dismiss
                  </button>
                </div>
              </div>
              <pre>{aiPlan}</pre>
            </div>
          )}
        </section>

        <section className="card composer-card">
          <form className="add-form composer-form" onSubmit={handleAdd}>
            <input
              className="add-input"
              type="text"
              placeholder="Manual add: What needs to be done?"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <select
              className="priority-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Task category"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              className="priority-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Task priority"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="date"
              className="date-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="Due date"
            />
            <button className="add-btn" type="submit">
              Add Task
            </button>
          </form>
        </section>

        <div className="toolbar">
          <div className="filters">
            {["All", "Active", "Completed", "Overdue"].map((f) => (
              <button
                key={f}
                type="button"
                className={`filter-btn ${statusFilter === f ? "filter-btn--active" : ""}`}
                onClick={() => setStatusFilter(f)}
              >
                {f}
              </button>
            ))}
            {hasActiveFilter && (
              <button type="button" className="filter-btn" onClick={resetFilters}>
                Reset
              </button>
            )}
            {completed > 0 && (
              <button type="button" className="filter-btn clear-done-btn" onClick={clearCompleted}>
                Clear Done ({completed})
              </button>
            )}
          </div>
          <div className="toolbar-right">
            <div className="search-wrap">
              <span className="search-icon">
                <SearchIcon size={14} />
              </span>
              <input
                className="search-input"
                type="text"
                placeholder="Search tasks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <CloseIcon size={12} />
                </button>
              )}
            </div>
            <select
              className="small-select"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
            >
              <option value="All">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              className="small-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort tasks"
            >
              <option value="Newest">Sort: Newest</option>
              <option value="Due date">Sort: Due date</option>
              <option value="Priority">Sort: Priority</option>
            </select>
          </div>
        </div>

        <div className="task-list-meta">
          <span>
            Showing <b>{visible.length}</b> of <b>{total}</b> tasks
          </span>
          {bareMinimum && <span className="meta-pill">Bare Minimum active</span>}
        </div>

        <div className="task-list">
          {loading ? (
            <div className="empty card">Loading tasks...</div>
          ) : visible.length === 0 ? (
            <div className="empty card">
              <span className="empty-icon">
                <TargetIcon size={28} />
              </span>
              <p>{total === 0 ? "No tasks yet. Add one above!" : "No tasks match your filters."}</p>
            </div>
          ) : (
            visible.map((t) => {
              if (t._id === editingId) {
                return (
                  <div key={t._id} className="task-card task-card--edit">
                    <div
                      className="task-priority-bar"
                      style={{ background: PRIORITY_COLORS[draft.priority] }}
                    />
                    <div className="edit-grid">
                      <input
                        className="add-input"
                        value={draft.task}
                        onChange={(e) => setDraft({ ...draft, task: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                      />
                      <select
                        className="priority-select"
                        value={draft.category}
                        onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <select
                        className="priority-select"
                        value={draft.priority}
                        onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        className="date-input"
                        value={draft.dueDate}
                        onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
                      />
                      <button type="button" className="btn-save" onClick={saveEdit}>
                        Save
                      </button>
                      <button type="button" className="btn-cancel" onClick={() => setEditingId(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              }

              const status = dueStatus(t);
              const dk = dueKey(t);
              let dueLabel = null;
              if (dk) {
                if (status === "overdue") dueLabel = `Overdue · ${formatDue(dk)}`;
                else if (status === "today") dueLabel = "Due today";
                else dueLabel = `Due ${formatDue(dk)}`;
              }
              const pc = PRIORITY_COLORS[prioOf(t)];
              const cc = CATEGORY_COLORS[catOf(t)];

              return (
                <div
                  key={t._id}
                  className={`task-card ${t.completed ? "task-card--done" : ""}`}
                >
                  <div className="task-priority-bar" style={{ background: pc }} />
                  <input
                    type="checkbox"
                    className="task-check"
                    checked={!!t.completed}
                    onChange={() => toggle(t)}
                    aria-label={`Mark "${t.task}" as ${t.completed ? "incomplete" : "complete"}`}
                  />
                  <div className="task-content">
                    <p className="task-text">{t.task}</p>
                    <div className="task-meta">
                      <span className="task-badge" style={{ background: `${pc}20`, color: pc }}>
                        {prioOf(t)}
                      </span>
                      <span className="task-badge" style={{ background: `${cc}20`, color: cc }}>
                        {catOf(t)}
                      </span>
                      {dueLabel && <span className={`due due--${status || "plain"}`}>{dueLabel}</span>}
                    </div>
                  </div>
                  <div className="task-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Duplicate"
                      aria-label="Duplicate task"
                      onClick={() => duplicateTask(t)}
                    >
                      <CopyIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit"
                      aria-label="Edit task"
                      onClick={() => startEdit(t)}
                    >
                      <EditIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="delete-btn"
                      title="Delete"
                      aria-label="Delete task"
                      onClick={() => remove(t._id)}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
