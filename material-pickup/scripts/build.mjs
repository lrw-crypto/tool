import { build } from "esbuild";
import { mkdir, readFile, copyFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const client = await build({
  entryPoints: ["app/main.tsx"],
  platform: "browser",
  bundle: true,
  minify: true,
  jsx: "automatic",
  target: ["es2020", "safari15.4"],
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
});
const js = client.outputFiles[0].text;
const css = await readFile("app/globals.css", "utf8");
const key = createHash("sha256").update(js).update(css).digest("hex").slice(0, 12);

await build({
  entryPoints: ["worker/index.ts"],
  bundle: true,
  platform: "neutral",
  format: "esm",
  target: "es2022",
  outfile: "dist/server/index.js",
  define: { CLIENT_JS: JSON.stringify(js), CLIENT_CSS: JSON.stringify(css), ASSET_KEY: JSON.stringify(key) },
});
await mkdir("dist/.openai", { recursive: true });
await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");

const migrations = (await readdir("drizzle")).filter((file) => file.endsWith(".sql")).sort();
for (const directory of ["dist/drizzle", "dist/server/drizzle"]) {
  await mkdir(directory, { recursive: true });
  for (const file of migrations) await copyFile("drizzle/" + file, directory + "/" + file);
}
await writeFile("dist/server/wrangler.json", JSON.stringify({
  main: "index.js",
  compatibility_date: "2026-05-15",
  d1_databases: [{ binding: "DB", database_name: "DB", migrations_dir: "drizzle" }],
}, null, 2));
