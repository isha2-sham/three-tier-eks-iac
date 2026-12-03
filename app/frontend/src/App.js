import React, { useState, useEffect, useMemo } from "react";
import "./App.css";
import plannerBg from "./assets/planner-bg.jpg";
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
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [apiLatency, setApiLatency] = useState(null);
  const [aiLatency, setAiLatency] = useState(null);
  const [showArch, setShowArch] = useState(false);

  const [text, setText] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [category, setCategory] = useState("Personal");
  const [dueDate, setDueDate] = useState("");

  const [aiPrompt, setAiPrompt] = useState("");
  const [parsing, setParsing] = useState(false);
  const [aiPlan, setAiPlan] = useState("");
  const [aiSource, setAiSource] = useState("");
  const [planning, setPlanning] = useState(false);

  const [activeList, setActiveList] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [sortBy, setSortBy] = useState("Newest");
  const [search, setSearch] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({});

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    const t0 = performance.now();
    try {
      const res = await getTasks();
      setApiLatency(Math.round(performance.now() - t0));
      setTasks(Array.isArray(res.data) ? res.data : []);
      setError("");
    } catch (err) {
      console.error(err);
      setApiLatency(null);
      setError("Could not load tasks. Is the backend reachable?");
    } finally {
      setLoading(false);
    }
  };

  const handleAiSmartAdd = async (e) => {
    e.preventDefault();
    if (!aiPrompt.trim() || parsing) return;
    setParsing(true);
    const t0 = performance.now();
    try {
      const res = await parseTaskText(aiPrompt.trim());
      setAiLatency(Math.round(performance.now() - t0));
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
    const t0 = performance.now();
    try {
      const res = await getAiPlan({});
      setAiLatency(Math.round(performance.now() - t0));
      setAiPlan(res.data?.plan || "");
      setAiSource(res.data?.source || "");
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not generate AI focus plan.");
    } finally {
      setPlanning(false);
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

  const clearCompleted = async () => {
    const doneTasks = tasks.filter((t) => t.completed);
    if (!doneTasks.length) return;
    try {
      await Promise.all(doneTasks.map((t) => deleteTask(t._id)));
      setTasks((prev) => prev.filter((t) => !t.completed));
    } catch (err) {
      console.error(err);
      setError("Could not clear completed tasks.");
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
  }, [tasks, activeList, statusFilter, priorityFilter, sortBy, search]);

  return (
    <div className="app stranger-theme planner-theme" style={{ "--planner-bg": `url(${plannerBg})` }}>
      <div className="upside-down-spores" aria-hidden="true" />
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">✦</span>
          <span className="brand-name stranger-title">TASKFLOW</span>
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
            <span>Progress</span>
            <span>{progress}%</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <nav className="lists">
          <p className="legend-title">Lists</p>
          <button
            className={`list-btn ${activeList === "All" ? "list-btn--active" : ""}`}
            onClick={() => setActiveList("All")}
          >
            <span className="list-name">All tasks</span>
            <span className="legend-count">{total}</span>
          </button>
          {perCategory.map((c) => (
            <button
              key={c.name}
              className={`list-btn ${activeList === c.name ? "list-btn--active" : ""}`}
              onClick={() => setActiveList(c.name)}
            >
              <span className="legend-dot" style={{ background: CATEGORY_COLORS[c.name] }} />
              <span className="list-name">{c.name}</span>
              <span className="legend-count">{c.count}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="arch-toggle-btn"
            onClick={() => setShowArch((v) => !v)}
          >
            {showArch ? "Hide Cloud Architecture" : "⚡ 3-Tier Cloud Topology"}
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="header header-flex">
          <div>
            <h1 className="page-title stranger-heading">
              {activeList === "All" ? "All Tasks" : `${activeList} List`}
            </h1>
            <p className="page-sub">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>

          <div className="telemetry-strip">
            <span className={`telemetry-pill ${apiLatency !== null ? "telemetry-pill--ok" : "telemetry-pill--err"}`}>
              <i className="pulse-dot" />
              API {apiLatency !== null ? `${apiLatency}ms` : "Offline"}
            </span>
            <span className="telemetry-pill telemetry-pill--ok">
              <i className="pulse-dot" />
              AI Service {aiLatency !== null ? `${aiLatency}ms` : "Ready"}
            </span>
            <span className={`telemetry-pill ${apiLatency !== null ? "telemetry-pill--ok" : "telemetry-pill--err"}`}>
              <i className="pulse-dot" />
              MongoDB Atlas
            </span>
          </div>
        </header>

        {showArch && (
          <section className="card arch-card">
            <div className="arch-grid">
              <div className="arch-node">
                <span className="arch-tier">TIER 1 · PRESENTATION</span>
                <strong>React.js SPA</strong>
                <small>SVG Analytics · Memoized Filters · Build Env Injection</small>
              </div>
              <div className="arch-arrow">HTTPS / JSON →</div>
              <div className="arch-node">
                <span className="arch-tier">TIER 2 · MICROSERVICES</span>
                <strong>Express CRUD API + Hawkins AI</strong>
                <small>REST CRUD (:8080) · NLP Parser &amp; Focus Planner (:5050)</small>
              </div>
              <div className="arch-arrow">Mongoose ODM →</div>
              <div className="arch-node">
                <span className="arch-tier">TIER 3 · PERSISTENCE</span>
                <strong>MongoDB Atlas (Cluster0)</strong>
                <small>Database: taskflow · K8s / Render Cloud Ready</small>
              </div>
            </div>
          </section>
        )}

        {error && <div className="error-banner">{error}</div>}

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

        <section className="creation-grid">
          <div className="card ai-hub-card">
            <div className="ai-hub-header">
              <div>
                <p className="card-title" style={{ margin: 0, color: "#ff4d5a" }}>
                  ✦ Hawkins AI Assistant
                </p>
                <small className="muted-sub">
                  Natural-language task creation &amp; daily priority synthesis
                </small>
              </div>
              <button
                type="button"
                className="add-btn stranger-btn-outline"
                onClick={handleGeneratePlan}
                disabled={planning}
              >
                {planning ? "Scanning..." : "Focus Plan"}
              </button>
            </div>

            <form className="compact-form" onSubmit={handleAiSmartAdd}>
              <input
                className="add-input"
                type="text"
                placeholder='e.g. "Submit DBMS assignment tomorrow, high priority"'
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
              <button className="add-btn" type="submit" disabled={parsing}>
                {parsing ? "Parsing..." : "AI Add"}
              </button>
            </form>

            {aiPlan && (
              <div className="ai-plan-output">
                <pre>{aiPlan}</pre>
                {aiSource && (
                  <small className="source-tag">
                    Engine: {aiSource.toUpperCase()} {aiLatency ? `· ${aiLatency}ms` : ""}
                  </small>
                )}
              </div>
            )}
          </div>

          <div className="card manual-hub-card">
            <div className="ai-hub-header">
              <div>
                <p className="card-title" style={{ margin: 0 }}>
                  ＋ Structured Task Entry
                </p>
                <small className="muted-sub">
                  Explicit category, urgency, and deadline assignment
                </small>
              </div>
            </div>

            <form className="manual-grid-form" onSubmit={handleAdd}>
              <input
                className="add-input manual-title-input"
                type="text"
                placeholder="What needs to be done?"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <select
                className="priority-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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
              />
              <button className="add-btn" type="submit">
                Add Task
              </button>
            </form>
          </div>
        </section>

        <div className="toolbar">
          <div className="filters">
            {["All", "Active", "Completed", "Overdue"].map((f) => (
              <button
                key={f}
                className={`filter-btn ${statusFilter === f ? "filter-btn--active" : ""}`}
                onClick={() => setStatusFilter(f)}
              >
                {f}
              </button>
            ))}
            {completed > 0 && (
              <button type="button" className="filter-btn clear-btn" onClick={clearCompleted}>
                Clear Done ({completed})
              </button>
            )}
          </div>
          <div className="toolbar-right">
            <input
              className="search-input"
              type="text"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="small-select"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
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
            >
              <option value="Newest">Sort: Newest</option>
              <option value="Due date">Sort: Due date</option>
              <option value="Priority">Sort: Priority</option>
            </select>
          </div>
        </div>

        <div className="task-list">
          {loading ? (
            <div className="empty">Loading tasks from MongoDB Atlas...</div>
          ) : visible.length === 0 ? (
            <div className="empty">
              <span className="empty-icon">📋</span>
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
                      <button className="btn-save" onClick={saveEdit}>
                        Save
                      </button>
                      <button className="btn-cancel" onClick={() => setEditingId(null)}>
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
                  <button className="icon-btn" title="Edit" onClick={() => startEdit(t)}>
                    ✎
                  </button>
                  <button className="delete-btn" title="Delete" onClick={() => remove(t._id)}>
                    ✕
                  </button>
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
