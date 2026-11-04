import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HelpCenter } from "../../components/help/help-center";
import { helpAccess } from "../../components/help/access";
import { hasPlatformAuthority, resolvePikasIdentity } from "@/lib/auth/pikas-context";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { pagePath } from "../../lib/support/contracts";
import "./ayuda.css";

export const metadata: Metadata = { title: "Centro de ayuda · PIKAS", robots: { index: false } };

// «Ayuda». Any signed-in PIKAS person opens it from their menu. Which guides appear is decided here, on the server,
// from the person's own memberships (PIKAS staff: every guide). The page grants nothing and reads no business data.
export default async function HelpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const from = pagePath(typeof params.desde === "string" ? params.desde : null);
  let identity: Awaited<ReturnType<typeof resolvePikasIdentity>>;
  try { identity = await resolvePikasIdentity(await createSupabaseServerClient()); }
  catch { redirect("/login"); }
  if (identity.status === "unauthenticated") redirect("/login");
  const platform = hasPlatformAuthority(identity);
  const access = helpAccess({ platform, roles: identity.memberships.map(m => m.roleCode) });
  const back = from ?? (platform ? "/platform" : "/pilot/connected");
  return <HelpCenter guides={access.guides} families={access.families} everything={access.everything} back={back} />;
}
