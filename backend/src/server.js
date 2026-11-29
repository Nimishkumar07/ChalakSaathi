import { ensureFinancialIndexes } from './models/index.js';
import app from './app.js';
import config from './config/index.js';
import { connectDB, disconnectDB } from './utils/db.js';
import { createServer } from 'node:http';
import { attachRealtime } from './socket/index.js';

const start = async () => {
  await connectDB();
  await ensureFinancialIndexes();

  const server = createServer(app);
  const realtime = attachRealtime(server);
  server.listen(config.port, () => {
    console.log(
      `ChalakSaathi backend running on port ${config.port} [${config.nodeEnv}]`
    );
    if (!config.geminiApiKey) {
      console.log('Gemini API key not configured — running in rules-only mode');
    }
  });

  // --------------- Graceful shutdown ---------------
  const shutdown = async (signal) => {
    console.log(`\n${signal} received — shutting down gracefully…`);
    realtime.close(async () => {
      try {
        await disconnectDB();
      } catch (err) {
        console.error('Error during DB disconnect. Connection details omitted.');
      }
      process.exit(0);
    });

    // Force exit if graceful shutdown stalls
    setTimeout(() => {
      console.error('Shutdown timed out — forcing exit');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

start().catch((err) => {
  console.error('Failed to start server. Check database availability and configuration.');
  process.exit(1);
});
