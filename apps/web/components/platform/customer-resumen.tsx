import Link from "next/link";
import { EmptyState, ErrorState } from "../state-panels";
import { studentServiceCopy, type StudentServiceStatus } from "../../lib/cafeteria/student-service";
import { launchStatus, readinessSteps, shortDate, type CustomerReadiness, type Step } from "../../lib/platform/readiness";
import { structureSummary, workspaceHref } from "../../lib/platform/workspace";
import { cafeteriaHref } from "./customer-operations";
import type { CustomerOverview } from "../../lib/platform/customer-contracts";
import type { SupportCafeteriaRead } from "../../lib/platform/customer-operations";
import { PanelTrigger, ResumenPanels, type Panel, type PanelKey, type PanelRow } from "./resumen-panels";

// Resumen: one screen that answers "what's missing, who does it, and where do I click". Three parts:
//  1. Qué falta — every open item, grouped by who completes it (PIKAS, the cafetería, the colegio),
//     each with the one link that fixes or explains it. Nothing pending → a calm "todo listo".
//  2. De un vistazo — the customer's numbers as tiles; each tile opens where that number lives.
//  3. Por cafetería — each cafetería's own Cajas / Personal / Productos / Estudiantes, each clickable.
// The launch checklist stays below for the full history; every step row links to its place.
// Student service stays School-owned: Platform sees aggregate status only and never offers School actions.

export type CafeteriaCounts = { registers: number; staffedRegisters: number; staff: number; pendingInvites: number; products: number };
// What the drill-down panels list per cafetería: cajas with who staffs them, POS staff with their cajas.
export type CafeteriaDetail = { registers: { id: string; name: string; staff: string[] }[]; staff: { id: string; name: string; role: string; registers: string[] }[]; categories: number };
export type CafeteriaService = { id: string; name: string; location: string; school: string; status: StudentServiceStatus | null; read: "ready" | "unavailable"; counts?: CafeteriaCounts | null; detail?: CafeteriaDetail | null };

export function cafeteriaDetail(d: SupportCafeteriaRead): CafeteriaDetail {
  const staff = d.staff.filter(s => s.status === "active"), registers = d.registers.filter(r => r.status === "active");
  const live = d.assignments.filter(a => a.status === "active");
  const name = new Map(staff.map(s => [s.id, s.name] as const)), reg = new Map(registers.map(r => [r.id, r.name] as const));
  return { categories: d.categories.filter(c => c.status === "active").length,
    registers: registers.map(r => ({ id: r.id, name: r.name, staff: live.filter(a => a.register_id === r.id && name.has(a.membership_id)).map(a => name.get(a.membership_id)!) })),
    staff: staff.map(s => ({ id: s.id, name: s.name, role: s.role === "pos_supervisor" ? "Supervisor" : "Caja", registers: live.filter(a => a.membership_id === s.id && reg.has(a.register_id)).map(a => reg.get(a.register_id)!) })) };
}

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
    if (s.key === "estudiantes" && services?.some(c => c.status)) continue; // listed per cafetería below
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


const stepPanel: Record<string, PanelKey> = { perfil: "cafeterias", estructura: "cafeterias", administrador: "admin", personal: "personal", cajas: "cajas", productos: "productos", estudiantes: "estudiantes", venta: "venta" };

export function buildPanels(customer: CustomerOverview, launch: CustomerReadiness | null, services: CafeteriaService[] | null): Partial<Record<PanelKey, Panel>> {
  const id = customer.account.id, out: Partial<Record<PanelKey, Panel>> = {};
  const cafs = services ?? [], withDetail = cafs.filter(c => c.counts && c.detail);
  const sellable = (c: CafeteriaService) => !!c.counts && c.counts.staffedRegisters > 0 && c.counts.products > 0;
  out.admin = { kicker: "Administradores", title: plural(customer.administrators.length, "administrador con acceso", "administradores con acceso"),
    source: "Personas con rol de administrador de la cuenta o del colegio, con acceso activo a PIKAS.",
    rows: customer.administrators.map((a, i) => ({ key: `a${i}`, name: a.display_name, meta: "Administrador del cliente", status: a.status === "active" && a.person_status === "active" ? "Activo" : "Inactivo", tone: a.status === "active" ? "ok" : "muted" })),
    empty: "Todavía no hay un administrador con acceso.", actions: [{ label: "Abrir Personas y accesos", href: workspaceHref(id, undefined, "administrador-inicial") }] };
  if (!cafs.length) return out;
  out.cafeterias = { kicker: "Cafeterías", title: plural(cafs.length, "cafetería en operación", "cafeterías en operación"), source: "Cafetería activa, en una sede activa de un colegio activo.",
    rows: cafs.map(c => ({ key: c.id, name: c.name, meta: `Sede ${c.location}`, status: !c.counts ? "Sin datos" : sellable(c) ? "Puede vender" : "Incompleta", tone: !c.counts ? "muted" : sellable(c) ? "ok" : "warn", href: cafeteriaHref(id, c.id) })),
    actions: [{ label: "Abrir Estructura", href: workspaceHref(id, "estructura") }] };
  if (withDetail.length) {
    const staffRows: PanelRow[] = withDetail.flatMap(c => [...c.detail!.staff.map(s => ({ key: `${c.id}-${s.id}`, name: s.name, meta: `${c.name} · ${s.role}${s.registers.length ? ` · ${s.registers.join(", ")}` : ""}`, status: s.registers.length ? "Asignada" : "Sin caja", tone: (s.registers.length ? "ok" : "warn") as PanelRow["tone"], href: cafeteriaHref(id, c.id, "personal") })),
      ...(c.counts!.pendingInvites ? [{ key: `${c.id}-inv`, name: plural(c.counts!.pendingInvites, "invitación pendiente", "invitaciones pendientes"), meta: c.name, status: "Esperando", tone: "warn" as const, href: workspaceHref(id, undefined, "customer-access") }] : []),
      ...(c.detail!.staff.length === 0 && !c.counts!.pendingInvites ? [{ key: `${c.id}-none`, name: c.name, meta: "Nadie con acceso al POS", status: "Falta", tone: "warn" as const, href: cafeteriaHref(id, c.id, "personal") }] : [])]);
    out.personal = { kicker: "Personal de caja", title: plural(withDetail.reduce((n, c) => n + c.counts!.staff, 0), "persona con acceso al POS", "personas con acceso al POS"),
      source: "Personas con rol de caja o supervisor activo en cada cafetería. «Asignada» = tiene al menos una caja para vender.", rows: staffRows,
      actions: [{ label: "Agregar personal POS", href: workspaceHref(id, undefined, "customer-access") }] };
    const firstNoCaja = withDetail.find(c => c.counts!.staffedRegisters === 0);
    out.cajas = { kicker: "Cajas", title: `${withDetail.reduce((n, c) => n + c.counts!.staffedRegisters, 0)} de ${plural(withDetail.reduce((n, c) => n + c.counts!.registers, 0), "caja activa lista", "cajas activas listas")}`,
      source: "Cajas activas por cafetería. «Lista» = tiene al menos una persona de caja asignada.",
      rows: withDetail.flatMap(c => c.detail!.registers.length ? c.detail!.registers.map(r => ({ key: r.id, name: r.name, meta: `${c.name} · ${r.staff.length ? r.staff.join(", ") : "nadie asignado"}`, status: r.staff.length ? "Lista" : "Sin personal", tone: (r.staff.length ? "ok" : "warn") as PanelRow["tone"], href: cafeteriaHref(id, c.id, "cajas") }))
        : [{ key: `${c.id}-none`, name: c.name, meta: "No tiene cajas", status: "Crear caja", tone: "warn" as const, href: cafeteriaHref(id, c.id, "cajas") }]),
      actions: [firstNoCaja ? { label: `Ir a Cajas de ${firstNoCaja.name}`, href: cafeteriaHref(id, firstNoCaja.id, "cajas") } : { label: "Abrir Cajas", href: cafeteriaHref(id, withDetail[0].id, "cajas") }] };
    const firstNoProd = withDetail.find(c => c.counts!.products === 0);
    out.productos = { kicker: "Productos", title: plural(withDetail.reduce((n, c) => n + c.counts!.products, 0), "producto disponible", "productos disponibles"),
      source: "Productos activos y disponibles para vender, contados por cafetería.",
      rows: withDetail.map(c => ({ key: c.id, name: c.name, meta: c.counts!.products ? `${plural(c.counts!.products, "producto", "productos")} · ${plural(c.detail!.categories, "categoría", "categorías")}` : "Ningún producto disponible", status: c.counts!.products ? "Listo" : "Falta", tone: c.counts!.products ? "ok" : "warn", href: cafeteriaHref(id, c.id, "productos") })),
      actions: [firstNoProd ? { label: `Agregar productos en ${firstNoProd.name}`, href: cafeteriaHref(id, firstNoProd.id, "productos") } : { label: "Abrir Productos", href: cafeteriaHref(id, withDetail[0].id, "productos") }] };
  }
  const pendingSchool = cafs.filter(c => c.status && c.status.state !== "ready");
  out.estudiantes = { kicker: "Estudiantes · lo hace el colegio", title: plural(cafs.reduce((n, c) => n + (c.status?.enabled_students ?? 0), 0), "estudiante habilitado", "estudiantes habilitados"),
    source: "Lo informa el colegio: compartir la cafetería con «Identificación básica» y habilitar estudiantes. PIKAS solo ve el conteo, nunca la lista.",
    rows: cafs.map(c => { const copy = c.status ? studentServiceCopy(c.status, c.school, c.name) : null;
      return { key: c.id, name: c.name, meta: copy ? copy.detail : "Sin estado informado.", status: copy ? copy.label : "—", tone: !copy ? "muted" : copy.tone === "ready" ? "ok" : "school", href: cafeteriaHref(id, c.id) }; }),
    actions: pendingSchool.length ? [{ label: "Copiar mensaje para el colegio", copy: `Hola. Para que el POS de PIKAS encuentre a los estudiantes en ${pendingSchool.map(c => c.name).join(" y ")}, el colegio debe compartir la cafetería con «Identificación básica» y habilitar a los estudiantes desde su panel de PIKAS (Cafeterías). ¡Gracias!` }] : [] };
  out.venta = { kicker: "Primera venta", title: launch?.sales.first_at ? `Primera venta el ${shortDate(launch.sales.first_at)}` : "Todavía sin ventas",
    source: "Se marca sola con la primera venta real confirmada en un POS de este cliente. Una cafetería puede vender si tiene una caja con personal y productos disponibles.",
    rows: cafs.map(c => ({ key: c.id, name: c.name, meta: !c.counts ? "Sin datos de la cafetería" : sellable(c) ? (c.status?.state === "ready" ? "Puede vender y encontrar estudiantes" : "Puede vender; el POS aún no encuentra estudiantes") : "Le falta caja con personal o productos", status: !c.counts ? "—" : sellable(c) ? "Puede vender" : "Bloqueada", tone: !c.counts ? "muted" : sellable(c) ? "ok" : "warn", href: cafeteriaHref(id, c.id, "transacciones") })),
    actions: [] };
  return out;
}

export function SetupMap({ customer, launch, readinessFailed, services, canManage = false }: { customer: CustomerOverview; launch: CustomerReadiness | null; readinessFailed: boolean; services: CafeteriaService[] | null; canManage?: boolean }) {
  const id = customer.account.id;
  const counts = { school_count: customer.schools.length, location_count: customer.schools.reduce((n, s) => n + s.locations.length, 0), cafeteria_count: customer.schools.reduce((n, s) => n + s.locations.reduce((m, l) => m + l.cafeterias.length, 0), 0) };
  const steps = launch ? readinessSteps(launch) : null, status = launch ? launchStatus(launch, steps!) : null;
  const items = customer.account.status === "active" ? todos(id, steps, services, canManage) : [];
  const owners = (["PIKAS", "cafeteria", "colegio"] as Owner[]).filter(o => items.some(i => i.owner === o));
  const sold = !!launch?.sales.first_at, known = !!launch || !!services?.length, inactive = customer.account.status !== "active";
  const panels = buildPanels(customer, launch, services);
  const staffed = launch?.registers.staffed ?? 0, students = services?.reduce((n, s) => n + (s.status?.enabled_students ?? 0), 0) ?? 0;
  return <ResumenPanels panels={panels}><div className="space-y-5">
    {launch && <LaunchTrack steps={steps!} done={status === "operating" && steps!.every(s => s.state === "complete")} firstSale={launch.sales.first_at} />}
    {!launch && readinessFailed && <ErrorState title="No pudimos cargar la puesta en marcha de este cliente." description="Actualiza la página para intentarlo de nuevo. El resto del cliente se muestra con normalidad." />}

    <div className="rs-split">
    {(known || inactive) && <section aria-labelledby="resumen-todo" className="rs-todo card p-5" data-empty={items.length === 0 || undefined}>
      <h2 id="resumen-todo" className="text-lg font-bold">{inactive ? "Puesta en marcha en pausa" : items.length ? `Qué falta para que opere · ${items.length}` : sold ? "Operando" : "Todo listo para vender"}</h2>
      <p className="mt-1 text-sm text-slate-600">{inactive
        ? <>La puesta en marcha queda en pausa. El cliente no está activo; su estado se administra en <Link className="font-bold underline" href={workspaceHref(id, "estado")}>Estado</Link>.</>
        : items.length ? "Ordenado por quién lo completa. Toca cualquiera para ir directo."
        : sold ? "La puesta en marcha está completa y ya hubo ventas reales." : "Nada pendiente. La puesta en marcha se completa sola con la primera venta real en el POS."}</p>
      {owners.map(o => <div key={o} className="rs-group" data-owner={o}>
        <p className="rs-owner">{ownerLabel[o]}{o === "cafeteria" && canManage ? <span className="rs-owner-note"> · puedes ayudar desde Operación</span> : o === "colegio" ? <span className="rs-owner-note"> · PIKAS solo ve el estado</span> : null}</p>
        <ul className="rs-items">{items.filter(i => i.owner === o).map(i => <li key={i.key} data-tone={i.tone}>
          {i.href ? <Link className="rs-item" href={i.href}><span className="rs-item-text"><span className="rs-item-title">{i.title}</span><span className="rs-item-detail">{i.detail}</span></span><span className="rs-item-cta">{i.cta}<span aria-hidden> →</span></span></Link>
            : <div className="rs-item"><span className="rs-item-text"><span className="rs-item-title">{i.title}</span><span className="rs-item-detail">{i.detail}</span></span></div>}
        </li>)}</ul>
      </div>)}
    </section>}

    <section aria-labelledby="resumen-glance" className="card p-5">
      <h2 id="resumen-glance" className="text-lg font-bold">De un vistazo</h2>
      <p className="mt-1 text-sm text-slate-600">{structureSummary(counts)} · toca un número para ver de dónde sale.</p>
      <ul className="rs-tiles">
        <Tile panel="cafeterias" href={workspaceHref(id, "estructura")} value={counts.cafeteria_count} label={counts.cafeteria_count === 1 ? "Cafetería" : "Cafeterías"} sub={plural(counts.location_count, "sede", "sedes")} />
        <Tile panel="admin" href={workspaceHref(id, undefined, "administrador-inicial")} value={customer.administrators.length} label={customer.administrators.length === 1 ? "Administrador" : "Administradores"} sub="con acceso" warn={customer.administrators.length === 0} />
        {launch && <Tile panel="personal" href={workspaceHref(id, undefined, "customer-access")} value={launch.staff.active_pos} label="Personal de caja" sub={launch.staff.pending_invitations ? plural(launch.staff.pending_invitations, "invitación pendiente", "invitaciones pendientes") : "con acceso al POS"} warn={launch.staff.active_pos === 0} />}
        {launch && <Tile panel="cajas" href="#por-cafeteria" value={`${staffed}/${launch.registers.active}`} label="Cajas listas" sub="con personal" warn={staffed === 0 || services?.some(s => s.counts && s.counts.staffedRegisters === 0)} />}
        {launch && <Tile panel="productos" href="#por-cafeteria" value={launch.products.available} label="Productos" sub="disponibles" warn={launch.products.available === 0 || services?.some(s => s.counts && s.counts.products === 0)} />}
        {services && services.some(s => s.status) && <Tile panel="estudiantes" href="#por-cafeteria" value={students} label="Estudiantes" sub="habilitados" warn={services.some(s => s.status && s.status.state !== "ready")} />}
      </ul>
    </section>
    </div>

    {services && <CafeteriaBreakdown accountId={id} services={services} />}
  </div></ResumenPanels>;
}

function Tile({ panel, href, value, label, sub, warn }: { panel: PanelKey; href: string; value: number | string; label: string; sub: string; warn?: boolean }) {
  return <li><PanelTrigger panel={panel} className="rs-tile" href={href} label={`${label}: ${value}. Ver de dónde sale`} data-warn={warn || undefined}><span className="rs-tile-value">{value}</span><span className="rs-tile-label">{label}</span><span className="rs-tile-sub">{sub}</span></PanelTrigger></li>;
}

// Each cafetería on its own card: a readiness bar and four facts, each opening its panel.
export function CafeteriaBreakdown({ accountId, services }: { accountId: string; services: CafeteriaService[] }) {
  return <section id="por-cafeteria" aria-labelledby="caf-title" className="scroll-mt-24 space-y-3">
    <div id="servicio-estudiantes" className="scroll-mt-24"><h2 id="caf-title" className="text-lg font-bold">Por cafetería</h2></div>
    {services.length === 0 ? <EmptyState title="Este cliente aún no tiene cafeterías activas." description="Cada cafetería aparece aquí cuando la estructura tenga una cafetería activa." />
      : <ul className="rs-cafs" aria-label="Estado por cafetería">{services.map(s => {
        const copy = s.status ? studentServiceCopy(s.status, s.school, s.name) : null, k = s.counts;
        const facts: [PanelKey, string, string, boolean | null, string][] = [
          ...(k ? [["cajas", "Cajas", k.registers === 0 ? "Ninguna" : `${k.staffedRegisters} de ${k.registers} con personal`, k.staffedRegisters > 0, cafeteriaHref(accountId, s.id, "cajas")],
            ["personal", "Personal", k.staff === 0 ? (k.pendingInvites ? plural(k.pendingInvites, "invitación pendiente", "invitaciones pendientes") : "Nadie") : `${plural(k.staff, "persona", "personas")}${k.pendingInvites ? ` · ${k.pendingInvites} pend.` : ""}`, k.staff > 0, cafeteriaHref(accountId, s.id, "personal")],
            ["productos", "Productos", k.products === 0 ? "Ninguno disponible" : `${k.products} disponibles`, k.products > 0, cafeteriaHref(accountId, s.id, "productos")]] as [PanelKey, string, string, boolean, string][] : []),
          ["estudiantes", "Estudiantes · colegio", copy ? copy.label : s.read === "unavailable" ? "No pudimos consultar" : "Sin estado informado", copy ? copy.tone === "ready" : null, cafeteriaHref(accountId, s.id)]];
        const missing = facts.filter(f => f[3] === false).length;
        return <li key={s.id} className="rs-caf card">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><h3 className="text-base font-bold">{s.name}</h3><p className="text-sm text-slate-600">Sede {s.location}</p></div>
            <div className="flex items-center gap-3"><span className="rs-pill" data-tone={missing ? "warn" : "ok"}>{missing ? plural(missing, "cosa pendiente", "cosas pendientes") : "Lista"}</span>
              <Link className="net-action" href={cafeteriaHref(accountId, s.id)}>Abrir<span className="sr-only"> {s.name}</span></Link></div>
          </div>
          <p className="rs-bar" aria-hidden>{facts.map(f => <i key={f[0]} data-ok={f[3] === null ? undefined : f[0] === "estudiantes" && !f[3] ? "school" : String(f[3])} />)}</p>
          <ul className="rs-facts">{facts.map(([panel, label, value, ok, href]) =>
            <li key={panel}><PanelTrigger panel={panel} className="rs-fact" href={href} label={`${s.name} · ${label}: ${value}`} data-ok={ok === null ? undefined : panel === "estudiantes" && !ok ? "school" : String(ok)}><span className="rs-fact-label">{label}</span><span className="rs-fact-value">{value}</span></PanelTrigger></li>)}</ul>
          {copy && copy.tone !== "ready" && <p className="text-sm text-slate-700">{copy.detail}</p>}
          {!copy && <p className="text-sm text-slate-700">{s.read === "unavailable" ? "No pudimos consultar el estado de esta cafetería ahora." : "Esta cafetería todavía no informa el estado del servicio a estudiantes."}</p>}
        </li>; })}</ul>}
    <p className="text-xs text-slate-500">Los estudiantes los comparte y habilita el colegio. PIKAS no ve la lista de estudiantes ni puede habilitarlos.</p>
  </section>;
}

// Puesta en marcha as a track of steps; each step opens the panel behind it.
function LaunchTrack({ steps, done, firstSale }: { steps: Step[]; done: boolean; firstSale: string | null }) {
  const complete = steps.filter(s => s.state === "complete").length;
  return <section id="puesta-en-marcha" aria-labelledby="launch-title" className="card scroll-mt-24 p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="launch-title" className="text-lg font-bold">Puesta en marcha · {complete} de {steps.length}</h2>
      <p className="text-sm text-slate-600">{done && firstSale ? `Completa: primera venta el ${shortDate(firstSale)}.` : "Toca un paso para ver qué hay detrás."}</p>
    </div>
    <ol className="rs-track">{steps.map((s, i) => <li key={s.key} data-state={s.state} data-owner={s.owner === "colegio" ? "colegio" : undefined}>
      <PanelTrigger panel={stepPanel[s.key]} className="rs-step" href={s.action?.href ?? "#puesta-en-marcha"} label={`${s.label}: ${s.state === "complete" ? "completo" : s.state === "attention" ? "requiere atención" : "pendiente"}. ${s.detail}`}>
        <span className="rs-step-mark" aria-hidden>{s.state === "complete" ? "✓" : s.state === "attention" ? "!" : i + 1}</span>
        <span className="rs-step-label">{s.label}</span>
        <span className="rs-step-detail">{s.detail}</span>
      </PanelTrigger>
    </li>)}</ol>
  </section>;
}
