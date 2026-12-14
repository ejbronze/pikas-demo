import { PikasMascot } from "@pikas/ui/mascot";
import Link from "next/link";
import { attentionItems, completeCount, ownerText, customerHref, launchLabel, launchStatus, networkSummary, nextStep, readinessSteps, shortDate,
  type CustomerReadiness, type LaunchStatus, type Readiness, type Step } from "../../lib/platform/readiness";
import { statusLabel } from "../../lib/platform/customer-contracts";
import { CopyButton, NetworkBoard } from "./network-board";

// PIKAS UX 2. Presentation only (Inicio previews the 3 most recent activity events): every state comes from lib/platform/readiness over the
// platform_customer_readiness facts. Status is always written as text, never color alone.
export type ActivityItem = { id: string; label: string; customer: string | null; when: string };
const stateText: Record<Step["state"], string> = { complete: "Completo", pending: "Pendiente", attention: "Requiere atención" };
const mark: Record<Step["state"], string> = { complete: "✓", pending: "", attention: "!" };

export function LaunchPill({ status, lifecycle }: { status: LaunchStatus; lifecycle: string }) {
  return <span className="net-pill" data-launch={status}>{status === "inactive" ? statusLabel[lifecycle] ?? lifecycle : launchLabel[status]}</span>;
}

// Seven segments, one per step, with the count written beside them.
export function StepMeter({ steps }: { steps: Step[] }) {
  return <span className="net-meter"><span className="net-meter-bar" aria-hidden>{steps.map(s => <i key={s.key} data-state={s.state} />)}</span>
    <span className="net-meter-text">{completeCount(steps)} de {steps.length} listos</span></span>;
}

export type RecentCustomer = { account_id: string; name: string; label: string; when: string };
export function PlatformCockpit({ data, activity, recent = null, canAdd, demoHref }: { data: Readiness; activity: ActivityItem[] | null; recent?: RecentCustomer[] | null; canAdd: boolean; demoHref: string | null }) {
  const inactive = networkSummary(data.customers).inactive;
  const rows = data.customers.map(c => { const steps = readinessSteps(c); return { c, steps, status: launchStatus(c, steps) }; })
    .sort((a, b) => order[a.status] - order[b.status] || a.c.name.localeCompare(b.c.name, "es"));
  return <div className="net space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="font-display text-3xl font-black text-[var(--primary)]">Inicio</h1><p className="text-slate-600">Estado de la red PIKAS</p></div>
      <div className="flex flex-wrap gap-2">{canAdd && <Link className="btn" href="/platform/clientes/nuevo">Agregar colegio</Link>}<Link className="btn-secondary" href="/platform/clientes">Ver clientes</Link></div>
    </header>

    {data.customers.length === 0 ? <div className="net-empty"><PikasMascot id="EMP-02" size={120} className="sch-mascot" />
        <div><p className="font-bold">Todavía no hay clientes en la red.</p><p className="text-sm text-slate-600">Cuando agregues el primer colegio, aquí verás su puesta en marcha y lo que necesita.</p></div></div>
      : <PendingByOwner customers={data.customers} />}

    {data.customers.length > 0 && <NetworkBoard reportsHref={reports} customers={rows.map(({ c, steps, status }) => { const next = nextStep(steps); return { id: c.account_id, name: c.name, code: c.code, href: customerHref(c.account_id), launch: status,
      launchLabel: status === "inactive" ? statusLabel[c.status] ?? c.status : launchLabel[status], progress: `${completeCount(steps)} de ${steps.length} listos`,
      next: status === "operating" ? (c.sales.last_at ? `Última venta: ${shortDate(c.sales.last_at)}` : "") : status === "ready" ? "Esperando la primera venta" : status === "inactive" ? "Sin acciones de puesta en marcha" : next ? `Siguiente: ${next.label} · ${ownerText[next.owner]}` : "" }; })}
      cafeterias={data.customers.some(c => c.cafeterias) ? data.customers.filter(c => c.status === "active").flatMap(c => (c.cafeterias ?? []).map(x => ({ id: x.cafeteria_id, name: x.name, place: x.location ?? "", customerId: c.account_id, customer: c.name, href: customerHref(c.account_id, "servicio-estudiantes"),
        cajas: x.registers_active ? `${x.registers_staffed} de ${x.registers_active}` : "Ninguna", cajasOk: x.registers_staffed > 0, products: x.products_available,
        students: x.student_service === "ready" ? `${x.enabled_students} habilitados` : studentShort[x.student_service] ?? "Requiere acción", studentsOk: x.student_service === "ready", sellable: x.registers_staffed > 0 && x.products_available > 0 }))) : null} />}
    {data.customers.length > 0 && <p className="text-sm text-slate-600">Operando: con al menos una venta real. {inactive > 0 ? `${inactive} ${inactive === 1 ? "cliente suspendido o cerrado no se cuenta" : "clientes suspendidos o cerrados no se cuentan"}. ` : ""}Las demostraciones no se cuentan.</p>}
    {data.truncated && <p className="text-sm text-slate-600">Se muestran los primeros 200 clientes. Usa Clientes para buscar el resto.</p>}

    {recent && recent.length > 0 && <section aria-labelledby="net-recent" className="net-panel">
      <h2 id="net-recent" className="net-h2">Clientes con actividad reciente</h2>
      <p className="text-sm text-slate-600">Los últimos clientes sobre los que PIKAS actuó, según el registro de actividad de la plataforma.</p>
      <ul className="net-rows" aria-label="Clientes con actividad reciente">{recent.map(r => <li key={r.account_id}>
        <div className="min-w-0 flex-1"><Link className="font-bold break-words text-[var(--primary)] hover:underline" href={customerHref(r.account_id)}>{r.name}</Link><span className="block text-xs text-slate-500">{r.label} · {r.when}</span></div>
        <Link className="net-action" href={customerHref(r.account_id)}>Abrir<span className="sr-only"> {r.name}</span></Link></li>)}</ul>
    </section>}

    <div className="grid gap-5 lg:grid-cols-12">
      <section aria-labelledby="net-activity" className="net-panel lg:col-span-8"><h2 id="net-activity" className="net-h2">Actividad reciente</h2>
        {activity === null ? <p className="text-sm text-slate-600">Tu acceso no incluye el registro de actividad.</p> : activity.length === 0 ? <p className="text-sm text-slate-600">Todavía no hay actividad registrada.</p>
          : <ul className="net-activity">{activity.slice(0, 3).map(a => <li key={a.id}><span className="min-w-0 break-words">{a.label}{a.customer ? <span className="text-slate-600"> · {a.customer}</span> : null}</span><time className="text-sm text-slate-500">{a.when}</time></li>)}</ul>}
      </section>
      <section aria-labelledby="net-demo" className="net-panel net-demo lg:col-span-4"><h2 id="net-demo" className="net-h2">Demostración</h2>
        {data.sandbox.length === 0 ? <p className="text-sm text-slate-600">No hay entornos de demostración.</p>
          : <><ul className="space-y-1">{data.sandbox.map(s => <li key={s.account_id} className="break-words"><span className="font-semibold">{s.name}</span> <span className="chip bg-amber-100 text-amber-900">Sandbox</span></li>)}</ul>
            <p className="mt-2 text-sm text-slate-600">Separado de los clientes: no se cuenta en la red ni en sus ventas.</p></>}
        {demoHref && <Link className="net-action mt-1" href={demoHref}>Ir a Demo Lab</Link>}
      </section>
    </div>
  </div>;
}
const reports = "/platform/reportes/clientes";
const studentShort: Record<string, string> = { not_shared: "No compartida", sharing_revoked: "Compartición revocada", identification_not_shared: "Sin identificación", no_students: "Sin estudiantes", no_students_enabled: "0 habilitados" };

// What is pending across the network, grouped by who has to act. School-owned student service is per
// cafetería (when the per-cafetería facts are known); each School item carries a ready reminder to copy.
function PendingByOwner({ customers }: { customers: CustomerReadiness[] }) {
  const attention = attentionItems(customers);
  type Item = { key: string; customer: CustomerReadiness; title: string; detail: string; severity: "attention" | "pending"; copy?: string };
  const groups: Record<"PIKAS" | "cafetería" | "colegio", Item[]> = { PIKAS: [], "cafetería": [], colegio: [] };
  for (const c of customers.filter(x => x.status === "active")) {
    for (const s of readinessSteps(c)) {
      if (s.state === "complete" || s.key === "venta" || s.key === "estudiantes") continue;
      groups[s.owner].push({ key: `${c.account_id}-${s.key}`, customer: c, title: s.label, detail: s.detail, severity: s.state === "attention" ? "attention" : "pending" });
    }
    const waiting = (c.cafeterias ?? []).filter(x => x.student_service !== "ready");
    if (waiting.length) groups.colegio.push({ key: `${c.account_id}-est`, customer: c, title: "Estudiantes", severity: "pending",
      detail: `${waiting.map(x => `${x.name}: ${studentShort[x.student_service] ?? "requiere acción"}`).join(" · ")}`,
      copy: `Hola. Para que el POS de PIKAS encuentre a los estudiantes en ${waiting.map(x => x.name).join(" y ")}, el colegio debe compartir la cafetería con «Identificación básica» y habilitar a los estudiantes desde su panel de PIKAS (Cafeterías). ¡Gracias!` });
  }
  const total = groups.PIKAS.length + groups["cafetería"].length + groups.colegio.length;
  const label = { PIKAS: "Lo haces tú (PIKAS)", "cafetería": "Esperando a la cafetería · puedes ayudar", colegio: "Esperando al colegio" } as const;
  return <section aria-labelledby="net-attention" className={total ? "net-attention" : "net-panel"}>
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="net-attention" className="net-h2">{total ? `Requiere atención · ${total}` : "Todo en orden"}</h2>
      {attention.length > 0 && <Link className="net-action" href={`${reports}?attention=1`}>Ver en Reportes</Link>}</div>
    {total === 0 ? <p className="net-calm"><span aria-hidden>✓</span> Ningún cliente activo tiene pasos de puesta en marcha pendientes.</p>
      : (["PIKAS", "cafetería", "colegio"] as const).filter(o => groups[o].length).map(o => <div key={o} className="nb-group" data-owner={o}>
        <p className="rs-owner">{label[o]}</p>
        <ul className="net-list">{groups[o].map(i => <li key={i.key} data-severity={i.severity}>
          <div className="min-w-0 flex-1"><p className="font-bold break-words">{i.customer.name}</p>
            <p className="net-issue-tag">{i.severity === "attention" ? "Requiere atención" : "Pendiente"} · {i.title}</p>
            <p className="net-issue">{i.detail}</p></div>
          <div className="net-item-end">{i.copy && <CopyButton text={i.copy} label="Copiar recordatorio" />}
            <Link className="net-action" href={customerHref(i.customer.account_id, o === "colegio" ? "servicio-estudiantes" : "puesta-en-marcha")}>Abrir<span className="sr-only"> {i.customer.name}</span></Link></div></li>)}</ul>
      </div>)}
  </section>;
}
const order: Record<LaunchStatus, number> = { configuring: 0, ready: 1, operating: 2, inactive: 3 };

// Puesta en marcha on the customer page. Links to the existing controls; never repeats their forms.
export function LaunchChecklist({ customer }: { customer: CustomerReadiness }) {
  const steps = readinessSteps(customer), status = launchStatus(customer, steps), next = nextStep(steps);
  const done = status === "operating" && steps.every(s => s.state === "complete");
  const list = <ol className="net-steps">{steps.map((s, i) => <li key={s.key} data-state={s.state} data-next={next?.key === s.key && status !== "inactive"}>
    <span className="net-step-mark" aria-hidden>{mark[s.state] || i + 1}</span>
    <div className="min-w-0 flex-1"><p className="font-bold">{s.label} <span className="net-step-state">{stateText[s.state]}{s.state !== "complete" ? ` · ${s.owner === "PIKAS" ? "PIKAS" : `requiere acción ${s.owner === "colegio" ? "del colegio" : "de la cafetería"}`}` : ""}</span></p><p className="text-sm text-slate-700">{s.detail}</p></div>
    {s.state !== "complete" && s.action && <Link className="net-action" href={s.action.href}>{s.action.label}<span className="sr-only"> · {s.label}</span></Link>}
  </li>)}</ol>;
  return <section id="puesta-en-marcha" aria-labelledby="launch-title" className={`net-launch scroll-mt-24 ${done ? "net-launch-done" : ""}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h2 id="launch-title" className="font-display text-xl font-black text-[var(--primary)]">Puesta en marcha</h2>
        <p className="text-sm text-slate-600">{done ? `Completa. Primera venta el ${shortDate(customer.sales.first_at!)}.` : status === "inactive" ? "El cliente no está activo: la puesta en marcha queda en pausa." : status === "ready" ? "Todo listo: falta la primera venta real." : next ? `Siguiente paso: ${next.label}.` : ""}</p></div>
      <div className="flex flex-wrap items-center gap-2"><LaunchPill status={status} lifecycle={customer.status} /><StepMeter steps={steps} /></div>
    </div>
    {done ? <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">Ver los pasos</summary>{list}</details> : list}
  </section>;
}
