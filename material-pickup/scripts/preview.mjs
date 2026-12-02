import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import { once } from "node:events";
import worker from "../dist/server/index.js";

mkdirSync(".local", { recursive: true });
const sql = new DatabaseSync(".local/inventory.sqlite");
sql.exec("PRAGMA foreign_keys = ON; CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)");
for (const file of readdirSync("drizzle").filter((name) => name.endsWith(".sql")).sort()) {
  if (sql.prepare("SELECT name FROM local_migrations WHERE name = ?").get(file)) continue;
  sql.exec("BEGIN");
  try {
    sql.exec(readFileSync("drizzle/" + file, "utf8"));
    sql.prepare("INSERT INTO local_migrations VALUES (?)").run(file);
    sql.exec("COMMIT");
  } catch (error) {
    sql.exec("ROLLBACK");
    throw error;
  }
}

function statement(query, args = []) {
  const prepared = sql.prepare(query);
  return {
    bind: (...values) => statement(query, values),
    all: async () => ({ results: prepared.all(...args) }),
    first: async (column) => {
      const row = prepared.get(...args);
      return (column ? row?.[column] : row) ?? null;
    },
    run: () => ({ meta: prepared.run(...args) }),
  };
}

const DB = {
  prepare: statement,
  async batch(statements) {
    sql.exec("BEGIN");
    try {
      const results = statements.map((entry) => entry.run());
      sql.exec("COMMIT");
      return results;
    } catch (error) {
      sql.exec("ROLLBACK");
      throw error;
    }
  },
};

const portIndex = process.argv.indexOf("--port");
const hostIndex = process.argv.indexOf("--host");
const port = portIndex === -1 ? 4173 : Number(process.argv[portIndex + 1]);
const host = hostIndex === -1 ? "127.0.0.1" : process.argv[hostIndex + 1];
const server = createServer(async (incoming, outgoing) => {
  try {
    const headers = new Headers(incoming.headers);
    const testBorrower = headers.get("x-local-test-role") === "borrower";
    headers.set("oai-authenticated-user-id", testBorrower ? "local-borrower" : "local-manager");
    headers.set("oai-authenticated-user-email", testBorrower ? "borrower@example.invalid" : "manager@example.invalid");
    headers.set("oai-authenticated-user-full-name", encodeURIComponent(testBorrower ? "測試借用者" : "測試負責人"));
    headers.set("oai-authenticated-user-full-name-encoding", "percent-encoded-utf-8");
    const body = (incoming.method === "GET" || incoming.method === "HEAD") ? undefined : await new Response(incoming).arrayBuffer();
    const request = new Request("http://" + incoming.headers.host + incoming.url, { method: incoming.method, headers, body });
    const response = await worker.fetch(request, { DB, MANAGER_EMAIL: "manager@example.invalid" });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    outgoing.writeHead(500);
    outgoing.end();
  }
});
server.listen(port, host);
await once(server, "listening");
console.log("Local preview listening on http://" + host + ":" + port);
