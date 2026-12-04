import mongoose from 'mongoose';
import { env } from './config/env';
import { createRoamverlyServer } from './app';
import { startBackgroundWorkers } from './services/settlementWorker';

async function main() {
  await mongoose.connect(env.mongoUri);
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

