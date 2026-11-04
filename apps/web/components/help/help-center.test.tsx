import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
(globalThis as { React?: typeof React }).React = React;
import { HelpCenter } from "./help-center";
import { GUIDES } from "./content";
import { helpAccess } from "./access";

const render = (roles: string[], platform = false) => {
  const a = helpAccess({ platform, roles });
  return renderToStaticMarkup(<HelpCenter guides={a.guides} families={a.families} everything={a.everything} back="/pilot/connected" />);
};
const titles = (html: string) => GUIDES.filter(g => html.includes(`href="#${g.id}"`)).map(g => g.id);

describe("Centro de ayuda", () => {
  it("a cashier sees only the register guide", () => {
    const html = render(["pos_cashier"]);
    expect(titles(html)).toEqual(["caja"]);
    expect(html).not.toContain('href="#familias"');
  });
  it("a school admin sees the school guide and the families page", () => {
    const html = render(["school_admin"]);
    expect(titles(html)).toEqual(["colegio"]);
    expect(html).toContain('href="#familias"');
  });
  it("a cafeteria admin sees the cafeteria and register guides", () => {
    expect(titles(render(["cafeteria_admin"]))).toEqual(["cafeteria", "caja"]);
  });
  it("PIKAS staff see everything and are told so", () => {
    const html = render([], true);
    expect(titles(html)).toEqual(["colegio", "cafeteria", "caja"]);
    expect(html).toContain('href="#familias"');
    expect(html).toContain("Vista PIKAS");
  });
  it("someone with no access sees a plain explanation instead of guides", () => {
    const html = render([]);
    expect(titles(html)).toEqual([]);
    expect(html).toContain("todavía no tiene un colegio, una cafetería o una caja asignados");
  });
  it("every screen a guide references exists in public/ayuda, and nothing names the real operator", async () => {
    const { existsSync } = await import("node:fs");
    for (const g of GUIDES) for (const s of g.steps) for (const [name] of s.img) expect(existsSync(`public/ayuda/${name}.webp`)).toBe(true);
    expect(JSON.stringify(GUIDES)).not.toMatch(/Edwin|Oscar/);
  });
});
