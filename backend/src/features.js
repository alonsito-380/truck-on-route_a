// Wires the feature modules that plug into shared registries (position pipeline stages, socket
// handlers and background jobs). Imported once by server.js; tests import what they need.
import { registerJob } from './jobs/index.js';
import { positionsPurgeJob } from './jobs/positionsPurge.js';
import { signalWatcherJob } from './jobs/signalWatcher.js';

registerJob(signalWatcherJob);
registerJob(positionsPurgeJob);
