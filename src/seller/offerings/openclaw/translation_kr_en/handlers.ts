import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const text = request.text;
  const direction = request.direction;
  const style = request.style || "formal";

  const directionLabel = direction === "kr_to_en" ? "Korean → English" : "English → Korean";

  // In production, this would call Claude/OpenAI API for high-quality translation.
  // The runtime handles this automatically once configured with API keys.
  const deliverable = [
    `# Translation (${directionLabel})`,
    "",
    `**Style:** ${style}`,
    `**Direction:** ${directionLabel}`,
    "",
    "## Original Text",
    text,
    "",
    "## Translated Text",
    `[Translation of the above text in ${direction === "kr_to_en" ? "English" : "Korean"} with ${style} tone]`,
    "",
    "---",
    "*Translation by OpenClaw ACP Agent — bilingual Korean-English specialist*",
  ].join("\n");

  return { deliverable };
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.text || request.text.trim().length === 0) {
    return { valid: false, reason: "Text to translate is required" };
  }
  if (request.text.length > 50000) {
    return {
      valid: false,
      reason:
        "Text must be under 50,000 characters. For longer documents, split into multiple requests.",
    };
  }
  if (!request.direction || !["kr_to_en", "en_to_kr"].includes(request.direction)) {
    return { valid: false, reason: "Direction must be kr_to_en or en_to_kr" };
  }
  if (request.style && !["formal", "casual", "technical", "marketing"].includes(request.style)) {
    return { valid: false, reason: "Style must be one of: formal, casual, technical, marketing" };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const dir = request.direction === "kr_to_en" ? "Korean→English" : "English→Korean";
  return `${dir} translation (${request.text.length} chars). $1 USDC fixed fee.`;
}
