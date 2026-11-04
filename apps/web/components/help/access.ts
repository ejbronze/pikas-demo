import type { GuideId } from "./content";

// Which help guides a signed-in person sees, from their memberships. PIKAS staff (any Platform capability) see every
// guide and the families/students page. Customers see only the guides for the work their roles do; the page never
// grants anything, it only chooses what to show.
export type HelpRole = "account_admin" | "school_admin" | "cafeteria_admin" | "pos_cashier" | "pos_supervisor";
export type HelpAccess = { guides: GuideId[]; families: boolean; everything: boolean };

const byRole: Record<HelpRole, GuideId[]> = {
  account_admin: ["colegio", "cafeteria", "caja"],
  school_admin: ["colegio"],
  cafeteria_admin: ["cafeteria", "caja"],
  pos_supervisor: ["caja"],
  pos_cashier: ["caja"],
};
const order: GuideId[] = ["colegio", "cafeteria", "caja"];

export function helpAccess({ platform, roles }: { platform: boolean; roles: readonly string[] }): HelpAccess {
  if (platform) return { guides: [...order], families: true, everything: true };
  const allowed = new Set<GuideId>();
  for (const role of roles) for (const id of byRole[role as HelpRole] ?? []) allowed.add(id);
  return { guides: order.filter(id => allowed.has(id)), families: allowed.has("colegio"), everything: false };
}
