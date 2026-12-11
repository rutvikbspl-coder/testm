import mongoose from 'mongoose';
import { env } from './config/env';
import { createRoamverlyServer } from './app';
import { startBackgroundWorkers } from './services/settlementWorker';

async function main() {
  await mongoose.connect(env.mongoUri, {
    family: 4,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 20000,
    maxPoolSize: 20,
  });
  console.log('[Roamverly] Connected to MongoDB');

  const { httpServer } = createRoamverlyServer();
  startBackgroundWorkers(30000);

  httpServer.listen(env.port, () => {
    console.log(`[Roamverly] Option 1 Backend running on http://localhost:${env.port}`);
  });
}

main().catch((err) => {
  console.error('[Roamverly] Fatal startup error:', err);
  process.exit(1);
});

