require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
});
process.on("unhandledRejection", (err) => {
  console.error("Unhandled rejection:", err);
});

const express = require("express");
const cors = require("cors");
const http = require("http");
const { WebSocketServer } = require("ws");
const { initDb } = require("./db");
const customersRouter = require("./routes/customers");

const PORT = process.env.CUSTOMERS_PORT || 3002;
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

app.use(cors());
app.use(express.json());

function broadcast(data) {
  const payload = JSON.stringify(data);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(payload);
  }
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "customers-api" });
});

app.use("/api/customers", customersRouter);

wss.on("connection", (ws) => {
  ws.send(JSON.stringify({ type: "connected", service: "customers-api" }));
});

async function boot() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is required for the customers API.");
    process.exit(1);
  }

  try {
    await initDb();
  } catch (err) {
    console.error("Database init failed:", err.message);
    process.exit(1);
  }

  server.listen(PORT, () => {
    console.log(`Customers API running at http://localhost:${PORT}`);
  });
}

module.exports = { broadcast };

boot();
