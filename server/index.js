import { createApp } from './app.js';

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';

const { app, dbClient, repository } = createApp();

const server = app.listen(port, host, () => {
  console.log(`LabGear Hub listening at http://${host}:${port} (SQLite driver: ${repository.driver})`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down LabGear Hub gracefully...`);
  server.close(() => {
    dbClient.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
