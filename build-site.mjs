// Builds both websites into one folder, site/. Customer at "/", admin at "/admin".
import { execSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

if (existsSync("live.env"))
  for (const line of readFileSync("live.env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(VITE_\w+)\s*=\s*(.*?)\s*$/);
    if (m) process.env[m[1]] = m[2];
  }
const api = process.env.VITE_API_URL ?? "";
if (!api.startsWith("https://") || api.includes("YOUR-") || !process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_KEY)
  throw new Error("Fill in live.env (copy live.env.example) with your real online values first.");

rmSync("site", { recursive: true, force: true });
for (const app of ["customer", "admin"]) {
  execSync("npm ci && npm run build", { cwd: `apps/${app}`, stdio: "inherit" });
  cpSync(`apps/${app}/dist`, app === "admin" ? "site/admin" : "site", { recursive: true });
}
writeFileSync("site/_redirects", "/admin /admin/index.html 200\n/admin/* /admin/index.html 200\n/* /index.html 200\n");
console.log("\nDone. Upload the folder: site");
