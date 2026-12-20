const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
function selectedDays(task) {
  if (task.repeat === "days")
    return WEEK.filter((d) => task.weekdays.includes(d));
  if (task.repeat === "daily") return WEEK;
  if (task.repeat === "weekdays") return WEEK.slice(0, 5);
  return [task.weekday];
}
function daysLabel(days) {
  return WEEK.filter((d) => days.includes(d))
    .map((d) => DAY_NAMES[d])
    .join(", ");
}
function scheduleLabel(task) {
  if (task.repeat === "days")
    return (
      daysLabel(task.weekdays) +
      (task.everyWeek ? " · Каждую неделю" : " · По одному разу")
    );
  return {
    once: "Один раз",
    weekly: "Раз в неделю",
    daily: "Каждый день",
    weekdays: "По будням",
    custom: "Интервал",
  }[task.repeat];
}
function pickDay(days, day) {
  return days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
}
function nextChosenDay(start, days) {
  if (!days.length) throw new Error("Выберите хотя бы один день");
  for (let i = 0; i < 7; i++) {
    const d = shiftDay(start, i);
    if (days.includes(d.getDay())) return d;
  }
  throw new Error("Некорректный день недели");
}
// The displayed week is a browsing position. When today's weekday is
// checked, start today unless the user explicitly keeps the calendar date.
function startChoice(selected, days, interval, keepCalendar, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const canChoose =
    !interval &&
    days.includes(today.getDay()) &&
    localKey(selected) !== localKey(today);
  const fromToday = canChoose && !keepCalendar;
  return { canChoose, fromToday, base: fromToday ? today : selected };
}
function buildSchedule(
  selected,
  days,
  everyWeek,
  interval = false,
  previous = null,
) {
  const weekdays = WEEK.filter((d) => days.includes(d));
  const start = interval ? selected : nextChosenDay(selected, weekdays);
  const repeat = interval
    ? "custom"
    : !everyWeek && weekdays.length === 1
      ? "once"
      : everyWeek && weekdays.length === 7
        ? "daily"
        : everyWeek &&
            weekdays.length === 5 &&
            !weekdays.includes(6) &&
            !weekdays.includes(0)
          ? "weekdays"
          : everyWeek && weekdays.length === 1
            ? "weekly"
            : "days";
  const unchanged =
    previous &&
    previous.repeat === repeat &&
    (repeat !== "days" || previous.everyWeek === everyWeek) &&
    (interval || daysLabel(selectedDays(previous)) === daysLabel(weekdays));
  const anchor = unchanged ? new Date(previous.date + "T12:00:00") : start;
  return {
    start,
    fields: {
      repeat,
      date: localKey(anchor),
      weekday: anchor.getDay(),
      ...(repeat === "days" ? { weekdays, everyWeek } : {}),
    },
  };
}
function localKey(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function setDone(row, date, done) {
  const dates = row.doneDates.filter((d) => d !== date);
  return { ...row, doneDates: done ? [...dates, date] : dates };
}
function toggleCheck(task, date, itemId) {
  if (itemId === undefined) {
    const checked = !task.doneDates.includes(date);
    const next = setDone(task, date, checked);
    if (task.subtasks?.length)
      next.subtasks = task.subtasks.map((item) => setDone(item, date, checked));
    return next;
  }
  const subtasks = task.subtasks.map((item) =>
    item.id === itemId
      ? setDone(item, date, !item.doneDates.includes(date))
      : item,
  );
  return setDone(
    { ...task, subtasks },
    date,
    subtasks.every((item) => item.doneDates.includes(date)),
  );
}
function checklistFields(items, doneDates, date) {
  const subtasks = items
    .map((item) => ({ ...item, title: item.title.trim() }))
    .filter((item) => item.title);
  if (!subtasks.length) return { doneDates };
  return setDone(
    { subtasks, doneDates },
    date,
    subtasks.every((item) => item.doneDates.includes(date)),
  );
}
function occurs(task, date) {
  if (task.date && date < task.date) return false;
  const day = new Date(date + "T12:00:00").getDay();
  switch (task.repeat) {
    case "days":
      return (
        task.weekdays.includes(day) &&
        (task.everyWeek ||
          date < localKey(shiftDay(new Date(task.date + "T12:00:00"), 7)))
      );
    case "once":
      return task.date === date;
    case "weekly":
      return task.weekday === day;
    case "weekdays":
      return day > 0 && day < 6;
    default:
      return ["daily", "custom"].includes(task.repeat);
  }
}
function summary(tasks, date) {
  const planned = tasks.filter((t) => occurs(t, date));
  const pending = planned
    .filter((t) => !t.doneDates?.includes(date))
    .sort((a, b) => a.time.localeCompare(b.time));
  const total = planned.length,
    completed = total - pending.length;
  return {
    total,
    completed,
    percent: total ? Math.round((completed * 100) / total) : 0,
    next: pending[0],
  };
}

function formatTimeInput(value) {
  let digits = value.replace(/\D/g, "").slice(0, 4);
  // A single-digit hour like 9:30 or 930 cannot start a 24-hour pair.
  if (
    /^\d:/.test(value) ||
    (digits.length >= 2 &&
      Number(digits.slice(0, 2)) > 23 &&
      digits.length <= 3 &&
      digits[0] !== "2")
  )
    digits = "0" + digits;
  return digits.length <= 2
    ? digits
    : digits.slice(0, 2) + ":" + digits.slice(2);
}
function suggestedTime(isToday, now = new Date()) {
  if (!isToday) return "09:00";
  const fromMidnight = now.getHours() * 60 + now.getMinutes();
  const slot = Math.min(1439, 15 * (Math.floor(fromMidnight / 15) + 1));
  return (
    String(Math.floor(slot / 60)).padStart(2, "0") +
    ":" +
    String(slot % 60).padStart(2, "0")
  );
}
function quickEntry(input, fallback) {
  const text = input.trim();
  if (!text) return null;
  const match = /^(.+?)\s+(?:в\s+)?(\d{1,2}):(\d{2})$/i.exec(text);
  if (!match) return { title: text, time: fallback };
  if (+match[2] > 23 || +match[3] > 59) return null;
  return {
    title: match[1].trim(),
    time: match[2].padStart(2, "0") + ":" + match[3],
  };
}
function mondayIndex(day) {
  return (day.getDay() + 6) % 7;
}

// Calendar arithmetic keeps the local weekday across daylight saving changes.
function shiftDay(day, offset) {
  const next = new Date(day);
  next.setDate(next.getDate() + offset);
  return next;
}

function firstTaskDay(selected, repeat) {
  const weekday = selected.getDay();
  if (repeat === "weekdays" && (weekday === 0 || weekday === 6))
    return shiftDay(selected, weekday === 6 ? 2 : 1);
  return selected;
}

const rank = { urgent: 0, high: 1, normal: 2, low: 3 };
function dayTasks(tasks, date, filter) {
  return tasks
    .filter(
      (t) => occurs(t, date) && (filter === "all" || t.priority === filter),
    )
    .sort(
      (a, b) =>
        Number(!!a.doneDates?.includes(date)) -
          Number(!!b.doneDates?.includes(date)) ||
        rank[a.priority] - rank[b.priority] ||
        a.time.localeCompare(b.time),
    );
}

module.exports = {
  startChoice,
  WEEK,
  DAY_NAMES,
  selectedDays,
  daysLabel,
  scheduleLabel,
  pickDay,
  nextChosenDay,
  buildSchedule,
  localKey,
  toggleCheck,
  checklistFields,
  firstTaskDay,
  mondayIndex,
  shiftDay,
  dayTasks,
  occurs,
  summary,
  formatTimeInput,
  suggestedTime,
  quickEntry,
};
