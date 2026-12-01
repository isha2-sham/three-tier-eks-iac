const assert = require("assert");
const { parseTask } = require("./rules");

const TODAY = "2026-11-24"; // a Tuesday
const cases = [
  ["Submit DBMS assignment tomorrow, high priority", { task: "Submit DBMS assignment", category: "Study", priority: "High", dueDate: "2026-11-25" }],
  ["buy milk and bread today", { task: "Buy milk and bread", category: "Shopping", priority: "Medium", dueDate: "2026-11-24" }],
  ["Book dental checkup next friday", { task: "Book dental checkup", category: "Health", priority: "Medium", dueDate: "2026-11-27" }],
  ["call grandparents in 3 days low priority", { task: "Call grandparents", category: "Personal", priority: "Low", dueDate: "2026-11-27" }],
  ["pay electricity bill on 28/11 urgent", { task: "Pay electricity bill", category: "Personal", priority: "High", dueDate: "2026-11-28" }],
  ["Fix login bug in API asap", { task: "Fix login bug in API", category: "Work", priority: "High", dueDate: null }],
  ["Plan trip 5 dec", { task: "Plan trip", category: "Travel", priority: "Medium", dueDate: "2026-12-05" }],
  ["Clean room whenever", { task: "Clean room", category: "Personal", priority: "Low", dueDate: null }],
];

let failed = 0;
for (const [input, expected] of cases) {
  const got = parseTask(input, TODAY);
  try {
    assert.deepStrictEqual(got, expected);
    console.log("PASS", input);
  } catch {
    failed++;
    console.log("FAIL", input, "\n  expected", expected, "\n  got     ", got);
  }
}
console.log(`${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);
