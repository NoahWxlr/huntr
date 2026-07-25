"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/crypto/keys";
import type { Enums } from "@/lib/database.types";

export type ActionResult = { error?: string; message?: string };

const PROVIDERS: Enums<"key_provider">[] = ["anthropic", "adzuna", "jsearch"];

export async function saveApiKey(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const provider = String(formData.get("provider")) as Enums<"key_provider">;
  const key = String(formData.get("key") ?? "").trim();
  if (!PROVIDERS.includes(provider)) return { error: "Unknown provider" };
  if (key.length < 8) return { error: "That doesn't look like a valid key." };

  const { error } = await supabase.from("api_keys").upsert(
    {
      user_id: user.id,
      provider,
      key_ciphertext: encryptSecret(key),
      key_last4: key.slice(-4),
    },
    { onConflict: "user_id,provider" }
  );

  if (error) return { error: error.message };
  revalidatePath("/settings/profile");
  return { message: "Key saved." };
}

export async function deleteApiKey(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const provider = String(formData.get("provider")) as Enums<"key_provider">;
  if (!PROVIDERS.includes(provider)) return;

  await supabase
    .from("api_keys")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", provider);
  revalidatePath("/settings/profile");
}
