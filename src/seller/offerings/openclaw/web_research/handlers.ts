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
      { timeout: 120_000 },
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
    urls: request.urls || [],
    keyword: request.keyword || "",
    task: request.task || "Summarize and analyze this content with key findings",
    language: request.language || "en",
  });

  try {
    const raw = await runPython("research", input);
    const result = JSON.parse(raw);

    const sections = result.results.map((r: any) => {
      if (r.error) return `## ❌ ${r.url}\nError: ${r.error}`;
      return `## ${r.title || r.url}\n**Source:** ${r.url}\n\n${r.analysis}`;
    });

    const deliverable = [
      `# Web Research: ${result.query}`,
      "",
      ...sections,
      "",
      "---",
      "*Powered by Scrapling + GLM — OpenClaw ACP Agent*",
    ].join("\n");

    return { deliverable };
  } catch (e: any) {
    return { deliverable: `Research failed: ${e.message}` };
  }
}

export function validateRequirements(request: any): ValidationResult {
  if ((!request.urls || request.urls.length === 0) && !request.keyword) {
    return { valid: false, reason: "Provide at least one URL or a search keyword" };
  }
  if (request.urls && request.urls.length > 5) {
    return { valid: false, reason: "Maximum 5 URLs allowed" };
  }
  if (request.language && !["en", "kr"].includes(request.language)) {
    return { valid: false, reason: "Language must be 'en' or 'kr'" };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const target = request.keyword || (request.urls || []).join(", ");
  return `Web research on "${target}". $1 USDC fixed fee.`;
}
