/**
 * OpenAI client. The API key is read on the server only and never reaches the browser.
 */
import "server-only";
import OpenAI from "openai";
import { env } from "./env.js";

let client = null;

export function getOpenAI(settings) {
  const apiKey = env.openaiKey();
  if (!apiKey) return null;
  if (!client) client = new OpenAI({ apiKey, timeout: settings.ai.timeoutMs, maxRetries: 1 });
  return client;
}

/** Strict JSON shape the model must return (title_keywords, title, tag_keyword_priority, description). */
export const LISTING_SCHEMA = {
  name: "etsy_listing",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["title_keywords", "title", "tag_keyword_priority", "description"],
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
      title: { type: "string" },
      tag_keyword_priority: { type: "array", items: { type: "string" } },
      description: { type: "string" },
    },
  },
};

/** Shape for the small "add missing keywords" step. */
export const SENTENCES_SCHEMA = {
  name: "keyword_sentences",
  strict: true,
  schema: {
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
  },
};
