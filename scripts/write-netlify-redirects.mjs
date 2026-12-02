import { mkdir, writeFile } from "node:fs/promises";

const productionApi = "https://handlelater-api-production-1013701012043.europe-west1.run.app";
const stagingApi = "https://taskmyscreen-api-staging-1013701012043.europe-west1.run.app";

const isProduction = process.env.CONTEXT === "production";
const apiBase = isProduction ? productionApi : stagingApi;

const redirects = [
  `/tms-api/* ${apiBase}/api/:splat 200`,
  "/* /index.html 200",
  "",
].join("\n");

await mkdir("dist", { recursive: true });
await writeFile("dist/_redirects", redirects, "utf8");

console.log(`Redirections Netlify générées pour : ${isProduction ? "Production" : "Staging"}`);
