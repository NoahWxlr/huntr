import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { AiProvider, StreamTextOptions } from "./provider";

export function anthropicProvider(apiKey: string): AiProvider {
  return {
    async streamText(opts: StreamTextOptions): Promise<ReadableStream<Uint8Array>> {
      const client = new Anthropic({ apiKey });
      const stream = client.messages.stream({
        model: opts.model,
        max_tokens: opts.maxTokens ?? 16000,
        thinking: { type: "adaptive" },
        system: opts.system,
        messages: [{ role: "user", content: opts.prompt }],
      });

      const encoder = new TextEncoder();
      return new ReadableStream<Uint8Array>({
        start(controller) {
          stream.on("text", (text) => controller.enqueue(encoder.encode(text)));
          stream.on("end", () => controller.close());
          stream.on("error", (err) => controller.error(err));
        },
        cancel() {
          stream.abort();
        },
      });
    },
  };
}

export function describeAnthropicError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "Your Anthropic API key was rejected — check it in Settings → API keys.";
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "Anthropic rate limit hit — wait a moment and try again.";
  }
  if (err instanceof Anthropic.APIError) {
    return `Anthropic error: ${err.message}`;
  }
  return err instanceof Error ? err.message : String(err);
}
