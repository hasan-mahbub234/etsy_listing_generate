/**
 * Claude client. The API key is read on the server only and never reaches the browser.
 * Model, effort and max tokens are set in config/settings.js (the `ai` section).
 */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "./env.js";

let client = null;

export function getClaude(settings) {
  const apiKey = env.claudeKey();
  if (!apiKey) return null;
  if (!client) client = new Anthropic({ apiKey, timeout: settings.ai.timeoutMs, maxRetries: 1 });
  return client;
}

/**
 * One Claude request that must answer with JSON matching `schema`.
 * Returns { raw, data, usage }. `data` is null if the answer could not be parsed.
 * Claude Haiku 5.5 does not accept `temperature`; `effort` controls how hard it thinks.
 */
export async function askClaude(claude, settings, { system, messages, schema, maxTokens }) {
  const response = await claude.messages.create({
    model: settings.ai.model,
    max_tokens: maxTokens || settings.ai.maxTokens,
    // The rules + examples are identical for every student, so they are cached (about 90% cheaper on repeat).
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages,
    output_config: { effort: settings.ai.effort, format: { type: "json_schema", schema } },
    // thinking: false = the model writes the answer straight away (much faster and cheaper).
    ...(settings.ai.thinking === false ? { thinking: { type: "disabled" } } : {}),
  });

  if (response.stop_reason === "refusal") {
    const err = new Error("Claude declined the request");
    err.code = "REFUSED";
    throw err;
  }

  // The answer may start with "thinking" blocks; only the text blocks hold the JSON.
  const raw = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    /* handled by the caller (retry) */
  }
  if (response.stop_reason === "max_tokens") {
    console.warn("[claude] answer was cut off at max_tokens; raise ai.maxTokens in config/settings.js");
  }
  return { raw, data, usage: response.usage };
}

/** JSON shape the model must return for a listing. */
export const LISTING_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title_keywords", "broad_keywords", "title", "tag_keyword_priority", "description", "student_notes"],
  properties: {
    title_keywords: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["role", "keyword"],
        properties: {
          role: { type: "string", enum: ["main", "secondary", "long_tail", "relevant", "broad"] },
          keyword: { type: "string" },
        },
      },
    },
    broad_keywords: { type: "array", items: { type: "string" } },
    title: { type: "string" },
    tag_keyword_priority: { type: "array", items: { type: "string" } },
    description: { type: "string" },
    // Messages for the student (never part of the listing), shown in "Before you publish".
    student_notes: { type: "array", items: { type: "string" } },
  },
};

/** Shape for the small "add missing keywords" step. */
export const SENTENCES_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sentences"],
  properties: {
    sentences: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["keyword", "block", "sentence"],
        properties: {
          keyword: { type: "string" },
          block: { type: "string", enum: ["overview", "benefits", "perfect_for"] },
          sentence: { type: "string" },
        },
      },
    },
  },
};
