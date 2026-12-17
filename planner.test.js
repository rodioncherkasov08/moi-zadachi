const test = require("node:test");
const assert = require("node:assert/strict");
const { occurs, summary } = require("./planner");
const date = "2026-01-05";
test("Повторы учитывают начало, будни и день недели", () => {
  for (const repeat of ["once", "daily", "weekdays", "weekly", "custom"]) {
    const task = { date, repeat, weekday: 1 };
    assert.ok(occurs(task, date));
    assert.ok(!occurs(task, "2025-12-29"));
    assert.equal(
      occurs(task, "2026-01-11"),
      ["daily", "custom"].includes(repeat),
    );
    assert.equal(occurs(task, "2026-01-12"), repeat !== "once");
  }
});
test("Прогресс и первое незавершённое дело зависят от даты", () => {
  const tasks = ["12:00", "08:00", "09:00"].map((time) => ({
    time,
    date,
    repeat: "once",
  }));
  tasks[1].doneDates = [date];
  assert.deepEqual(summary(tasks, date), {
    total: 3,
    completed: 1,
    percent: 33,
    next: tasks[2],
  });
  assert.equal(summary(tasks, "2026-01-06").total, 0);
  tasks.forEach((t) => (t.doneDates = [date]));
  assert.equal(summary(tasks, date).percent, 100);
  assert.equal(summary(tasks, date).next, undefined);
});
