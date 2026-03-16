import { Router } from "express";
import { ItemService } from "../service/item.service.js";
import { warn } from "node:console";

export function createItemRouter(itemService: ItemService) {
  const router = Router();

  router.get("/available", async (req, res) => {
    const query = String(req.query.query ?? "");
    const offset = Number(req.query.offset ?? 0);
    const limit = Number(req.query.limit ?? 20);

    const items = await itemService.getAvailableItems(query, offset, limit);
    console.log(items);

    res.json(items);
  });

  router.get("/selected", async (req, res) => {
    const query = String(req.query.query ?? "");
    const offset = Number(req.query.offset ?? 0);
    const limit = Number(req.query.limit ?? 20);

    const items = await itemService.getSelectedItems(query, offset, limit);
    console.log("selected items", items);

    res.json(items);
  });

  router.post("/", async (req, res) => {
    const { id } = req.body;
    const item = await itemService.addItem(id);
    res.status(201).json(item);
  });

  router.post("/select", async (req, res) => {
    try {
      const { id } = req.body;
      const item = await itemService.selectItem(id);
      res.status(201).json(item);
    } catch (err) {
      res.status(400).json({
        message: err instanceof Error ? err.message : "Failed to select item",
      });
    }
  });

  router.post("/unselect", async (req, res) => {
    try {
      const { id } = req.body;
      const item = await itemService.unselectItem(id);
      res.status(201).json(item);
    } catch (err) {
      res.status(400).json({
        message: err instanceof Error ? err.message : "Failed to unselect item",
      });
    }
  });

  router.post("/reorder", async (req, res) => {
    try {
      const { selectedId, targetId } = req.body;
      await itemService.reorderSelectedItems(selectedId, targetId);
      res.status(201).json({});
    } catch (err) {
      res.status(400).json({
        message: err instanceof Error ? err.message : "Failed to reorder items",
      });
    }
  });

  return router;
}
