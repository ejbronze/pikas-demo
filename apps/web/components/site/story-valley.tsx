"use client";
// El valle de PIKAS inside the product story (mascot proposal §7, AGENT_BRIEF §7). Under the sticky product
// frame, PIKAS walks a valley path in step with the page scroll: one flower grows per story step, and as PIKAS
// passes it the flower is picked and settles on that step's label chip. At the end of the story every flower
// goes onto a small haypile (everything gathered in one place) and PIKAS celebrates (SUC-02). Walking plays only while the page is
// scrolling; when scrolling stops PIKAS stands still (FND-02), and at the end of the story holds a flower
// (FND-09). Large screens with motion allowed only (where the sticky frame exists); elsewhere this renders
// nothing and the story reads exactly as before. Decorative: the steps carry all of the meaning.
import { useEffect, useRef, useState, type RefObject } from "react";
import { PikasMascot, assetUrl, motionFiles } from "@pikas/ui/mascot";
import flowerIcon from "@pikas/ui/assets/mascot/master/pikas-flower-icon.svg";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// The haypile at the end of the path: a small stack of the same flowers (px from the pile's left, on the ground).
const PILE_W = 96;
const PILE: [number, number][] = [[4, 0], [30, 0], [56, 0], [17, -18], [43, -18]];

export function StoryValley({ steps, dots, count, line }: { steps: RefObject<HTMLOListElement | null>; dots: RefObject<HTMLOListElement | null>; count: number; line: string }) {
  const [live, setLive] = useState(false);
  const [pose, setPose] = useState<"stand" | "walk" | "flower" | "celebrate">("stand");
  const [piled, setPiled] = useState(false);
  const strip = useRef<HTMLDivElement>(null), pikas = useRef<HTMLDivElement>(null), near = useRef<HTMLDivElement>(null);
  const flowers = useRef<(HTMLImageElement | null)[]>([]);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)"), calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decide = () => setLive(wide.matches && !calm.matches);
    decide();
    wide.addEventListener("change", decide); calm.addEventListener("change", decide);
    return () => { wide.removeEventListener("change", decide); calm.removeEventListener("change", decide); };
  }, []);

  useEffect(() => {
    if (!live) return;
    let idle: ReturnType<typeof setTimeout> | undefined, ticking = false, last = -1;
    const frame = () => {
      const list = steps.current, s = strip.current, pk = pikas.current;
      if (!list || !s || !pk) return;
      // progress through the story: the viewport's middle line travelling from the first step to the last
      const r = list.getBoundingClientRect(), mid = innerHeight / 2;
      const p = clamp((mid - r.top) / Math.max(1, r.height));
      const W = s.clientWidth, H = s.clientHeight, pw = pk.offsetWidth;
      // walk 0 → 0.7 up to the haypile at the end of the path; from 0.78 every flower goes onto the pile (before
      // the sticky frame releases near the end of the last step)
      const walkEnd = W - PILE_W - pw - 12;
      const walkT = clamp(p / 0.7), x = walkT * walkEnd, piled = p >= 0.78;
      pk.style.transform = `translateX(${x}px)`;
      near.current!.style.transform = `translateX(${-p * 18}%)`;
      const center = x + pw * 0.55;
      const sRect = s.getBoundingClientRect();
      const chips = dots.current ? [...dots.current.children] as HTMLElement[] : [];
      flowers.current.forEach((f, i) => {
        if (!f) return;
        const fw = f.offsetWidth, growX = ((i + 0.5) / count) * (walkEnd + pw * 0.5);
        const chip = chips[i], ground = H - fw - 14;
        f.style.transitionDelay = piled ? `${i * 90}ms` : "0ms";
        if (piled) {
          const [dx, dy] = PILE[i % PILE.length];
          f.style.transform = `translate(${W - PILE_W + dx}px, ${ground + dy}px)`;
          if (chip) delete chip.dataset.collected;
        } else if (center >= growX && chip) {
          const c = chip.getBoundingClientRect();
          f.style.transform = `translate(${c.left - sRect.left - fw * 0.35}px, ${c.top - sRect.top + (c.height - fw) / 2}px) scale(.55)`;
          chip.dataset.collected = "";
        } else {
          f.style.transform = `translate(${growX - fw / 2}px, ${ground}px)`;
          if (chip) delete chip.dataset.collected;
        }
      });
      setPiled(piled);
      if (piled) setPose("celebrate");
      else if (walkT >= 1) setPose("flower");
      else if (p !== last && last !== -1) setPose("walk");
      else setPose(pose => (pose === "celebrate" || pose === "flower" ? "stand" : pose));
      last = p;
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); }
      clearTimeout(idle);
      idle = setTimeout(() => setPose(pose => (pose === "walk" ? "stand" : pose)), 180);
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    frame();
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); clearTimeout(idle); };
  }, [live, steps, dots, count]);

  if (!live) return null;
  const flowerSrc = assetUrl(flowerIcon);
  return <div ref={strip} className="site-story-valley" aria-hidden>
    <div className="site-story-valley-bg">
    <svg className="site-story-valley-far" viewBox="0 0 1300 120" preserveAspectRatio="none"><path d="M0 70 C160 30 330 90 520 60 S860 10 1040 50 S1220 70 1300 40 V120 H0 Z" /></svg>
    <div ref={near} className="site-story-valley-near"><svg viewBox="0 0 1300 80" preserveAspectRatio="none">
      <path d="M0 24 C200 8 420 30 650 18 S1100 8 1300 22 V80 H0 Z" />
      <path className="site-story-valley-path" d="M0 48 C260 38 520 44 780 40 S1160 38 1300 42 V58 C1160 54 960 56 780 58 S260 56 0 64 Z" />
    </svg></div>
    </div>
    {Array.from({ length: count }, (_, i) => <img key={i} ref={el => { flowers.current[i] = el; }} src={flowerSrc} alt="" draggable={false} className="site-story-valley-flower" />)}
    <div ref={pikas} className="site-story-valley-pikas" data-pose={pose}>
      {/* WALK-01 loops inside its SVG, so walking and standing are two images swapped by scroll activity. */}
      <img src={assetUrl(motionFiles["WALK-01"])} alt="" draggable={false} data-mascot="WALK-01" data-animated="true" className="site-story-valley-walk" />
      <PikasMascot id="FND-02" size={96} className="site-story-valley-stand" />
      <PikasMascot id="FND-09" size={96} className="site-story-valley-done" />
      <PikasMascot id="SUC-02" size={160} className="site-story-valley-celebrate" />
    </div>
    <p className="site-story-valley-line" data-show={piled || undefined}>{line}</p>
  </div>;
}
