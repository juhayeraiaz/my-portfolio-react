import { TASKS } from '../data/catalog';

/** Off-ERP share and most common reason per task, highest share first. */
export function outsideByTask(db) {
  return TASKS.map((task) => {
    const reports = db.outside.filter((report) => report.task === task.id);
    const counts = {};
    for (const { reason } of reports) counts[reason] = (counts[reason] ?? 0) + 1;
    const inside = db.activity[task.id];
    const outside = reports.length;
    return {
      ...task,
      inside,
      outside,
      share: inside + outside ? (outside / (inside + outside)) * 100 : 0,
      reason: Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    };
  }).sort((a, b) => b.share - a.share);
}
