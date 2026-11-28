import puppeteer from "puppeteer-extra";
import pluginStealth from "puppeteer-extra-plugin-stealth";
import AdblockerPlugin from "puppeteer-extra-plugin-adblocker";
import type { Browser } from "puppeteer";
import type { Shot } from "../types";
import { parseShots, shotSelector } from "./parse";

export interface BrowserScrapeOptions {
  disableSandbox: boolean;
  headless: boolean;
  executablePath: string | undefined;
}

let pluginsConfigured = false;

function setupPlugins(): void {
  if (pluginsConfigured) return;

  const ps = pluginStealth();
  ps.enabledEvasions.delete("user-agent-override");
  puppeteer.use(ps);
  puppeteer.use(AdblockerPlugin({ blockTrackers: true }));

  pluginsConfigured = true;
}

function getLaunchOptions(
  options: BrowserScrapeOptions
): NonNullable<Parameters<typeof puppeteer.launch>[0]> {
  const args = ["--disable-dev-shm-usage", "--disable-gpu"];
  if (options.disableSandbox) {
    args.push("--no-sandbox", "--disable-setuid-sandbox");
  }

  const baseOptions = {
    headless: options.headless,
    args,
  };

  if (!options.executablePath) {
    return baseOptions;
  }

  return {
    ...baseOptions,
    executablePath: options.executablePath,
  };
}

async function launchBrowser(
  launchOptions: NonNullable<Parameters<typeof puppeteer.launch>[0]>
): Promise<Browser> {
  try {
    return await puppeteer.launch(launchOptions);
  } catch (primaryError) {
    if (launchOptions.executablePath) throw primaryError;

    try {
      return await puppeteer.launch({
        ...launchOptions,
        channel: "chrome",
      });
    } catch (fallbackError) {
      const primaryMessage = primaryError instanceof Error ? primaryError.message : String(primaryError);
      const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      throw new Error(
        `${primaryMessage} | Fallback Chrome launch failed: ${fallbackMessage}`
      );
    }
  }
}

export async function getTopFromBrowser(options: BrowserScrapeOptions): Promise<Shot[]> {
  setupPlugins();

  const launchOptions = getLaunchOptions(options);
  let browser: Browser | null = null;

  try {
    browser = await launchBrowser(launchOptions);
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto("https://dribbble.com/shots", {
      waitUntil: "networkidle2",
      timeout: 60000,
    });

    await page.evaluate(() => window.scrollBy(0, document.body.scrollHeight));
    await Bun.sleep(800);

    const cards = await page.$$eval(shotSelector, (nodes) => nodes.map((node) => node.outerHTML).join("\n"));
    return parseShots(cards);
  } finally {
    if (browser) {
      await browser.close().catch(() => undefined);
    }
  }
}
