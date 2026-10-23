import { logger } from '../config/logger.js';

// In-process background jobs. Each job is { name, start(), stop() }.
const jobs = [];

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
