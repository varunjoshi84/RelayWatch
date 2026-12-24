const { startApiServer } = require('./src/processes/apiServer');
const { startOutboxDispatcher } = require('./src/processes/outboxDispatcher');
const { startWorker } = require('./src/processes/webhookWorker');

async function bootstrap() {
  const mode = process.argv[2] || 'all';

  if (mode === 'api') {
    await startApiServer();
    return;
  }
  if (mode === 'outbox') {
    await startOutboxDispatcher();
    return;
  }
  if (mode === 'worker') {
    await startWorker();
    return;
  }

  // Default: start API server, outbox dispatcher, and local worker together
  await startApiServer();
  await startOutboxDispatcher();
  await startWorker('worker-1');
}

bootstrap().catch((err) => {
  console.error('[RelayWatch] Fatal startup error:', err);
  process.exit(1);
});
