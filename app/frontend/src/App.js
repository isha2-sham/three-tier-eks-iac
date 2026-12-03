import React, { useState, useEffect, useMemo } from "react";
import "./App.css";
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
const PRIORITY_COLORS = { High: "#ef4444", Medium: "#d97706", Low: "#16a34a" };
const CATEGORY_COLORS = {
  Study: "#6366f1",
  Work: "#0284c7",
  Personal: "#db2777",
  Shopping: "#ea580c",
  Health: "#059669",
  Travel: "#7c3aed",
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

function BarRow({ label, count, max, color }) {
  return (
    <div className="bento-bar-row">
      <span className="bento-bar-label">{label}</span>
      <div className="bento-bar-track">
        <div
          className="bento-bar-fill"
          style={{ width: `${Math.round((count / max) * 100)}%`, background: color }}
        />
      </div>
      <span className="bento-bar-val">{count}</span>
    </div>
  );
}

function App() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);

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
    try {
      const res = await getTasks();
      const rows = Array.isArray(res.data) ? res.data : [];
      setTasks(rows);
      if (rows.length && !selectedId) setSelectedId(rows[0]._id);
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
      if (created.data?._id) setSelectedId(created.data._id);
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
      if (res.data?._id) setSelectedId(res.data._id);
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
      setTasks((prev) => {
        const next = prev.filter((t) => t._id !== id);
        if (selectedId === id) setSelectedId(next[0]?._id || null);
        return next;
      });
      setError("");
    } catch (err) {
      console.error(err);
      setError("Could not delete the task.");
    }
  };

  const startEdit = (t) => {
    setEditingId(t._id);
    setSelectedId(t._id);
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

  const selectedTask =
    tasks.find((t) => t._id === selectedId) || visible[0] || tasks[0] || null;

  const kpiTiles = [
    { label: "Total Tasks", value: total, meta: `${CATEGORIES.length} active lists`, tone: "peach" },
    { label: "Completed", value: completed, meta: `${progress}% completion rate`, tone: "sky" },
    { label: "Pending", value: pending, meta: "Awaiting completion", tone: "lavender" },
    { label: "Overdue", value: overdue, meta: "Past due date", tone: "coral" },
    { label: "Due Today", value: dueToday, meta: "Scheduled for today", tone: "orchid" },
    { label: "Completion Rate", value: `${progress}%`, meta: `${completed} of ${total} done`, tone: "rose" },
  ];

  return (
    <div className="lustra-shell">
      <div className="lustra-window">
        <header className="lustra-topbar">
          <div className="lustra-brand">
            <span className="lustra-logo-mark">✦</span>
            <span>TaskFlow</span>
          </div>

          <nav className="lustra-nav-tabs" aria-label="Task lists">
            {["All", ...CATEGORIES].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`lustra-tab ${activeList === tab ? "lustra-tab--active" : ""}`}
                onClick={() => setActiveList(tab)}
              >
                {tab === "All" ? "All Tasks" : tab}
              </button>
            ))}
          </nav>

          <div className="lustra-date-pill">
            {new Date().toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </div>
        </header>

        {error && <div className="lustra-error">{error}</div>}

        <div className="lustra-bento-grid">
          <div className="lustra-left-col">
            <section className="bento-panel">
              <div className="bento-panel-head">
                <h2 className="bento-heading">
                  <span className="bento-badge-icon">⊞</span>
                  Task Summary
                </h2>
                <span className="bento-subnote">Live MongoDB metrics</span>
              </div>

              <div className="kpi-six-grid">
                {kpiTiles.map((tile) => (
                  <div key={tile.label} className={`kpi-tile kpi-tile--${tile.tone}`}>
                    <span className="kpi-title">{tile.label}</span>
                    <strong className="kpi-number">{tile.value}</strong>
                    <span className="kpi-sub">{tile.meta}</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="bento-two-subgrid">
              <section className="bento-panel">
                <div className="bento-panel-head">
                  <h2 className="bento-heading">
                    <span className="bento-badge-icon">▤</span>
                    Distribution &amp; Progress
                  </h2>
                  <span className="bento-subnote">{progress}% done</span>
                </div>

                <div className="progress-track-wrap">
                  <div className="progress-labels">
                    <span>Overall Progress</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="bento-progress-bar">
                    <div className="bento-progress-fill" style={{ width: `${progress}%` }} />
                  </div>
                </div>

                <div className="breakdown-split">
                  <div>
                    <div className="mini-group-title">By List</div>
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
                  <div>
                    <div className="mini-group-title">By Priority</div>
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
                </div>
              </section>

              <section className="bento-panel">
                <div className="bento-panel-head">
                  <h2 className="bento-heading">
                    <span className="bento-badge-icon">☑</span>
                    Task Checklist ({visible.length})
                  </h2>
                </div>

                <div className="bento-filter-bar">
                  <div className="bento-status-pills">
                    {["All", "Active", "Completed", "Overdue"].map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`bento-pill ${statusFilter === f ? "bento-pill--active" : ""}`}
                        onClick={() => setStatusFilter(f)}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="bento-search-row">
                    <input
                      className="bento-input"
                      type="text"
                      placeholder="Search tasks..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <select
                      className="bento-select"
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                    >
                      <option value="All">Priority</option>
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <select
                      className="bento-select"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    >
                      <option value="Newest">Newest</option>
                      <option value="Due date">Due Date</option>
                      <option value="Priority">Priority</option>
                    </select>
                  </div>
                </div>

                <div className="bento-task-list">
                  {loading ? (
                    <div className="bento-empty">Loading tasks...</div>
                  ) : visible.length === 0 ? (
                    <div className="bento-empty">No tasks match the active filter.</div>
                  ) : (
                    visible.map((t) => {
                      const isSelected = selectedTask && selectedTask._id === t._id;
                      const status = dueStatus(t);
                      const dk = dueKey(t);
                      const pc = PRIORITY_COLORS[prioOf(t)];
                      const cc = CATEGORY_COLORS[catOf(t)];

                      if (t._id === editingId) {
                        return (
                          <div key={t._id} className="bento-row bento-row--edit">
                            <input
                              className="bento-input"
                              value={draft.task}
                              onChange={(e) => setDraft({ ...draft, task: e.target.value })}
                            />
                            <div className="bento-edit-controls">
                              <select
                                className="bento-select"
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
                                className="bento-select"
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
                                className="bento-input"
                                value={draft.dueDate}
                                onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
                              />
                              <button type="button" className="bento-btn-primary" onClick={saveEdit}>
                                Save
                              </button>
                              <button
                                type="button"
                                className="bento-btn-ghost"
                                onClick={() => setEditingId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={t._id}
                          onClick={() => setSelectedId(t._id)}
                          className={`bento-row ${isSelected ? "bento-row--selected" : ""} ${
                            t.completed ? "bento-row--done" : ""
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="bento-check"
                            checked={!!t.completed}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggle(t)}
                          />
                          <div className="bento-row-main">
                            <div className="bento-row-title">{t.task}</div>
                            <div className="bento-row-sub">
                              {dk
                                ? status === "overdue"
                                  ? `Overdue · ${formatDue(dk)}`
                                  : status === "today"
                                  ? "Due today"
                                  : `Due ${formatDue(dk)}`
                                : "No due date"}
                            </div>
                          </div>
                          <span
                            className="bento-tag"
                            style={{ background: `${cc}18`, color: cc }}
                          >
                            {catOf(t)}
                          </span>
                          <span
                            className="bento-tag"
                            style={{ background: `${pc}18`, color: pc }}
                          >
                            {prioOf(t)}
                          </span>
                          <div className="bento-row-actions" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="bento-mini-btn"
                              title="Edit"
                              onClick={() => startEdit(t)}
                            >
                              ✎
                            </button>
                            <button
                              type="button"
                              className="bento-mini-btn bento-mini-btn--del"
                              title="Delete"
                              onClick={() => remove(t._id)}
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </div>
          </div>

          <aside className="lustra-right-col">
            <section className="bento-panel ai-spotlight-card">
              <div className="bento-panel-head">
                <h2 className="bento-heading">
                  <span className="bento-badge-icon">✦</span>
                  Hawkins AI Assistant
                </h2>
                <button
                  type="button"
                  className="bento-btn-primary"
                  onClick={handleGeneratePlan}
                  disabled={planning}
                >
                  {planning ? "Planning..." : "Focus Plan"}
                </button>
              </div>
              <p className="bento-card-desc">
                Parse natural language into structured tasks or generate today&apos;s priority brief.
              </p>

              <form className="bento-inline-form" onSubmit={handleAiSmartAdd}>
                <input
                  className="bento-input"
                  type="text"
                  placeholder='e.g. "Submit DBMS assignment tomorrow, high priority"'
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
                <button type="submit" className="bento-btn-primary" disabled={parsing}>
                  {parsing ? "Adding..." : "Smart Add"}
                </button>
              </form>

              {aiPlan && (
                <div className="bento-plan-box">
                  <pre>{aiPlan}</pre>
                  {aiSource && <small>Source: {aiSource}</small>}
                </div>
              )}
            </section>

            <section className="bento-panel">
              <div className="bento-panel-head">
                <h2 className="bento-heading">
                  <span className="bento-badge-icon">＋</span>
                  New Task
                </h2>
              </div>

              <form className="bento-manual-form" onSubmit={handleAdd}>
                <input
                  className="bento-input"
                  type="text"
                  placeholder="Task title..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <div className="bento-two-inputs">
                  <select
                    className="bento-select"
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
                    className="bento-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="bento-two-inputs">
                  <input
                    type="date"
                    className="bento-input"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                  <button type="submit" className="bento-btn-primary">
                    Add Task
                  </button>
                </div>
              </form>
            </section>

            <section className="bento-panel">
              <div className="bento-panel-head">
                <h2 className="bento-heading">
                  <span className="bento-badge-icon">ⓘ</span>
                  Detailed Information
                </h2>
              </div>

              {selectedTask ? (
                <div className="detail-list">
                  <div className="detail-row">
                    <span>Task</span>
                    <strong>{selectedTask.task}</strong>
                  </div>
                  <div className="detail-row">
                    <span>List</span>
                    <strong>{catOf(selectedTask)}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Priority</span>
                    <strong>{prioOf(selectedTask)}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Due Date</span>
                    <strong>{dueKey(selectedTask) || "Not set"}</strong>
                  </div>
                  <div className="detail-row">
                    <span>Status</span>
                    <strong>
                      {selectedTask.completed
                        ? "Completed"
                        : dueStatus(selectedTask) === "overdue"
                        ? "Overdue"
                        : "Active"}
                    </strong>
                  </div>
                  <div className="detail-actions">
                    <button
                      type="button"
                      className="bento-btn-primary"
                      onClick={() => toggle(selectedTask)}
                    >
                      {selectedTask.completed ? "Mark Active" : "Mark Done"}
                    </button>
                    <button
                      type="button"
                      className="bento-btn-ghost"
                      onClick={() => startEdit(selectedTask)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="bento-btn-danger"
                      onClick={() => remove(selectedTask._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <p className="bento-empty">Select a task to inspect details.</p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default App;
