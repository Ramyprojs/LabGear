'use strict';

const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const app = createApp();

const server = app.listen(PORT, () => {
  console.log(`[LabGear Hub] Server listening on http://localhost:${PORT}`);
});

function shutdown(signal) {
  console.log(`\n[LabGear Hub] Received ${signal}. Closing HTTP server and SQLite connection...`);
  if (typeof server.closeAllConnections === 'function') {
    server.closeAllConnections();
  }
  server.close(() => {
    app.closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
