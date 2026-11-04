import { describe, expect, it } from "vitest";
import { helpAccess } from "./access";

describe("help center access", () => {
  it("PIKAS staff see every guide and the families page", () => {
    expect(helpAccess({ platform: true, roles: [] })).toEqual({ guides: ["colegio", "cafeteria", "caja"], families: true, everything: true });
  });
  it("each customer role sees only its own guides", () => {
    expect(helpAccess({ platform: false, roles: ["school_admin"] }).guides).toEqual(["colegio"]);
    expect(helpAccess({ platform: false, roles: ["cafeteria_admin"] }).guides).toEqual(["cafeteria", "caja"]);
    expect(helpAccess({ platform: false, roles: ["pos_cashier"] }).guides).toEqual(["caja"]);
    expect(helpAccess({ platform: false, roles: ["pos_supervisor"] }).guides).toEqual(["caja"]);
    expect(helpAccess({ platform: false, roles: ["account_admin"] }).guides).toEqual(["colegio", "cafeteria", "caja"]);
  });
  it("combines several memberships, keeps the guide order and ignores unknown roles", () => {
    expect(helpAccess({ platform: false, roles: ["pos_cashier", "school_admin", "something_else"] })).toEqual({ guides: ["colegio", "caja"], families: true, everything: false });
  });
  it("families page only for people who work with the school; nothing for no memberships", () => {
    expect(helpAccess({ platform: false, roles: ["cafeteria_admin"] }).families).toBe(false);
    expect(helpAccess({ platform: false, roles: [] })).toEqual({ guides: [], families: false, everything: false });
  });
});
