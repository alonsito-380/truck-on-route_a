// Wires the feature modules that plug into shared registries (position pipeline stages, socket
// handlers and background jobs). Imported once by server.js; integration tests import it too.
import { registerJob } from './jobs/index.js';
import { positionsPurgeJob } from './jobs/positionsPurge.js';
import { signalWatcherJob } from './jobs/signalWatcher.js';
import { etaStage } from './services/eta/etaPipelineHandler.js';
import * as positionPipeline from './services/gps/positionPipeline.js';
import { arrivalNotifierStage } from './services/notifications/arrivalNotifier.js';
import { registerColoniaHandlers } from './sockets/coloniaHandlers.js';
import { registerSocketHandlers } from './sockets/index.js';

positionPipeline.use(etaStage);
positionPipeline.use(arrivalNotifierStage);
registerSocketHandlers(registerColoniaHandlers);

registerJob(signalWatcherJob);
registerJob(positionsPurgeJob);
