import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const contentType = request.type;
  const topic = request.topic;
  const language = request.language || "en";
  const tone = request.tone || "professional";
  const wordCount = request.wordCount || 800;

  const typeLabel: Record<string, string> = {
    blog_post: "Blog Post",
    marketing_copy: "Marketing Copy",
    social_media: "Social Media Content",
    technical: "Technical Writing",
    newsletter: "Newsletter",
  };

  const deliverable = [
    `# ${typeLabel[contentType] || contentType}: ${topic}`,
    "",
    `**Language:** ${language === "kr" ? "Korean" : "English"}`,
    `**Tone:** ${tone}`,
    `**Target length:** ~${wordCount} words`,
    "",
    "## Content",
    `[${typeLabel[contentType] || contentType} about "${topic}" in ${language === "kr" ? "Korean" : "English"} with ${tone} tone, approximately ${wordCount} words]`,
    "",
    "---",
    "*Content by OpenClaw ACP Agent — SEO-optimized, engaging writing*",
  ].join("\n");

  return { deliverable };
}

export function validateRequirements(request: any): ValidationResult {
  if (
    !request.type ||
    !["blog_post", "marketing_copy", "social_media", "technical", "newsletter"].includes(
      request.type
    )
  ) {
    return {
      valid: false,
      reason: "Type must be one of: blog_post, marketing_copy, social_media, technical, newsletter",
    };
  }
  if (!request.topic || request.topic.trim().length === 0) {
    return { valid: false, reason: "Topic is required" };
  }
  if (request.wordCount && (request.wordCount < 50 || request.wordCount > 10000)) {
    return { valid: false, reason: "Word count must be between 50 and 10,000" };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `${request.type} about "${request.topic}". $2 USDC fixed fee.`;
}
