import { logger } from '../config/logger.js';

// In-process background jobs. Each job is { name, start(), stop() }.
const jobs = [];
// Last successful run per job name, read by /readyz.
const lastRuns = new Map();

export function recordJobRun(name, at = new Date()) {
  lastRuns.set(name, at);
}

/** Date of the last successful run of `name`, or null if it has not run yet. */
export function lastJobRun(name) {
  return lastRuns.get(name) ?? null;
}

export function registerJob(job) {
  jobs.push(job);
}

export function startJobs() {
  for (const job of jobs) {
    job.start();
    logger.info({ job: job.name }, 'job started');
  }
}

export async function stopJobs() {
  for (const job of jobs) await job.stop();
}
