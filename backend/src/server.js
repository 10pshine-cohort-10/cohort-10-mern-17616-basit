const http = require('http');
const app = require('./app');
const env = require('./config/env');
const logger = require('./config/logger');
const db = require('./config/database');
const { initSocketServer } = require('./realtime/socketServer');

env.assertJwtSecret();

const server = http.createServer(app);
const io = initSocketServer(server);

async function startServer() {
  try {
    await db.checkConnection();
    logger.info('Connected to MySQL database');
  } catch (err) {
    logger.warn(
      { err: err.message },
      'MySQL database is not reachable yet; server will start and retry queries on demand'
    );
  }

  server.listen(env.port, () => {
    logger.info({ port: env.port, env: env.nodeEnv }, 'Notes App backend server listening');
  });
}

function shutdown(signal) {
  logger.info({ signal }, 'Graceful shutdown initiated');
  const forceExitTimer = setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  io.close(async (ioErr) => {
    if (ioErr) {
      logger.error({ err: ioErr }, 'Error while closing Socket.IO server');
    }

    try {
      await db.closePool();
      logger.info('HTTP and Socket.IO servers closed');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Failed to close MySQL pool cleanly during shutdown');
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled Promise Rejection');
});

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught Exception');
  process.exit(1);
});

startServer();
