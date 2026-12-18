function occurs(task, date) {
  if (task.date && date < task.date) return false;
  const day = new Date(date + "T12:00:00").getDay();
  switch (task.repeat) {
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
