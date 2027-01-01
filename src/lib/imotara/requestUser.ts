// The signed-in person behind a request: Bearer token (phones, tablets, TV) or the web session cookie.
// null = not signed in (or the check failed — never guessed). Shared by the /api/tokens/* routes.
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { supabaseUserServer } from "@/lib/supabase/userServer";
import type { User } from "@supabase/supabase-js";

export async function requestUser(req: Request): Promise<User | null> {
  try {
    const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (bearer) {
      const { data } = await getSupabaseAdmin().auth.getUser(bearer);
      if (data?.user?.id) return data.user;
    }
    const supabase = await supabaseUserServer();
    const { data } = await supabase.auth.getUser();
    return data?.user?.id ? data.user : null;
  } catch {
    return null;
  }
}
