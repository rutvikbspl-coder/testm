import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './config/env';
import { AuthContext, errorHandler } from './middleware/auth';
import { authRouter } from './routes/authRoutes';
import { guestRouter } from './routes/guestRoutes';
import { hostRouter } from './routes/hostRoutes';
import { adminRouter } from './routes/adminRoutes';
import { complianceRouter } from './routes/compliancePages';
import { createSocialRouter } from './routes/socialRoutes';

export function createRoamverlyServer() {
  const app = express();
  const httpServer = http.createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: { origin: env.corsOrigin },
  });

  io.use((socket, next) => {
    const token = String(socket.handshake.auth?.token || '');
    if (!token) return next(new Error('Unauthorized'));
    try {
      const decoded = jwt.verify(token, env.jwtAccessSecret) as AuthContext;
      socket.data.auth = decoded;
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const uid = socket.data.auth?.userId;
    if (uid) {
      socket.join(`user:${uid}`);
    }
    socket.on('chat:join', (conversationId: string) => {
      if (conversationId) socket.join(`conv:${conversationId}`);
    });
  });

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: '10mb' }));

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'roamverly-backend',
      package: 'option-1-mvp',
      paymentMode: env.paymentMode,
      commissionFixedPaise: env.platformCommissionPaise,
    });
  });

  app.use('/', complianceRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', guestRouter);
  app.use('/api/v1/host', hostRouter);
  app.use('/api/v1', createSocialRouter(() => io));
  app.use('/api/v1/admin', adminRouter);

  app.use(errorHandler);

  return { app, httpServer, io };
}

