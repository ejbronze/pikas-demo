"use client";
import Link from "next/link";
import { createContext, useContext, useState } from "react";
import { TaskActions, TaskCancelButton, TaskWindow } from "../task-window";

// Customer Resumen drill-downs: every number on the Resumen opens what is behind it in a side panel
// (the shared TaskWindow "sheet": focus trap, Escape, focus return, full screen on phones), with a
// line saying how the number is counted and the links that act on it. Panels hold only what the
// page already read (counts, cajas, POS staff names, School-owned student status); no new reads.
export type PanelTone = "ok" | "warn" | "school" | "muted";
export type PanelRow = { key: string; name: string; meta?: string; status?: string; tone?: PanelTone; href?: string };
export type PanelAction = { label: string; href?: string; copy?: string };
export type Panel = { kicker: string; title: string; source: string; rows: PanelRow[]; empty?: string; actions: PanelAction[] };
export type PanelKey = "cafeterias" | "admin" | "personal" | "cajas" | "productos" | "estudiantes" | "venta";

const Open = createContext<{ open: (k: PanelKey) => void; has: (k: PanelKey) => boolean }>({ open: () => {}, has: () => false });

export function ResumenPanels({ panels, children }: { panels: Partial<Record<PanelKey, Panel>>; children: React.ReactNode }) {
  const [current, setCurrent] = useState<PanelKey | null>(null);
  const panel = current ? panels[current] : null;
  return <Open.Provider value={{ open: setCurrent, has: k => !!panels[k] }}>
    {children}
    {panel && <TaskWindow variant="sheet" title={panel.title} context={panel.kicker} onClose={() => setCurrent(null)}
      footer={<TaskActions>{panel.actions.map(a => <PanelActionButton key={a.label} action={a} />)}<TaskCancelButton>Cerrar</TaskCancelButton></TaskActions>}>
      <div className="space-y-4">
        <p className="rs-source"><span className="font-bold">De dónde sale:</span> {panel.source}</p>
        {panel.rows.length === 0 ? <p className="text-sm text-slate-600">{panel.empty ?? "Nada que mostrar todavía."}</p>
          : <ul className="rs-panel-rows">{panel.rows.map(r => {
            const body = <><span className="rs-panel-text"><span className="font-bold">{r.name}</span>{r.meta && <span className="text-sm text-slate-600">{r.meta}</span>}</span>
              {r.status && <span className="rs-pill" data-tone={r.tone ?? "muted"}>{r.status}</span>}</>;
            return <li key={r.key}>{r.href ? <Link className="rs-panel-row" href={r.href}>{body}</Link> : <div className="rs-panel-row">{body}</div>}</li>;
          })}</ul>}
      </div>
    </TaskWindow>}
  </Open.Provider>;
}

// A number or fact that opens its panel; without a panel for it (no operations read), it is the plain link.
export function PanelTrigger({ panel, href, className, label, children, ...rest }: { panel: PanelKey; href: string; className: string; label?: string; children: React.ReactNode } & Record<`data-${string}`, string | boolean | undefined>) {
  const ctx = useContext(Open);
  if (!ctx.has(panel)) return <Link className={className} href={href} {...rest}>{children}</Link>;
  return <button type="button" className={className} onClick={() => ctx.open(panel)} aria-label={label} aria-haspopup="dialog" {...rest}>{children}</button>;
}

function PanelActionButton({ action }: { action: PanelAction }) {
  const [copied, setCopied] = useState(false);
  if (action.copy) return <button type="button" className="btn-secondary" onClick={() => navigator.clipboard?.writeText(action.copy!).then(() => setCopied(true), () => setCopied(false))}>
    {copied ? "Copiado" : action.label}<span className="sr-only" aria-live="polite">{copied ? " · mensaje copiado" : ""}</span></button>;
  return <Link className="btn" href={action.href!}>{action.label}</Link>;
}
