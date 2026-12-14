import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, select, limit, isDemoMode } = vi.hoisted(() => {
  const limit = vi.fn();
  const select = vi.fn(() => ({ limit }));
  return { limit, select, createClient: vi.fn(() => ({ from: vi.fn(() => ({ select })) })), isDemoMode: vi.fn() };
});
vi.mock("@supabase/supabase-js", () => ({ createClient }));
vi.mock("@/lib/env", () => ({ isDemoMode }));
vi.mock("@/lib/supabase/config", () => ({
  getSupabasePublicConfig: () => ({ url: "https://ref.supabase.co", anonKey: "anon" }),
}));

import { GET } from "./route";

const call = (auth?: string) =>
  GET(new NextRequest("https://pikas-pikas.app/api/cron/keepalive", { headers: auth ? { authorization: auth } : {} }));

describe("Supabase keep-alive cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isDemoMode.mockReturnValue(false);
    limit.mockResolvedValue({ data: [], error: null });
    delete process.env.CRON_SECRET;
  });
  afterEach(() => { delete process.env.CRON_SECRET; });

  it("makes one anonymous read-only request and reports the database reached", async () => {
    const r = await call();
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, reached: "database" });
    expect(select).toHaveBeenCalledWith("id");
    expect(limit).toHaveBeenCalledWith(1);
  });

  it("treats a Postgres permission refusal as activity", async () => {
    limit.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied" } });
    expect((await call()).status).toBe(200);
  });

  it("reports other failures so a broken job is visible in the Vercel logs", async () => {
    limit.mockResolvedValue({ data: null, error: { code: "PGRST301", message: "x" } });
    expect((await call()).status).toBe(502);
  });

  it("requires the Vercel cron secret when one is configured", async () => {
    process.env.CRON_SECRET = "s3cret";
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect((await call("Bearer s3cret")).status).toBe(200);
  });

  it("does nothing in demo mode", async () => {
    isDemoMode.mockReturnValue(true);
    expect(await (await call()).json()).toEqual({ ok: true, skipped: "demo" });
    expect(createClient).not.toHaveBeenCalled();
  });
});
