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

const {
  buildSchedule,
  toggleCheck,
  checklistFields,
  scheduleLabel,
  selectedDays,
  localKey,
} = require("./planner");
test("Пн, Вт, Пт с повтором и без него, переход через Новый год", () => {
  for (const weekly of [false, true]) {
    const { fields, start } = buildSchedule(
      new Date(2025, 11, 31, 12),
      [2, 5, 1],
      weekly,
    );
    assert.equal(localKey(start), "2026-01-02");
    assert.equal(
      scheduleLabel(fields),
      "Пн, Вт, Пт · " + (weekly ? "Каждую неделю" : "По одному разу"),
    );
    assert.deepEqual(selectedDays(fields), [1, 2, 5]);
    for (const day of ["2026-01-02", "2026-01-05", "2026-01-06"])
      assert.ok(occurs(fields, day));
    for (const day of ["2025-12-30", "2026-01-04", "2026-01-07"])
      assert.ok(!occurs(fields, day));
    assert.equal(occurs(fields, "2026-01-09"), weekly);
    assert.deepEqual(
      buildSchedule(new Date(2026, 0, 6, 12), [5, 2, 1], weekly, false, fields)
        .fields,
      fields,
    );
  }
});
test("Любая комбинация дней, смена времени и одиночные повторы", () => {
  for (let n = 1; n < 128; n++) {
    const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => n & (1 << d));
    for (const weekly of [false, true]) {
      const selected = new Date(2026, 2, 6, 12);
      const { fields } = buildSchedule(selected, days, weekly);
      for (let offset = 0; offset < 21; offset++) {
        const d = shiftDay(selected, offset);
        assert.equal(
          occurs(fields, localKey(d)),
          days.includes(d.getDay()) && (weekly || offset < 7),
        );
      }
    }
  }
  assert.throws(() => buildSchedule(new Date(), [], true));
});
test("Галочки и общий прогресс независимы для разных дней", () => {
  const base = {
    date,
    repeat: "daily",
    time: "12:00",
    ...checklistFields(
      ["один", "два", " "].map((title, i) => ({
        title,
        id: String(i),
        doneDates: [],
      })),
      [],
      date,
    ),
  };
  assert.equal(base.subtasks.length, 2);
  const a = toggleCheck(base, date, "0"),
    b = toggleCheck(a, date, "1");
  assert.equal(summary([a], date).percent, 0);
  assert.equal(summary([b], date).percent, 100);
  const tomorrow = "2026-01-06";
  assert.equal(summary([b], tomorrow).percent, 0);
  const c = toggleCheck(b, tomorrow);
  assert.ok(c.subtasks.every((row) => row.doneDates.length === 2));
  const d = toggleCheck(c, date, "0");
  assert.deepEqual(d.doneDates, [tomorrow]);
  assert.deepEqual(d.subtasks[1].doneDates, [date, tomorrow]);
  assert.deepEqual(toggleCheck(c, tomorrow), b);
  assert.deepEqual(base.subtasks[0].doneDates, []);
});

const { startChoice } = require("./planner");
test("Понедельник 14:55 — задача на 15:00 начинается сегодня, даже если открыта следующая неделя", () => {
  const now = new Date(2026, 0, 5, 14, 55);
  for (const offset of [0, 1, 7, 14, -7]) {
    const selected = shiftDay(now, offset);
    for (const days of [
      [1],
      [1, 2, 5],
      [1, 2, 3, 4, 5],
      [1, 2, 3, 4, 5, 6, 0],
    ]) {
      for (const weekly of [true, false]) {
        const { base } = startChoice(selected, days, false, false, now);
        const { fields } = buildSchedule(base, days, weekly);
        const task = {
          ...fields,
          title: "Чтение",
          time: "15:00",
          doneDates: [],
        };
        assert.equal(task.date, "2026-01-05");
        assert.equal(summary([task], "2026-01-05").next, task);
        assert.equal(occurs(task, "2026-01-12"), weekly);
        assert.equal(
          new Date(task.date + "T" + task.time + ":00").getTime() -
            now.getTime(),
          300000,
        );
      }
    }
  }
});
test("Можно осознанно начать позже, а пропущенный в выборе день не добавляется", () => {
  const now = new Date(2026, 0, 5, 14, 55);
  const selected = shiftDay(now, 7);
  const { base } = startChoice(selected, [1], false, true, now);
  assert.equal(buildSchedule(base, [1], true).fields.date, "2026-01-12");
  assert.equal(
    startChoice(selected, [2, 5], false, false, now).canChoose,
    false,
  );
  assert.equal(startChoice(selected, [1], true, false, now).canChoose, false);
  const old = buildSchedule(selected, [1], true).fields;
  const moved = buildSchedule(
    startChoice(selected, [1], false, false, now).base,
    [1],
    true,
    false,
    null,
  ).fields;
  assert.equal(moved.date, "2026-01-05");
  assert.equal(old.date, "2026-01-12");
});
