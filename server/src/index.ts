import express from "express";
import cors from "cors";
import { createItemRouter } from "./router/itemRouter.js";
import { ItemService } from "./service/item.service.js";
import { DynamicStorage } from "./storage/storage.impl2.js";
import { QueueImpl } from "./queue/queue.service.impl.js";

const app = express();
const PORT = Number(process.env.PORT) || 3100;

app.use(cors());
app.use(express.json());

const storage = new DynamicStorage();

const longQueue = new QueueImpl({
  batchSize: 500,
  flushIntervalMs: 10_000,
});
const shortQueue = new QueueImpl({
  batchSize: 500,
  flushIntervalMs: 1_000,
});

const itemsService = new ItemService(storage, shortQueue, longQueue);
app.use("/api/items", createItemRouter(itemsService));

const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(async (err) => {
    if (err) {
      console.error("Error while shutting down:", err);
    }
    try {
      await longQueue.stop();
      await shortQueue.stop();

      console.log("Queue stopped dasdas");
      process.exit(0);
    } catch {
      console.error("Failed to flush queue before shutdown");
      process.exit(1);
    }
  });
}
