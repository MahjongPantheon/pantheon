import cron from 'node-cron';
import { jobNames } from './jobs.js';
import { JobScheduler } from './scheduler.js';

const scheduler = new JobScheduler();
const task = cron.schedule('* * * * *', () => scheduler.runCycle(jobNames), {
  name: 'mimir-jobs',
  noOverlap: true,
});

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  task.stop();
  await scheduler.stop();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
