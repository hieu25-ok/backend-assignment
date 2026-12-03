"use strict";
const express = require("express");

function createApp({ pg, mongo }) {             // nhận DB từ BÊN NGOÀI truyền vào (dependency injection)
  const app = express();
  app.use(express.json());                      // parse body JSON → req.body

  app.get("/health", async (req, res) => {
    try {
      await pg.query("SELECT 1");
      await mongo.command({ ping: 1 });
      res.json({ status: "ok", postgres: "up", mongodb: "up" });
    } catch (err) {
      res.status(503).json({ status: "error", message: "Database unavailable" }); // 503 = service unavailable
    }
  });

  app.use((req, res) => {                       // không route nào khớp → 404 dạng JSON
    res.status(404).json({ error: { code: "notFound", message: "Route not found" } });
  });

  return app;
}

module.exports = { createApp };