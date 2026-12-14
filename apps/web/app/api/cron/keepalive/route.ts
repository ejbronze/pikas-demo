import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isDemoMode } from "@/lib/env";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

// Keep-alive for the Supabase Free plan, which pauses a project after 7 days without database
// activity. Vercel Cron calls this once a day (see vercel.json). It makes one anonymous, read-only
// request that reaches Postgres. The anon role has no table grants, so the database answers with a
// permission error and no rows: that still counts as activity, and no data is read or written.
const ACTIVITY_TABLE = "financial_fee_policies";
const noStore = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  }
  if (isDemoMode()) return NextResponse.json({ ok: true, skipped: "demo" }, { headers: noStore });

  try {
    const { url, anonKey } = getSupabasePublicConfig();
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await supabase.from(ACTIVITY_TABLE).select("id").limit(1);
    // No error, or a refusal from Postgres itself, both mean the request reached the database.
    if (!error || error.code === "42501") {
      return NextResponse.json({ ok: true, reached: "database" }, { headers: noStore });
    }
    return NextResponse.json(
      { ok: false, error: error.code ?? "unknown" },
      { status: 502, headers: noStore },
    );
  } catch {
    return NextResponse.json({ ok: false, error: "unreachable" }, { status: 502, headers: noStore });
  }
}
