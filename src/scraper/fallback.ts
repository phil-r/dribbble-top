import type { Shot } from "../types";
import { parseShots } from "./parse";

export async function getTopFromHttpFallback(): Promise<Shot[]> {
  const response = await fetch("https://dribbble.com/shots", {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    },
  });

  if (!response.ok) {
    throw new Error(`Dribbble responded with status ${response.status}`);
  }

  return parseShots(await response.text());
}
