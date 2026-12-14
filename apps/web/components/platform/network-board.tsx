"use client";
import Link from "next/link";
import { useState } from "react";

// Inicio: the network's counts are filters. Picking one narrows the cafeterías and clients below in
// place (no trip to Reportes); picking it again, or "Ver todo", clears it. Rows are prepared on the
// server from the same readiness + per-cafetería facts the rest of Platform uses.
export type BoardFilter = "all" | "configuring" | "ready" | "operating" | "sellable" | "students";
export type BoardCustomer = { id: string; name: string; code: string; href: string; launch: "configuring" | "ready" | "operating" | "inactive"; launchLabel: string; progress: string; next: string };
export type BoardCafeteria = { id: string; name: string; place: string; customerId: string; customer: string; href: string; cajas: string; cajasOk: boolean; products: number; students: string; studentsOk: boolean; sellable: boolean };

// Customer-level filters narrow both lists to those customers; cafetería-level ones narrow the cafeterías
// and keep the clients that own them.
export function filterBoard(customers: BoardCustomer[], cafeterias: BoardCafeteria[], filter: BoardFilter) {
  if (filter === "all") return { customers, cafeterias };
  if (filter === "sellable" || filter === "students") {
    const cafs = cafeterias.filter(c => filter === "sellable" ? c.sellable : !c.studentsOk), owners = new Set(cafs.map(c => c.customerId));
    return { customers: customers.filter(c => owners.has(c.id)), cafeterias: cafs };
  }
  const shown = customers.filter(c => c.launch === filter), ids = new Set(shown.map(c => c.id));
  return { customers: shown, cafeterias: cafeterias.filter(c => ids.has(c.customerId)) };
}

const tone = (ok: boolean, school = false) => ok ? "ok" : school ? "school" : "warn";

export function NetworkBoard({ customers, cafeterias, reportsHref }: { customers: BoardCustomer[]; cafeterias: BoardCafeteria[] | null; reportsHref: string }) {
  const [filter, setFilter] = useState<BoardFilter>("all");
  const active = customers.filter(c => c.launch !== "inactive");
  const cafs = cafeterias ?? [];
  const cards: { key: BoardFilter; label: string; value: number | string; sub: string; level: "customer" | "cafeteria" }[] = [
    { key: "all", label: "Clientes activos", value: active.length, sub: cafeterias ? `${cafs.length} ${cafs.length === 1 ? "cafetería" : "cafeterías"} en operación` : "en la red", level: "customer" },
    { key: "configuring", label: "En configuración", value: active.filter(c => c.launch === "configuring").length, sub: "con pasos pendientes", level: "customer" },
    { key: "ready", label: "Listos para operar", value: active.filter(c => c.launch === "ready").length, sub: "esperando la primera venta", level: "customer" },
    { key: "operating", label: "Operando", value: active.filter(c => c.launch === "operating").length, sub: "con ventas reales", level: "customer" },
    ...(cafeterias ? [
      { key: "sellable" as const, label: "Cafeterías que venden", value: `${cafs.filter(c => c.sellable).length}/${cafs.length}`, sub: "caja con personal y productos", level: "cafeteria" as const },
      { key: "students" as const, label: "Esperan al colegio", value: cafs.filter(c => !c.studentsOk).length, sub: "sin estudiantes habilitados", level: "cafeteria" as const },
    ] : []),
  ];
  const { customers: shownCustomers, cafeterias: shownCafs } = filterBoard(customers, cafs, filter);
  const current = cards.find(c => c.key === filter)!;
  return <div className="space-y-5">
    <section aria-label="Filtrar la red" className="nb-cards">
      {cards.map(c => <button key={c.key} type="button" className="nb-card" data-key={c.key} aria-pressed={filter === c.key} onClick={() => setFilter(filter === c.key && c.key !== "all" ? "all" : c.key)}>
        <span className="nb-card-label">{c.label}</span><span className="nb-card-value num-display">{c.value}</span><span className="nb-card-sub">{c.sub}</span>
      </button>)}
    </section>
    <p className="nb-status" aria-live="polite">{filter === "all" ? "Mostrando toda la red." : <>Filtrando: <b>{current.label}</b> · {shownCafs.length} {shownCafs.length === 1 ? "cafetería" : "cafeterías"}, {shownCustomers.length} {shownCustomers.length === 1 ? "cliente" : "clientes"}. <button type="button" className="nb-clear" onClick={() => setFilter("all")}>Ver todo</button></>}
      {" "}<Link className="nb-report" href={reportsHref}>Abrir en Reportes</Link></p>

    {cafeterias && <section aria-labelledby="nb-cafs" className="net-panel">
      <h2 id="nb-cafs" className="net-h2">Cafeterías en operación</h2>
      {shownCafs.length === 0 ? <p className="text-sm text-slate-600">Ninguna cafetería en este filtro.</p>
        : <div className="nb-scroll"><table className="nb-table">
          <thead><tr><th scope="col">Cafetería</th><th scope="col">Cajas con personal</th><th scope="col">Productos</th><th scope="col">Estudiantes · colegio</th><th scope="col">Puede vender</th></tr></thead>
          <tbody>{shownCafs.map(c => <tr key={c.id}>
            <th scope="row"><Link href={c.href} className="font-bold text-[var(--primary)] hover:underline">{c.name}</Link><span className="block text-xs font-normal text-slate-500">{c.customer} · {c.place}</span></th>
            <td><span className="rs-pill" data-tone={tone(c.cajasOk)}>{c.cajas}</span></td>
            <td><span className="rs-pill" data-tone={tone(c.products > 0)}>{c.products}</span></td>
            <td><span className="rs-pill" data-tone={tone(c.studentsOk, true)}>{c.students}</span></td>
            <td>{c.sellable ? "Sí" : "No"}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>}

    <section aria-labelledby="net-customers" className="net-panel">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="net-customers" className="net-h2">Clientes</h2><Link className="net-action" href="/platform/clientes">Buscar y filtrar</Link></div>
      {shownCustomers.length === 0 ? <p className="text-sm text-slate-600">Ningún cliente en este filtro.</p>
        : <ul className="net-rows">{shownCustomers.map(c => <li key={c.id}>
          <div className="min-w-0 flex-1"><Link className="font-bold break-words text-[var(--primary)] hover:underline" href={c.href}>{c.name}</Link>
            <span className="block text-xs text-slate-500">Código interno {c.code}</span></div>
          <div className="net-row-meta"><span className="net-pill" data-launch={c.launch}>{c.launchLabel}</span><span className="net-meter-text">{c.progress}</span></div>
          {c.next && <p className="net-row-next">{c.next}</p>}
        </li>)}</ul>}
    </section>
  </div>;
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="net-action" onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => setDone(false))}>
    {done ? "Copiado" : label}<span className="sr-only" aria-live="polite">{done ? " · mensaje copiado" : ""}</span></button>;
}

// Inicio's pending work in one line: owner chips with counts; a chip unfolds its items as compact rows.
export type PendingItem = { key: string; customer: string; title: string; detail: string; severity: "attention" | "pending"; href: string; copy?: string };
export type PendingGroup = { owner: "PIKAS" | "cafetería" | "colegio"; label: string; items: PendingItem[] };
export function PendingStrip({ groups, reportsHref }: { groups: PendingGroup[]; reportsHref: string | null }) {
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const [open, setOpen] = useState<PendingGroup["owner"] | null>(null);
  const chip: Record<PendingGroup["owner"], string> = { PIKAS: "Tú", "cafetería": "Cafetería", colegio: "Colegio" };
  return <section aria-labelledby="net-attention" className="ps" data-calm={total === 0 || undefined}>
    <div className="ps-bar">
      <h2 id="net-attention" className="ps-title">{total ? `Requiere atención · ${total}` : "Todo en orden"}</h2>
      {total === 0 ? <span className="ps-calm"><span aria-hidden>✓</span> Ningún cliente activo tiene pasos de puesta en marcha pendientes.</span>
        : groups.map(g => <button key={g.owner} type="button" className="ps-chip" data-owner={g.owner} aria-expanded={open === g.owner} aria-controls={`ps-${g.owner}`} disabled={!g.items.length}
          onClick={() => setOpen(open === g.owner ? null : g.owner)}><span>{chip[g.owner]}</span><b>{g.items.length}</b><span aria-hidden className="ps-caret">▾</span></button>)}
      {reportsHref && <Link className="ps-report" href={reportsHref}>Ver en Reportes</Link>}
    </div>
    {groups.map(g => <div key={g.owner} id={`ps-${g.owner}`} hidden={open !== g.owner} className="ps-panel" data-owner={g.owner}>
      <p className="rs-owner">{g.label}</p>
      <ul className="ps-list">{g.items.map(i => <li key={i.key} data-severity={i.severity}>
        <span className="ps-text"><b>{i.customer}</b> · <span className="ps-what">{i.severity === "attention" ? "Requiere atención" : "Pendiente"} · {i.title}</span><span className="ps-detail">{i.detail}</span></span>
        <span className="ps-actions">{i.copy && <CopyButton text={i.copy} label="Copiar recordatorio" />}<Link className="net-action" href={i.href}>Abrir<span className="sr-only"> {i.customer}</span></Link></span>
      </li>)}</ul>
    </div>)}
  </section>;
}
