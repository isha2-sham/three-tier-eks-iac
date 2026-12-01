const express = require("express");
const cors = require("cors");
const { parseTask, planFromRules, baseDate, toKey } = require("./rules");
const llm = require("./llm");

const PORT = process.env.PORT || 5050;
const BACKEND_URL = process.env.BACKEND_URL || "http://api:8080/api/tasks";

const app = express();
app.use(cors());
app.use(express.json({ limit: "20kb" }));

// The browser sends its own local date, so "today" and "tomorrow" match the user's timezone
const todayOf = (body) =>
  body && typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : toKey(baseDate());

app.get("/ok", (req, res) => res.status(200).send("ok"));
app.get("/api/ai/status", (req, res) => res.send({ llm: llm.enabled() }));

app.post("/api/ai/parse", async (req, res) => {
  const body = req.body || {};
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 300) {
    return res.status(400).send({ message: "Provide text between 1 and 300 characters" });
  }
  const today = todayOf(body);
  const fallback = parseTask(text, today);
  if (llm.enabled() && llm.withinBudget()) {
    try {
      return res.send({ ...(await llm.llmParse(text, today, fallback)), source: "llm" });
    } catch (e) {
      console.error("LLM parse failed, using rules:", e.message);
    }
  }
  res.send({ ...fallback, source: "rules" });
});

app.post("/api/ai/plan", async (req, res) => {
  const today = todayOf(req.body);
  let tasks;
  try {
    const r = await fetch(BACKEND_URL, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`backend returned status ${r.status}`);
    tasks = await r.json();
    if (!Array.isArray(tasks)) throw new Error("unexpected backend response");
  } catch (e) {
    console.error("Could not load tasks:", e.message);
    return res.status(502).send({ message: "Could not load tasks from the backend" });
  }
  if (llm.enabled() && tasks.some((t) => !t.completed) && llm.withinBudget()) {
    try {
      return res.send({ plan: await llm.llmPlan(tasks, today), source: "llm" });
    } catch (e) {
      console.error("LLM plan failed, using rules:", e.message);
    }
  }
  res.send({ plan: planFromRules(tasks, today), source: "rules" });
});

app.listen(PORT, () =>
  console.log(`AI service listening on ${PORT} (LLM ${llm.enabled() ? "enabled" : "disabled, using rules"})`)
);
