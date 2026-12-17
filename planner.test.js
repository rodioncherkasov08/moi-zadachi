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
const { quickEntry, suggestedTime, formatTimeInput } = require("./planner");
test("Быстрый ввод распознаёт время только в конце названия", () => {
  assert.deepEqual(quickEntry(" Зарядка в 7:05 ", "08:00"), {
    title: "Зарядка",
    time: "07:05",
  });
  assert.deepEqual(quickEntry("Купить хлеб 18:30", "09:00"), {
    title: "Купить хлеб",
    time: "18:30",
  });
  assert.equal(quickEntry("Прочитать 20 страниц", "13:30").time, "13:30");
  assert.equal(quickEntry("Ужин 24:10", "13:00"), null);
  assert.equal(quickEntry(" ", "12:00"), null);
});
test("Ввод времени и округление не переносят задачу на завтра", () => {
  assert.equal(formatTimeInput("1830"), "18:30");
  assert.equal(formatTimeInput("09:0"), "09:0");
  assert.equal(suggestedTime(true, new Date(2026, 1, 1, 11, 45)), "12:00");
  assert.equal(suggestedTime(true, new Date(2026, 1, 1, 23, 52)), "23:59");
  assert.equal(suggestedTime(false), "09:00");
});
