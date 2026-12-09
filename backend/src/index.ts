import { Elysia } from "elysia";

const port = Number(process.env.PORT ?? 3001);

const app = new Elysia()
  .get("/health", () => ({ ok: true, service: "monolith-backend" }))
  .listen(port);

console.log(`Monolith backend running at http://localhost:${port}`);
