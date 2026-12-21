import app from './app.js';
import { connectDatabase } from './modules/auth/service.js';
import { initializeCatalog } from './data/persistent-store.js';
import { processLiveClassEmailQueue } from './modules/live-classes/notification-service.js';

const port = Number(process.env.PORT) || 3001;
const host = process.env.HOST || '0.0.0.0';

async function startServer() {
  try {
    await connectDatabase();
    console.log('MongoDB connected successfully.');
    app.listen(port, host, () => {
      console.log(`Skillpath API listening on http://${host}:${port}`);
    });
    let liveClassEmailWorkerRunning = false;
    const liveClassEmailWorker = setInterval(async () => {
      if (liveClassEmailWorkerRunning) return;
      liveClassEmailWorkerRunning = true;
      try {
        const database = await initializeCatalog();
        await processLiveClassEmailQueue(database, 20);
      } catch (error) {
        console.error(`Live-class email worker failed: ${error.message}`);
      } finally {
        liveClassEmailWorkerRunning = false;
      }
    }, 60_000);
    liveClassEmailWorker.unref?.();
    initializeCatalog()
      .then((database) => processLiveClassEmailQueue(database, 20))
      .catch((error) => console.error(`Live-class email worker startup failed: ${error.message}`));
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    process.exitCode = 1;
  }
}

startServer();
