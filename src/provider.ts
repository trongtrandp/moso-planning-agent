import { createOpenAI } from "@ai-sdk/openai";

// OpenRouter là OpenAI-compatible → dùng @ai-sdk/openai với baseURL của OpenRouter.
export const openrouter = createOpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});
