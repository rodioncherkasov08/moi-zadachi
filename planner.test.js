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
const { mondayIndex, shiftDay, dayTasks } = require("./planner");
test("Переход между неделями сохраняет день недели на границах года и високосного февраля", () => {
  for (const [a, b] of [
    ["2025-12-29", "2026-01-05"],
    ["2024-02-25", "2024-03-03"],
    ["2026-03-04", "2026-03-11"],
  ]) {
    const from = new Date(a + "T12:00:00"),
      to = new Date(b + "T12:00:00");
    assert.deepEqual(shiftDay(from, 7), to);
    assert.deepEqual(shiftDay(to, -7), from);
    assert.equal(mondayIndex(from), mondayIndex(to));
  }
  assert.equal(mondayIndex(new Date(2026, 0, 5)), 0);
  assert.equal(mondayIndex(new Date(2026, 0, 4)), 6);
});
test("Сделанное опускается вниз только на выбранный день, приоритеты сохраняются", () => {
  const list = ["urgent", "low", "high", "normal"].map((priority) => ({
    priority,
    repeat: "daily",
    date,
    time: "11:00",
    doneDates: priority === "urgent" ? [date] : [],
  }));
  assert.deepEqual(
    dayTasks(list, date, "all").map((t) => t.priority),
    ["high", "normal", "low", "urgent"],
  );
  assert.equal(dayTasks(list, "2026-01-06", "all")[0].priority, "urgent");
  assert.deepEqual(dayTasks(list, date, "urgent"), [list[0]]);
});

test("Задача по будням, созданная в выходной, видна в ближайший понедельник", () => {
  const { firstTaskDay } = require("./planner");
  for (const day of [31, 32, 33]) {
    const start = new Date(2026, 0, day, 12);
    assert.deepEqual(firstTaskDay(start, "weekdays"), new Date(2026, 1, 2, 12));
    assert.deepEqual(firstTaskDay(start, "once"), start);
  }
});
test("Время можно ввести без начального нуля", () => {
  assert.equal(formatTimeInput("9:30"), "09:30");
  assert.equal(formatTimeInput("930"), "09:30");
  assert.equal(formatTimeInput("23:59"), "23:59");
  assert.equal(formatTimeInput("24:00"), "24:00");
});
