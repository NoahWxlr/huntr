import "server-only";
import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/crypto/keys";

export interface StreamTextOptions {
  system: string;
  prompt: string;
  model: string;
  maxTokens?: number;
}

export interface AiProvider {
  streamText(opts: StreamTextOptions): Promise<ReadableStream<Uint8Array>>;
}

export class MissingKeyError extends Error {
  constructor(provider: string) {
    super(`No ${provider} API key saved — add one in Settings → API keys.`);
    this.name = "MissingKeyError";
  }
}

// Load the signed-in user's decrypted Anthropic key + preferred model.
export async function getUserAiContext(): Promise<{
  apiKey: string;
  model: string;
  userId: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");

  const [{ data: key }, { data: profile }] = await Promise.all([
    supabase
      .from("api_keys")
      .select("key_ciphertext")
      .eq("provider", "anthropic")
      .maybeSingle(),
    supabase.from("profiles").select("default_model").eq("id", user.id).single(),
  ]);
  if (!key) throw new MissingKeyError("Anthropic");

  return {
    apiKey: decryptSecret(key.key_ciphertext),
    model: profile?.default_model ?? "claude-opus-4-8",
    userId: user.id,
  };
}
