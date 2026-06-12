import { spawn } from "node:child_process";
import http from "node:http";
import { chromium } from "playwright-core";

const baseUrl = "http://127.0.0.1:5173/";
const chromeCandidates = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);

async function isServerUp() {
  return new Promise((resolve) => {
    const request = http.get(baseUrl, (response) => {
      response.resume();
      resolve(response.statusCode && response.statusCode < 500);
    });
    request.on("error", () => resolve(false));
    request.setTimeout(700, () => {
      request.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await isServerUp()) return;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Dev server did not answer at ${baseUrl}`);
}

async function startServerIfNeeded() {
  if (await isServerUp()) return null;
  const child = spawn("npm", ["run", "dev", "--", "--port", "5173"], {
    cwd: process.cwd(),
    shell: true,
    stdio: "pipe",
    env: { ...process.env, BROWSER: "none" },
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  await waitForServer();
  return child;
}

async function findChromePath() {
  const fs = await import("node:fs");
  return chromeCandidates.find((candidate) => fs.existsSync(candidate));
}

async function run() {
  const server = await startServerIfNeeded();
  const executablePath = await findChromePath();
  if (!executablePath) throw new Error("No local Chromium/Chrome/Edge executable found for Playwright Core.");

  const errors = [];
  const browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

  const closeDrawer = async () => {
    await page.locator(".chartDetailsDrawer").getByRole("button", { name: /Fermer|Close/i }).click();
  };

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.removeItem("pfe-uhcp-local-database-v1");
    localStorage.removeItem("pfe-uhcp-language");
    localStorage.removeItem("pfe-uhcp-dashboard-help-hidden");
  });
  await page.reload({ waitUntil: "networkidle" });

  await page.getByRole("button", { name: /Formulation directe/i }).click();
  await page.getByRole("button", { name: /Exemple valide/i }).click();
  await page.getByRole("button", { name: /Enregistrer simulation/i }).click();
  await page.getByText(/Historique des simulations/i).waitFor({ timeout: 8000 });
  await page.getByText(/Simulation non validée expérimentalement/i).waitFor({ timeout: 8000 });

  const database = await page.evaluate(() => JSON.parse(localStorage.getItem("pfe-uhcp-local-database-v1") || "{}"));
  if (!Array.isArray(database.simulations) || database.simulations.length !== 1) {
    throw new Error("Saved simulation was not persisted in localStorage.");
  }

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Historique/i }).click();
  await page.getByText(/Simulation non validée expérimentalement/i).waitFor({ timeout: 8000 });

  await page.getByRole("button", { name: /Graphiques/i }).click();
  await page.getByText(/Cliquez sur un point/i).waitFor({ timeout: 8000 });
  const chartCount = await page.locator("canvas.clickableChart").count();
  if (chartCount < 3) throw new Error(`Expected clickable charts, found ${chartCount}.`);

  await page.locator("canvas.clickableChart").first().click({ position: { x: 300, y: 160 } });
  await page.locator(".chartDetailsDrawer").waitFor({ timeout: 8000 });
  await closeDrawer();

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.getByText(/Direct formulation/i).waitFor({ timeout: 8000 });
  if ((await page.evaluate(() => document.documentElement.lang)) !== "en") throw new Error("English language switch failed.");
  await page.getByRole("button", { name: "FR", exact: true }).click();
  await page.getByText(/Formulation directe/i).waitFor({ timeout: 8000 });

  await page.setViewportSize({ width: 390, height: 840 });
  await page.getByRole("button", { name: /Tableau de bord/i }).click();
  await page.getByText(/Ce logiciel permet/i).waitFor({ timeout: 8000 });

  if (errors.length) throw new Error(errors.join("\n"));
  await browser.close();
  if (server) server.kill();
  console.log("E2E checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
