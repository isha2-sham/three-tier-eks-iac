const CATEGORIES = ["Study", "Work", "Personal", "Shopping", "Health", "Travel"];
const PRIORITIES = ["High", "Medium", "Low"];

const KEYWORDS = {
  Study: ["assignment", "exam", "study", "revise", "lecture", "homework", "dbms", "notes", "class", "viva", "synopsis", "backlog", "library", "syllabus", "quiz", "lab"],
  Work: ["meeting", "report", "client", "deploy", "bug", "pull request", "review", "project", "email", "presentation", "demo", "sprint", "code", "readme", "api"],
  Personal: ["bill", "call", "clean", "recharge", "rent", "birthday", "family", "friend", "laundry", "pay"],
  Shopping: ["buy", "order", "groceries", "grocery", "milk", "bread", "eggs", "shopping", "purchase", "pens", "notebook"],
  Health: ["doctor", "dentist", "dental", "gym", "walk", "jog", "running", "workout", "medicine", "water", "yoga", "checkup"],
  Travel: ["ticket", "tickets", "train", "flight", "bus", "trip", "pack", "hotel", "visa", "travel"],
};

const HIGH = /\b(?:high\s+priority|top\s+priority|urgent(?:ly)?|asap|critical|immediately|very\s+important|important)\b/i;
const LOW = /\b(?:low\s+priority|no\s+rush|whenever|someday|when\s+free|if\s+time(?:\s+permits)?|optional)\b/i;

const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
const MONTH_RE = "(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)";
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const toKey = (d) => d.toISOString().slice(0, 10);

function baseDate(today) {
  if (typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today)) {
    const [y, m, d] = today.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }
  const n = new Date();
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
}

const addDays = (d, n) => {
  const r = new Date(d.getTime());
  r.setUTCDate(r.getUTCDate() + n);
  return r;
};

function validDate(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}

function findDate(text, base) {
  const simple = [
    [/\bday\s+after\s+tomorrow\b/i, () => addDays(base, 2)],
    [/\b(?:tomorrow|tmrw|tmr)\b/i, () => addDays(base, 1)],
    [/\b(?:today|tonight)\b/i, () => base],
    [/\bnext\s+week\b/i, () => addDays(base, 7)],
  ];
  for (const [re, fn] of simple) {
    const m = text.match(re);
    if (m) return { date: fn(), matched: m[0] };
  }

  let m = text.match(/\bin\s+(\d{1,3})\s+(day|days|week|weeks)\b/i);
  if (m) {
    const n = parseInt(m[1], 10) * (m[2].toLowerCase().startsWith("week") ? 7 : 1);
    return { date: addDays(base, n), matched: m[0] };
  }

  m = text.match(/\b(?:(?:on|by|before)\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/i);
  if (m) {
    let y = m[3] ? parseInt(m[3], 10) : base.getUTCFullYear();
    if (y < 100) y += 2000;
    const dt = validDate(y, parseInt(m[2], 10), parseInt(m[1], 10));
    if (dt) return { date: dt, matched: m[0] };
  }

  m = text.match(new RegExp(`\\b(?:(?:on|by|before)\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}\\b`, "i"));
  if (m) {
    const dt = validDate(base.getUTCFullYear(), MONTHS[m[2].toLowerCase()], parseInt(m[1], 10));
    if (dt) return { date: dt, matched: m[0] };
  }

  m = text.match(new RegExp(`\\b(?:(?:on|by|before)\\s+)?${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i"));
  if (m) {
    const dt = validDate(base.getUTCFullYear(), MONTHS[m[1].toLowerCase()], parseInt(m[2], 10));
    if (dt) return { date: dt, matched: m[0] };
  }

  m = text.match(new RegExp(`\\b(?:(?:on|by|before|this|next)\\s+)?(${DAYS.join("|")})\\b`, "i"));
  if (m) {
    const target = DAYS.indexOf(m[1].toLowerCase());
    const diff = (target - base.getUTCDay() + 7) % 7 || 7;
    return { date: addDays(base, diff), matched: m[0] };
  }
  return null;
}

const countHits = (text, words) =>
  words.reduce((n, w) => n + (new RegExp(`\\b${w}\\b`, "i").test(text) ? 1 : 0), 0);

function detectCategory(text) {
  let best = "Personal";
  let bestScore = 0;
  for (const c of CATEGORIES) {
    const score = countHits(text, KEYWORDS[c]);
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

const TRAILING = /\s+(?:on|by|before|due|at|for|this|next|in)\s*$/i;

function cleanTitle(text, removals) {
  let t = text;
  for (const r of removals) if (r) t = t.replace(r, " ");
  t = t.replace(/\s{2,}/g, " ").replace(/^[\s,;:.\-]+|[\s,;:.\-]+$/g, "");
  while (TRAILING.test(t)) t = t.replace(TRAILING, "");
  t = t.replace(/[\s,;:.\-]+$/g, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function parseTask(text, today) {
  const original = String(text || "").trim();
  const base = baseDate(today);
  const removals = [];

  let priority = "Medium";
  let m = original.match(HIGH);
  if (m) {
    priority = "High";
    removals.push(m[0]);
  } else {
    m = original.match(LOW);
    if (m) {
      priority = "Low";
      removals.push(m[0]);
    }
  }

  const found = findDate(original, base);
  if (found) removals.push(found.matched);

  return {
    task: cleanTitle(original, removals) || original,
    category: detectCategory(original),
    priority,
    dueDate: found ? toKey(found.date) : null,
  };
}

const dueKey = (t) => (t.dueDate ? String(t.dueDate).slice(0, 10) : null);

const names = (list, max = 4) => {
  const shown = list.slice(0, max).map((t) => `"${t.task}"`).join(", ");
  return shown + (list.length > max ? ` and ${list.length - max} more` : "");
};

function planFromRules(tasks, today) {
  const base = toKey(baseDate(today));
  const open = tasks.filter((t) => !t.completed);
  if (open.length === 0) return "Nothing pending. Add a task or enjoy the free time!";
  const overdue = open
    .filter((t) => dueKey(t) && dueKey(t) < base)
    .sort((a, b) => dueKey(a).localeCompare(dueKey(b)));
  const dueToday = open.filter((t) => dueKey(t) === base);
  const urgent = open.filter((t) => t.priority === "High" && !overdue.includes(t) && !dueToday.includes(t));

  const lines = [`You have ${open.length} open task${open.length === 1 ? "" : "s"}.`];
  if (overdue.length) lines.push(`- Overdue (${overdue.length}): ${names(overdue)}. Clear these first.`);
  if (dueToday.length) lines.push(`- Due today (${dueToday.length}): ${names(dueToday)}.`);
  if (urgent.length) lines.push(`- High priority next: ${names(urgent)}.`);
  if (lines.length === 1) lines.push("- Nothing is urgent. Pick the task with the nearest due date.");
  return lines.join("\n");
}

module.exports = { CATEGORIES, PRIORITIES, parseTask, planFromRules, baseDate, toKey };
