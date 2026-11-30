import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { corsOptions, rejectForeignOrigin } from './config/cors.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { apiRoutes } from './routes/index.js';
import { healthRoutes } from './routes/systemRoutes.js';

/** The Express app without listen(), so tests can use it with Supertest. */
export const app = express();

// Behind Caddy or Railway's proxy in production: trust the first proxy for req.ip and secure cookies.
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet());
app.use(cors(corsOptions));
app.use(rejectForeignOrigin);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use(healthRoutes);
app.use('/api/v1', apiRoutes);

app.use(notFound);
app.use(errorHandler);
