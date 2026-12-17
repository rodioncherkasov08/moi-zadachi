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
module.exports = { occurs, summary };
