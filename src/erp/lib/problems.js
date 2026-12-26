import { IMPACTS } from '../data/catalog';

const DAY = 86_400_000;

/** Days a problem has been open, or took to fix. */
export const daysOpen = (problem, now = Date.now()) =>
  Math.max(0, (new Date(problem.fixedAt ?? now) - new Date(problem.at)) / DAY);

export const promisedDays = (problem) => IMPACTS.find((impact) => impact.id === problem.impact).days;
export const isOverdue = (problem, now) => problem.status !== 'fixed' && daysOpen(problem, now) > promisedDays(problem);
