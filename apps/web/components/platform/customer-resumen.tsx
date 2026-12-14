import Link from "next/link";
import { LaunchPill, StepMeter } from "./cockpit";
import { EmptyState, ErrorState } from "../state-panels";
import { studentServiceCopy, type StudentServiceStatus } from "../../lib/cafeteria/student-service";
import { launchStatus, readinessSteps, type CustomerReadiness, type Step } from "../../lib/platform/readiness";
import { structureSummary, workspaceHref } from "../../lib/platform/workspace";
import { cafeteriaHref } from "./customer-operations";
import type { CustomerOverview } from "../../lib/platform/customer-contracts";
import type { SupportCafeteriaRead } from "../../lib/platform/customer-operations";

// Resumen: one screen that answers "what's missing, who does it, and where do I click". Three parts:
//  1. Qué falta — every open item, grouped by who completes it (PIKAS, the cafetería, the colegio),
//     each with the one link that fixes or explains it. Nothing pending → a calm "todo listo".
//  2. De un vistazo — the customer's numbers as tiles; each tile opens where that number lives.
//  3. Por cafetería — each cafetería's own Cajas / Personal / Productos / Estudiantes, each clickable.
// The launch checklist stays below for the full history; every step row links to its place.
// Student service stays School-owned: Platform sees aggregate status only and never offers School actions.

export type CafeteriaCounts = { registers: number; staffedRegisters: number; staff: number; pendingInvites: number; products: number };
export type CafeteriaService = { id: string; name: string; location: string; school: string; status: StudentServiceStatus | null; read: "ready" | "unavailable"; counts?: CafeteriaCounts | null };

// Per-cafetería counts from the support read (counts only; no student or staff identities leave here).
export function cafeteriaCounts(d: SupportCafeteriaRead): CafeteriaCounts {
  const activeStaff = new Set(d.staff.filter(s => s.status === "active").map(s => s.id));
  const activeRegisters = d.registers.filter(r => r.status === "active");
  const staffed = new Set(d.assignments.filter(a => a.status === "active" && activeStaff.has(a.membership_id)).map(a => a.register_id));
  return { registers: activeRegisters.length, staffedRegisters: activeRegisters.filter(r => staffed.has(r.id)).length, staff: activeStaff.size,
    pendingInvites: d.invitations.filter(i => i.status === "pending").length, products: d.products.filter(p => p.active && p.available).length };
}

type Owner = "PIKAS" | "cafeteria" | "colegio";
type Todo = { key: string; owner: Owner; title: string; detail: string; href: string | null; cta: string | null; tone: "attention" | "pending" | "info" };
const ownerLabel: Record<Owner, string> = { PIKAS: "Lo haces tú (PIKAS)", cafeteria: "Lo hace la cafetería", colegio: "Lo hace el colegio" };
const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

function todos(accountId: string, steps: Step[] | null, services: CafeteriaService[] | null, canManage: boolean): Todo[] {
  const list: Todo[] = [];
  const perCafeteria = !!services?.some(s => s.counts);
  for (const s of steps ?? []) {
    if (s.state === "complete") continue;
    // With per-cafetería counts, cajas and productos are listed per cafetería below (more precise).
    if (perCafeteria && (s.key === "cajas" || s.key === "productos")) continue;
    if (s.key === "venta") continue; // shown as the closing note, not a to-do
    list.push({ key: s.key, owner: s.owner === "PIKAS" ? "PIKAS" : s.owner === "colegio" ? "colegio" : "cafeteria", title: s.label, detail: s.detail, href: s.action?.href ?? null, cta: s.action?.label ?? null, tone: s.state === "attention" ? "attention" : "pending" });
  }
  for (const c of services ?? []) {
    const k = c.counts, help = canManage ? " Puedes ayudar desde Operación." : "";
    if (k) {
      if (k.registers === 0) list.push({ key: `${c.id}-cajas`, owner: "cafeteria", title: `${c.name}: sin caja`, detail: `Crea al menos una caja para vender.${help}`, href: cafeteriaHref(accountId, c.id, "cajas"), cta: "Ir a Cajas", tone: "pending" });
      else if (k.staffedRegisters === 0) list.push({ key: `${c.id}-asignar`, owner: "cafeteria", title: `${c.name}: caja sin personal`, detail: `${plural(k.registers, "caja activa", "cajas activas")}, pero nadie asignado para vender.${help}`, href: cafeteriaHref(accountId, c.id, "cajas"), cta: "Asignar personal", tone: "pending" });
      if (k.products === 0) list.push({ key: `${c.id}-productos`, owner: "cafeteria", title: `${c.name}: sin productos`, detail: `Agrega productos disponibles para la venta.${help}`, href: cafeteriaHref(accountId, c.id, "productos"), cta: "Ir a Productos", tone: "pending" });
    }
    if (c.status && c.status.state !== "ready") {
      const copy = studentServiceCopy(c.status, c.school, c.name);
      list.push({ key: `${c.id}-estudiantes`, owner: "colegio", title: `${c.name}: estudiantes`, detail: `${copy.detail} Pide al administrador del colegio que lo haga desde su panel.`, href: cafeteriaHref(accountId, c.id), cta: "Ver estado", tone: c.status.state === "sharing_revoked" ? "attention" : "pending" });
    }
  }
  const rank: Record<Owner, number> = { PIKAS: 0, cafeteria: 1, colegio: 2 };
  return list.sort((a, b) => rank[a.owner] - rank[b.owner] || (a.tone === b.tone ? 0 : a.tone === "attention" ? -1 : 1));
}

export function SetupMap({ customer, launch, readinessFailed, services, canManage = false }: { customer: CustomerOverview; launch: CustomerReadiness | null; readinessFailed: boolean; services: CafeteriaService[] | null; canManage?: boolean }) {
  const id = customer.account.id;
  const counts = { school_count: customer.schools.length, location_count: customer.schools.reduce((n, s) => n + s.locations.length, 0), cafeteria_count: customer.schools.reduce((n, s) => n + s.locations.reduce((m, l) => m + l.cafeterias.length, 0), 0) };
  const steps = launch ? readinessSteps(launch) : null, status = launch ? launchStatus(launch, steps!) : null;
  const items = customer.account.status === "active" ? todos(id, steps, services, canManage) : [];
  const owners = (["PIKAS", "cafeteria", "colegio"] as Owner[]).filter(o => items.some(i => i.owner === o));
  const sold = !!launch?.sales.first_at, known = !!launch || !!services?.length, inactive = customer.account.status !== "active";
  return <div className="space-y-5">
    {(known || inactive) && <section aria-labelledby="resumen-todo" className="rs-todo card p-5" data-empty={items.length === 0 || undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64"><h2 id="resumen-todo" className="text-lg font-bold">{inactive ? "Puesta en marcha en pausa" : items.length ? "Qué falta para que opere" : sold ? "Operando" : "Todo listo para vender"}</h2>
          <p className="mt-1 text-sm text-slate-600">{customer.account.status !== "active"
            ? <>La puesta en marcha queda en pausa. El cliente no está activo; su estado se administra en <Link className="font-bold underline" href={workspaceHref(id, "estado")}>Estado</Link>.</>
            : items.length ? `${plural(items.length, "pendiente", "pendientes")}, ordenados por quién lo completa. Toca cualquiera para ir directo.`
            : sold ? "La puesta en marcha está completa y ya hubo ventas reales." : "Nada pendiente. La puesta en marcha se completa sola con la primera venta real en el POS."}</p></div>
        {status && customer.account.status === "active" && <div className="flex flex-wrap items-center gap-2"><LaunchPill status={status} lifecycle={customer.account.status} />{steps && <StepMeter steps={steps} />}</div>}
      </div>
      {owners.map(o => <div key={o} className="rs-group" data-owner={o}>
        <p className="rs-owner">{ownerLabel[o]}{o === "cafeteria" && canManage ? <span className="rs-owner-note"> · puedes ayudar desde Operación</span> : o === "colegio" ? <span className="rs-owner-note"> · PIKAS solo ve el estado</span> : null}</p>
        <ul className="rs-items">{items.filter(i => i.owner === o).map(i => <li key={i.key} data-tone={i.tone}>
          {i.href ? <Link className="rs-item" href={i.href}><span className="rs-item-text"><span className="rs-item-title">{i.title}</span><span className="rs-item-detail">{i.detail}</span></span><span className="rs-item-cta">{i.cta}<span aria-hidden> →</span></span></Link>
            : <div className="rs-item"><span className="rs-item-text"><span className="rs-item-title">{i.title}</span><span className="rs-item-detail">{i.detail}</span></span></div>}
        </li>)}</ul>
      </div>)}
      {items.length > 0 && launch && !sold && <p className="mt-3 text-xs text-slate-500">Después: la primera venta real en el POS completa la puesta en marcha sola.</p>}
    </section>}

    <section aria-labelledby="resumen-glance" className="card p-5">
      <h2 id="resumen-glance" className="text-lg font-bold">De un vistazo</h2>
      <p className="mt-1 text-sm text-slate-600">{structureSummary(counts)}</p>
      <ul className="rs-tiles">
        <Tile href={workspaceHref(id, "estructura")} value={counts.cafeteria_count} label={counts.cafeteria_count === 1 ? "Cafetería" : "Cafeterías"} sub={`${plural(counts.location_count, "sede", "sedes")} · ${plural(counts.school_count, "colegio", "colegios")}`} />
        <Tile href={workspaceHref(id, undefined, "administrador-inicial")} value={customer.administrators.length} label={customer.administrators.length === 1 ? "Administrador" : "Administradores"} sub="con acceso al cliente" warn={customer.administrators.length === 0} />
        {launch && <Tile href={workspaceHref(id, undefined, "customer-access")} value={launch.staff.active_pos} label="Personal de caja" sub={launch.staff.pending_invitations ? plural(launch.staff.pending_invitations, "invitación pendiente", "invitaciones pendientes") : "con acceso al POS"} warn={launch.staff.active_pos === 0} />}
        {launch && <Tile href={services?.length === 1 ? cafeteriaHref(id, services[0].id, "cajas") : "#por-cafeteria"} value={launch.registers.staffed} label={launch.registers.staffed === 1 ? "Caja lista" : "Cajas listas"} sub={`de ${plural(launch.registers.active, "caja activa", "cajas activas")}`} warn={launch.registers.staffed === 0} />}
        {launch && <Tile href={services?.length === 1 ? cafeteriaHref(id, services[0].id, "productos") : "#por-cafeteria"} value={launch.products.available} label="Productos" sub="disponibles para vender" warn={launch.products.available === 0} />}
        {services && services.some(s => s.status) && <Tile href="#por-cafeteria" value={services.reduce((n, s) => n + (s.status?.enabled_students ?? 0), 0)} label="Estudiantes" sub="habilitados en el POS" warn={services.some(s => s.status && s.status.state !== "ready")} />}
      </ul>
    </section>

    {services && <CafeteriaBreakdown accountId={id} services={services} />}

    {launch ? <LaunchSteps steps={steps!} done={status === "operating" && steps!.every(s => s.state === "complete")} firstSale={launch.sales.first_at} />
      : readinessFailed ? <ErrorState title="No pudimos cargar la puesta en marcha de este cliente." description="Actualiza la página para intentarlo de nuevo. El resto del cliente se muestra con normalidad." /> : null}
  </div>;
}

function Tile({ href, value, label, sub, warn }: { href: string; value: number; label: string; sub: string; warn?: boolean }) {
  return <li><Link className="rs-tile" href={href} data-warn={warn || undefined}><span className="rs-tile-value">{value}</span><span className="rs-tile-label">{label}</span><span className="rs-tile-sub">{sub}</span></Link></li>;
}

// Each cafetería on its own row with four clickable facts. Student facts are School-owned (status only).
export function CafeteriaBreakdown({ accountId, services }: { accountId: string; services: CafeteriaService[] }) {
  return <section id="por-cafeteria" aria-labelledby="caf-title" className="card scroll-mt-24 space-y-3 p-5">
    <div id="servicio-estudiantes" className="scroll-mt-24"><h2 id="caf-title" className="text-lg font-bold">Por cafetería</h2>
      <p className="text-sm text-slate-600">Toca cualquier dato para abrir esa parte de la cafetería.</p></div>
    {services.length === 0 ? <EmptyState title="Este cliente aún no tiene cafeterías activas." description="Cada cafetería aparece aquí cuando la estructura tenga una cafetería activa." />
      : <ul className="rs-cafs" aria-label="Estado por cafetería">{services.map(s => {
        const copy = s.status ? studentServiceCopy(s.status, s.school, s.name) : null, k = s.counts;
        return <li key={s.id} className="rs-caf">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-bold">{s.name} <span className="font-normal text-slate-600">· {s.location}</span></p>
            <Link className="net-action" href={cafeteriaHref(accountId, s.id)}>Ver operación<span className="sr-only"> de {s.name}</span></Link></div>
          <ul className="rs-facts">
            {k && <Fact href={cafeteriaHref(accountId, s.id, "cajas")} ok={k.staffedRegisters > 0} label="Cajas" value={k.registers === 0 ? "Ninguna" : `${k.staffedRegisters} de ${k.registers} con personal`} />}
            {k && <Fact href={cafeteriaHref(accountId, s.id, "personal")} ok={k.staff > 0} label="Personal" value={k.staff === 0 ? (k.pendingInvites ? plural(k.pendingInvites, "invitación pendiente", "invitaciones pendientes") : "Nadie") : `${plural(k.staff, "persona", "personas")}${k.pendingInvites ? ` · ${k.pendingInvites} pend.` : ""}`} />}
            {k && <Fact href={cafeteriaHref(accountId, s.id, "productos")} ok={k.products > 0} label="Productos" value={k.products === 0 ? "Ninguno disponible" : `${k.products} disponibles`} />}
            <Fact href={cafeteriaHref(accountId, s.id)} ok={copy ? copy.tone === "ready" : null} label="Estudiantes · colegio" value={copy ? copy.label : s.read === "unavailable" ? "No pudimos consultar" : "Sin estado informado"} />
          </ul>
          {copy && copy.tone !== "ready" && <p className="text-sm text-slate-700">{copy.detail}</p>}
          {!copy && <p className="text-sm text-slate-700">{s.read === "unavailable" ? "No pudimos consultar el estado de esta cafetería ahora." : "Esta cafetería todavía no informa el estado del servicio a estudiantes."}</p>}
        </li>; })}</ul>}
    <p className="text-xs text-slate-500">Los estudiantes los comparte y habilita el colegio. PIKAS no ve la lista de estudiantes ni puede habilitarlos.</p>
  </section>;
}

function Fact({ href, ok, label, value }: { href: string; ok: boolean | null; label: string; value: string }) {
  return <li><Link className="rs-fact" href={href} data-ok={ok === null ? undefined : String(ok)}><span className="rs-fact-label">{label}</span><span className="rs-fact-value">{value}</span></Link></li>;
}

// The full launch checklist: open steps first-class; completed steps collapse once anything is pending.
function LaunchSteps({ steps, done, firstSale }: { steps: Step[]; done: boolean; firstSale: string | null }) {
  const row = (s: Step, i: number) => <li key={s.key} data-state={s.state}>
    <span className="net-step-mark" aria-hidden>{s.state === "complete" ? "✓" : s.state === "attention" ? "!" : i + 1}</span>
    <div className="min-w-0 flex-1"><p className="font-bold">{s.label} <span className="net-step-state">{s.state === "complete" ? "Completo" : s.state === "attention" ? "Requiere atención" : "Pendiente"}</span></p><p className="text-sm text-slate-700">{s.detail}</p></div>
    {s.action && <Link className="net-action" href={s.action.href}>{s.state === "complete" ? "Ver" : s.action.label}<span className="sr-only"> · {s.label}</span></Link>}
  </li>;
  const complete = steps.filter(s => s.state === "complete").length;
  return <section id="puesta-en-marcha" aria-labelledby="launch-title" className="card scroll-mt-24 p-5">
    <h2 id="launch-title" className="text-lg font-bold">Puesta en marcha · {complete} de {steps.length} pasos</h2>
    <p className="text-sm text-slate-600">{done && firstSale ? "Completa: ya hubo ventas reales." : "Los 7 pasos de PIKAS para dejar el cliente operando."}</p>
    <details className="mt-2" open={!done && complete < 3}>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">Ver todos los pasos</summary>
      <ol className="net-steps">{steps.map(row)}</ol>
    </details>
  </section>;
}
