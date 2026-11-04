"use client";
// Centro de ayuda inside the app. The server decides which guides this person sees (components/help/access.ts); this
// component only renders them: a start view, one guide at a time (hash #colegio / #cafeteria / #caja / #familias),
// search across the visible guides, ES/EN, and a zoomed view of each real screen.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PikasMascot } from "@pikas/ui/mascot";
import { GUIDES, SOON, START, UI, say, type Guide, type GuideId, type Lang, type Shot } from "./content";

type View = "inicio" | GuideId | "familias";
const strip = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const Html = ({ html, as: Tag = "span", className }: { html: string; as?: "span" | "p" | "div"; className?: string }) =>
  <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;

export function HelpCenter({ guides, families, everything, back }: { guides: GuideId[]; families: boolean; everything: boolean; back: string }) {
  const visible = useMemo(() => GUIDES.filter(g => guides.includes(g.id)), [guides]);
  const [lang, setLang] = useState<Lang>("es");
  const [view, setView] = useState<View>("inicio");
  const [q, setQ] = useState("");
  const [zoom, setZoom] = useState<Shot | null>(null);
  const [target, setTarget] = useState<{ id: string | null; n: number }>({ id: null, n: 0 });
  const dialog = useRef<HTMLDialogElement>(null);
  const u = UI[lang];

  const allowed = useCallback((v: string): v is View => v === "inicio" || (v === "familias" && families) || visible.some(g => g.id === v), [families, visible]);
  useEffect(() => {
    try { const s = localStorage.getItem("pikas-help-lang"); if (s === "es" || s === "en") setLang(s); } catch { /* per-viewer convenience only */ }
    const read = () => { const h = location.hash.slice(1); setView(allowed(h) ? h : visible.length === 1 && !families ? visible[0].id : "inicio"); };
    read(); addEventListener("hashchange", read); return () => removeEventListener("hashchange", read);
  }, [allowed, visible, families]);
  useEffect(() => {
    const el = target.id ? document.getElementById(target.id) : null;
    if (el) { el.scrollIntoView({ block: "start" }); if (el instanceof HTMLDetailsElement) el.open = true; } else window.scrollTo(0, 0);
  }, [view, target]);
  useEffect(() => { const d = dialog.current; if (!d) return; if (zoom && !d.open) d.showModal(); if (!zoom && d.open) d.close(); }, [zoom]);

  // History entry per view so Back returns to the previous guide; hashchange is not fired by pushState.
  const go = (v: View, step?: string) => { setQ(""); if (window.location.hash !== `#${v}`) window.history.pushState(null, "", `#${v}`); setView(v); setTarget(t => ({ id: step ?? null, n: t.n + 1 })); };
  const pickLang = (l: Lang) => { setLang(l); try { localStorage.setItem("pikas-help-lang", l); } catch { /* ignore */ } };

  const frame = (shot: Shot, zoomed = false) => {
    const [name, hl] = shot;
    return <button type="button" className={`help-frame${zoomed ? " is-zoomed" : ""}`} onClick={() => setZoom(zoomed ? null : shot)} aria-label={zoomed ? u.close : u.zoom}>
      {/* Real PIKAS screens with fictional Demo data, served from public/ayuda */}
      <img src={`/ayuda/${name}.webp`} width={1568} height={771} alt="" loading="lazy" decoding="async" />
      {hl && <span className="help-hl" style={{ left: `${hl[0]}%`, top: `${hl[1]}%`, width: `${hl[2]}%`, height: `${hl[3]}%` }} />}
    </button>;
  };

  const rail = [
    { id: "inicio" as View, title: u.railHome, sub: u.railHomeSub },
    ...visible.map(g => ({ id: g.id as View, title: say(g.title, lang), sub: say(g.who, lang) })),
    ...(families ? [{ id: "familias" as View, title: say(SOON.title, lang), sub: lang === "es" ? "Próximamente" : "Coming soon" }] : []),
  ];

  const results = () => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const rows = visible.flatMap(g => [
      ...g.steps.map((s, k) => ({ v: g.id, step: `${g.id}-${k + 1}`, where: `${say(g.title, lang)} · ${k + 1}`, title: strip(say(s.t, lang)), text: strip(say(s.p, lang).join(" ") + " " + (s.note ? say(s.note, lang) : "")) })),
      ...g.faq.map((f, k) => ({ v: g.id, step: `${g.id}-faq-${k}`, where: `${say(g.title, lang)} · ${u.faq}`, title: say(f.q, lang), text: say(f.a, lang) })),
    ]).filter(r => { const h = norm(`${r.title} ${r.text}`); return words.every(w => h.includes(w)); });
    return <>
      <section className="help-ghead"><p className="help-eyebrow">{u.results}</p><h1>«{q}»</h1></section>
      {rows.length ? <ul className="help-results">{rows.map(r => {
        const i = Math.max(0, norm(r.text).indexOf(words[0] ?? "") - 60);
        return <li key={r.step}><a href={`#${r.v}`} onClick={e => { e.preventDefault(); go(r.v, r.step); }}><small>{r.where}</small><b>{r.title}</b><small>{(i ? "…" : "") + r.text.slice(i, i + 170)}…</small></a></li>;
      })}</ul> : <p className="help-lede">{u.none}</p>}
    </>;
  };

  const home = () => {
    const es = lang === "es";
    return <>
      <section className="help-hero"><div>
        <p className="help-eyebrow">{es ? "Centro de ayuda" : "Help center"}</p>
        <h1>{es ? "¿Cómo te ayudamos hoy?" : "How can we help today?"}</h1>
        <p className="help-lede">{everything
          ? (es ? "Vista PIKAS: ves todas las guías. Cada cliente ve solo las de su función." : "PIKAS view: you see every guide. Each customer sees only the ones for their role.")
          : (es ? "Estas son las guías para tu trabajo en PIKAS." : "These are the guides for your work in PIKAS.")}</p>
      </div><PikasMascot id="SUP-01" size={150} className="help-hero-mascot" /></section>
      {visible.length === 0 && !families
        ? <p className="help-note"><span>{es ? "Tu cuenta todavía no tiene un colegio, una cafetería o una caja asignados. Cuando la administración te dé acceso, aquí verás tus guías." : "Your account doesn't have a school, cafeteria or register yet. Once your admin gives you access, your guides will appear here."}</span></p>
        : <div className="help-roles">
          {visible.map(g => <a key={g.id} className="help-role" href={`#${g.id}`} onClick={e => { e.preventDefault(); go(g.id); }}>
            <span className="help-who">{say(g.who, lang)}</span><h2>{say(g.title, lang)}</h2><p>{say(g.card, lang)}</p><span className="help-go">{g.steps.length} {u.steps} →</span></a>)}
          {families && <a className="help-role is-soon" href="#familias" onClick={e => { e.preventDefault(); go("familias"); }}>
            <span className="help-who">{say(SOON.who, lang)}</span><h2>{es ? "Próximamente" : "Coming soon"}</h2><p>{say(SOON.card, lang)}</p></a>}
        </div>}
      <section className="help-start">{START[lang].slice(1).map(([h, p]) => <div key={h}><h3>{h}</h3><Html as="p" html={p} /></div>)}</section>
    </>;
  };

  const guide = (g: Guide) => {
    const next = visible[visible.indexOf(g) + 1];
    return <>
      <section className="help-ghead">
        <p className="help-eyebrow">{u.guide} · {say(g.who, lang)}</p><h1>{say(g.title, lang)}</h1><p className="help-lede">{say(g.intro, lang)}</p>
        <ol className="help-toc">{g.steps.map((s, k) => <li key={k}><a href={`#${g.id}`} onClick={e => { e.preventDefault(); go(g.id, `${g.id}-${k + 1}`); }}><i>{k + 1}</i>{strip(say(s.t, lang))}</a></li>)}</ol>
      </section>
      <ol className="help-steps">{g.steps.map((s, k) => <li key={k} className="help-step" id={`${g.id}-${k + 1}`}>
        <div className="help-step-h"><span className="help-num" aria-hidden>{k + 1}</span><div>
          <h2>{say(s.t, lang)}</h2>
          <div className="help-prose">{say(s.p, lang).map((x, i) => /^<(ol|ul)/.test(x) ? <Html key={i} as="div" html={x} /> : <Html key={i} as="p" html={x} />)}</div>
        </div></div>
        <div className={`help-shots${s.two && s.img.length > 1 ? " is-two" : ""}`}>{s.img.map(shot => <figure key={shot[0]}>{frame(shot)}</figure>)}</div>
        {s.note && <p className="help-note"><Html html={say(s.note, lang)} /></p>}
      </li>)}</ol>
      <section className="help-faq"><h2>{u.faq}</h2>{g.faq.map((f, k) => <details key={k} id={`${g.id}-faq-${k}`}><summary>{say(f.q, lang)}</summary><p>{say(f.a, lang)}</p></details>)}</section>
      <div className="help-next">{next && <a className="btn" href={`#${next.id}`} onClick={e => { e.preventDefault(); go(next.id); }}>{u.nextGuide}: {say(next.title, lang)}</a>}<a className="btn-secondary" href="#inicio" onClick={e => { e.preventDefault(); go("inicio"); }}>{u.back}</a></div>
    </>;
  };

  const soon = () => {
    const es = lang === "es";
    const items = es ? ["El colegio registra a los estudiantes y administra PIKAS Cash.", "Las recargas las registra la administración del colegio.", "Para cualquier duda sobre el saldo o los límites de un estudiante, las familias contactan a la administración del colegio."]
      : ["The school registers students and manages PIKAS Cash.", "Top-ups are registered by the school's administration.", "For questions about a student's balance or limits, families contact the school's administration."];
    return <>
      <section className="help-ghead"><p className="help-eyebrow">{say(SOON.who, lang)}</p><h1>{es ? "Próximamente" : "Coming soon"}</h1>
        <p className="help-lede">{es ? "Las experiencias de PIKAS para familias y estudiantes están diseñadas y en preparación. Todavía no están disponibles para el uso diario." : "PIKAS's family and student experiences are designed and being prepared. They aren't available for everyday use yet."}</p></section>
      <div className="help-soon"><PikasMascot id="FND-07" size={120} /><div><h2>{es ? "Mientras tanto" : "In the meantime"}</h2><ul>{items.map(x => <li key={x}>{x}</li>)}</ul>
        <p>{es ? "Cuando estén disponibles, aquí encontrarás sus guías paso a paso." : "When they're available, their step-by-step guides will be here."}</p></div></div>
      <div className="help-next"><a className="btn-secondary" href="#inicio" onClick={e => { e.preventDefault(); go("inicio"); }}>{u.back}</a></div>
    </>;
  };

  const current = visible.find(g => g.id === view);
  return <div className="help">
    <header className="help-bar">
      <Link href={back} className="btn-secondary help-back">{lang === "es" ? "Volver a PIKAS" : "Back to PIKAS"}</Link>
      <p className="help-brand"><b>PIKAS</b><span>{u.brandSub}</span></p>
      <label className="help-search" htmlFor="help-q">
        <svg viewBox="0 0 24 24" fill="none" strokeWidth={2} strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input id="help-q" type="search" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder={u.search} aria-label={lang === "es" ? "Buscar en el centro de ayuda" : "Search the help center"} />
      </label>
      <div className="help-lang" role="group" aria-label="Idioma / Language">
        {(["es", "en"] as const).map(l => <button key={l} type="button" aria-pressed={lang === l} onClick={() => pickLang(l)}>{l.toUpperCase()}</button>)}
      </div>
    </header>
    <div className="help-shell">
      <nav className="help-rail" aria-label={lang === "es" ? "Guías" : "Guides"}>
        {rail.map(r => <a key={r.id} href={`#${r.id}`} aria-current={!q && r.id === view ? "page" : undefined} onClick={e => { e.preventDefault(); go(r.id); }}><b>{r.title}</b><small>{r.sub}</small></a>)}
      </nav>
      <main className="help-main">{q.trim() ? results() : current ? guide(current) : view === "familias" && families ? soon() : home()}</main>
    </div>
    <p className="help-foot">{u.foot1}</p>
    <dialog ref={dialog} className="help-zoom" aria-label={lang === "es" ? "Pantalla ampliada" : "Enlarged screen"} onClose={() => setZoom(null)} onClick={e => { if (e.target === e.currentTarget) setZoom(null); }}>
      <button type="button" className="help-close" onClick={() => setZoom(null)}>{u.close}</button>
      {zoom && frame(zoom, true)}
    </dialog>
  </div>;
}
