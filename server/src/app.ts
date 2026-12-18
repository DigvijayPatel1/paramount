import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, isProd } from './config/env';
import { errorHandler, notFound } from './middleware/errorHandler';
import { globalLimiter } from './middleware/rateLimiter';
import routes from './routes';

const app = express();

// Required behind Render/Railway/Nginx/etc. so rate limiting sees the real client IP
if (isProd) app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10kb' })); // multipart resume uploads are handled by multer, not this
app.use(cookieParser());

app.get('/health', (_req, res) => res.json({ status: 'ok' })); // before limiter: uptime pings are free

app.use(globalLimiter);
app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

export default app;