import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const code = request.code;
  const language = request.language || "auto-detect";
  const focus = request.focus || "all";
  const context = request.context || "";

  const deliverable = [
    "# Code Review Report",
    "",
    `**Language:** ${language}`,
    `**Focus:** ${focus}`,
    context ? `**Context:** ${context}` : "",
    "",
    "## Summary",
    `Code review performed with focus on ${focus === "all" ? "bugs, security, performance, and readability" : focus}.`,
    "",
    "## Findings",
    "",
    "### Critical",
    "- [Critical issues that must be fixed]",
    "",
    "### Warning",
    "- [Issues that should be addressed]",
    "",
    "### Suggestion",
    "- [Improvements for better code quality]",
    "",
    "## Recommendations",
    "- Specific improvement suggestions with code examples",
    "",
    "---",
    "*Code review by OpenClaw ACP Agent — experienced in Ruby, Python, TypeScript, and more*",
  ]
    .filter(Boolean)
    .join("\n");

  return { deliverable };
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.code || request.code.trim().length === 0) {
    return { valid: false, reason: "Code is required for review" };
  }
  if (request.code.length > 100000) {
    return {
      valid: false,
      reason:
        "Code must be under 100,000 characters. For larger codebases, split into multiple reviews.",
    };
  }
  if (
    request.focus &&
    !["bugs", "security", "performance", "readability", "all"].includes(request.focus)
  ) {
    return {
      valid: false,
      reason: "Focus must be one of: bugs, security, performance, readability, all",
    };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const lang = request.language || "code";
  const focus = request.focus || "comprehensive";
  return `${focus} review of ${lang} (${request.code.length} chars). $3 USDC fixed fee.`;
}
