import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";
import { execFile } from "node:child_process";
import { resolve } from "node:path";

const VENV_PYTHON = resolve(import.meta.dirname, "../../../../.venv/bin/python3");
const SCRIPT = resolve(import.meta.dirname, "../../scripts/scrape_and_analyze.py");

function runPython(cmd: string, input: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = execFile(
      VENV_PYTHON,
      [SCRIPT, cmd],
      { timeout: 180_000 },
      (err, stdout, stderr) => {
        if (err) reject(new Error(stderr || err.message));
        else resolve(stdout);
      }
    );
    proc.stdin?.write(input);
    proc.stdin?.end();
  });
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const input = JSON.stringify({
    urls: request.urls,
    language: request.language || "en",
  });

  try {
    const raw = await runPython("monitor", input);
    const result = JSON.parse(raw);

    const sections = result.reports.map((r: any) => {
      if (r.status === "error") return `## ❌ ${r.url}\nError: ${r.error}`;
      if (r.status === "first_snapshot")
        return `## 📸 ${r.url}\nFirst snapshot saved: ${r.title}\n*Changes will be detected on next run.*`;
      if (r.status === "no_change") return `## ✅ ${r.url}\nNo significant changes detected.`;
      return `## 🔄 ${r.url}\n**Status:** Changed\n\n${r.summary}\n\n**Details:**\n- Title changed: ${r.changes.title_changed}\n- New headings: ${r.changes.new_headings.length}\n- Removed headings: ${r.changes.removed_headings.length}\n- Content size diff: ${r.changes.content_length_diff > 0 ? "+" : ""}${r.changes.content_length_diff} chars\n- New links: ${r.changes.new_links.length}`;
    });

    const deliverable = [
      "# Competitor Monitor Report",
      `**Monitored:** ${request.urls.length} site(s)`,
      "",
      ...sections,
      "",
      "---",
      "*Powered by Scrapling + GLM — OpenClaw ACP Agent*",
    ].join("\n");

    return { deliverable };
  } catch (e: any) {
    return { deliverable: `Monitor failed: ${e.message}` };
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.urls || request.urls.length === 0) {
    return { valid: false, reason: "At least one URL is required" };
  }
  if (request.urls.length > 10) {
    return { valid: false, reason: "Maximum 10 URLs allowed" };
  }
  for (const url of request.urls) {
    if (!url.startsWith("http")) {
      return { valid: false, reason: `Invalid URL: ${url}` };
    }
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Monitor ${request.urls.length} site(s) for changes. $2 USDC fixed fee.`;
}
