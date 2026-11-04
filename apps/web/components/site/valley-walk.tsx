"use client";
// El valle de PIKAS, chapter 1 (mascot proposal §7, AGENT_BRIEF §7). PIKAS walks the valley path picking one
// flower per student, and the flowers land on the rows of the real School Admin capture.
// Progressive enhancement: the server markup is a static illustrated panel (chapter copy, the real screen,
// PIKAS holding a flower). Only on wide screens with motion allowed does the section become a pinned scroll
// stage; phones, reduced motion and no-JS keep the static panel. The chapter reads fully with PIKAS removed.
import { useEffect, useRef, useState } from "react";
import { PikasMascot, assetUrl, motionFiles } from "@pikas/ui/mascot";
import flowerIcon from "@pikas/ui/assets/mascot/master/pikas-flower-icon.svg";
import { ProductShot } from "./product-shot";
import { site } from "./content";

// Where each flower lands on the colegio-estudiantes capture, as a share of the image (one per student row,
// in the empty space between the name and the grade columns).
const TARGETS = [0.584, 0.688, 0.791, 0.896].map(y => ({ x: 0.42, y }));
// Where the flowers grow on the path, as a share of the stage width.
const GROW_X = [0.1, 0.16, 0.22, 0.28];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function ValleyWalk() {
  const { valley } = site;
  const [live, setLive] = useState(false);
  const track = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null), mid = useRef<HTMLDivElement>(null), near = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null), screen = useRef<HTMLDivElement>(null), pikas = useRef<HTMLDivElement>(null);
  const walk = useRef<HTMLImageElement>(null), still = useRef<HTMLDivElement>(null);
  const flowers = useRef<(HTMLImageElement | null)[]>([]);

  // Decide once (and on viewport/preference change) whether the scroll stage runs.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)"), calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decide = () => setLive(wide.matches && !calm.matches);
    decide();
    wide.addEventListener("change", decide); calm.addEventListener("change", decide);
    return () => { wide.removeEventListener("change", decide); calm.removeEventListener("change", decide); };
  }, []);

  useEffect(() => {
    if (!live) return;
    const frame = () => {
      const t = track.current!, s = stage.current!, pk = pikas.current!;
      const r = t.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - s.clientHeight));
      const W = s.clientWidth, H = s.clientHeight, pw = pk.offsetWidth;
      // parallax
      far.current!.style.transform = `translateX(${-p * 6}%)`;
      mid.current!.style.transform = `translateX(${-p * 12}%)`;
      near.current!.style.transform = `translateX(${-p * 20}%)`;
      // PIKAS walks 0.04 → 0.42, then steps aside 0.82 → 0.94
      const walkT = seg(p, 0.04, 0.42);
      const walkX = lerp(-pw * 0.2, W * 0.3 - pw / 2, walkT);
      const aside = ease(seg(p, 0.82, 0.94));
      const px = lerp(walkX, W * 0.04, aside);
      pk.style.transform = `translateX(${px}px) scale(${lerp(1, 0.78, aside)})`;
      const walking = walkT > 0 && walkT < 1;
      walk.current!.style.opacity = walking || walkT === 0 ? "1" : "0";
      still.current!.style.opacity = walking || walkT === 0 ? "0" : "1";
      walk.current!.style.animationPlayState = walking ? "running" : "paused";
      // chapter copy rises in, the real screen comes in once the flowers are gathered
      const copyIn = ease(seg(p, 0.0, 0.12));
      copy.current!.style.opacity = String(copyIn);
      copy.current!.style.transform = `translateY(${(1 - copyIn) * 24}px)`;
      const screenIn = ease(seg(p, 0.42, 0.56));
      screen.current!.style.opacity = String(screenIn);
      screen.current!.style.transform = `translateY(${(1 - screenIn) * 40}px) scale(${lerp(0.96, 1, screenIn)})`;
      // flowers: picked as PIKAS passes, then each arcs to its student row
      const flyT = ease(seg(p, 0.58, 0.8));
      const sRect = s.getBoundingClientRect();
      const img = screen.current!.querySelector("img");
      const iRect = img?.getBoundingClientRect();
      const pikasCenter = walkX + pw * 0.55, groundY = H * 0.88;
      flowers.current.forEach((f, i) => {
        if (!f) return;
        const fw = f.offsetWidth;
        const picked = walkT > 0 && pikasCenter >= W * GROW_X[i];
        if (flyT <= 0 || !iRect) {
          f.style.opacity = picked ? "0" : "1";
          f.style.transform = `translate(${W * GROW_X[i] - fw / 2}px, ${groundY - fw}px) scale(${picked ? 0.3 : 1})`;
          return;
        }
        const k = clamp(flyT * 1.3 - i * 0.08);
        const tx = iRect.left - sRect.left + iRect.width * TARGETS[i].x - fw / 2;
        const ty = iRect.top - sRect.top + iRect.height * TARGETS[i].y - fw / 2;
        const fromX = px + pw * 0.6, fromY = H * 0.6;
        f.style.opacity = k > 0 ? "1" : "0";
        f.style.transform = `translate(${lerp(fromX, tx, k)}px, ${lerp(fromY, ty, k) + Math.sin(k * Math.PI) * -60}px) scale(${lerp(0.6, 0.8, k)})`;
      });
    };
    let ticking = false;
    const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    frame();
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); };
  }, [live]);

  const flowerSrc = assetUrl(flowerIcon);
  return <section id="valle" className="site-valley" data-live={live || undefined} aria-labelledby="valle-title">
    <div ref={track} className="site-valley-track">
      <div ref={stage} className="site-valley-stage">
        <div aria-hidden className="site-valley-layers">
          <div ref={far} className="site-valley-layer site-valley-far"><svg viewBox="0 0 1300 260" preserveAspectRatio="none"><path d="M0 170 C140 90 260 120 380 140 S640 60 780 110 S1060 150 1300 90 V260 H0 Z" /></svg></div>
          <div ref={mid} className="site-valley-layer site-valley-mid"><svg viewBox="0 0 1300 240" preserveAspectRatio="none"><path d="M0 120 C160 70 330 140 520 110 S860 40 1040 100 S1220 120 1300 90 V240 H0 Z" /></svg></div>
          <div ref={near} className="site-valley-layer site-valley-near"><svg viewBox="0 0 1300 200" preserveAspectRatio="none">
            <path d="M0 60 C200 30 420 70 650 50 S1100 30 1300 55 V200 H0 Z" />
            <path className="site-valley-path" d="M0 120 C260 96 520 112 780 104 S1160 98 1300 108 V136 C1160 128 960 132 780 136 S260 130 0 150 Z" />
          </svg></div>
        </div>

        <div ref={copy} className="site-valley-copy">
          <p className="site-eyebrow">{valley.eyebrow}</p>
          <h2 id="valle-title" className="site-h2">{valley.title}</h2>
          <p className="site-lede">{valley.lede}</p>
        </div>

        <div ref={screen} className="site-valley-screen">
          <ProductShot id="colegio-estudiantes" mobile="colegio-estudiantes-m" alt={valley.alt} sizes="(min-width: 768px) 52vw, 100vw" />
        </div>

        <div ref={pikas} className="site-valley-pikas">
          {live && <img ref={walk} src={assetUrl(motionFiles["WALK-01"])} alt="" aria-hidden draggable={false} data-mascot="WALK-01" data-animated="true" className="site-valley-walk" />}
          <div ref={still} className="site-valley-still"><PikasMascot id="FND-09" size={180} /></div>
        </div>

        {live && <div aria-hidden>{GROW_X.map((_, i) => <img key={i} ref={el => { flowers.current[i] = el; }} src={flowerSrc} alt="" draggable={false} className="site-valley-flower" />)}</div>}
      </div>
    </div>
    <p className="site-wrap site-fiction">{site.fiction}</p>
  </section>;
}
