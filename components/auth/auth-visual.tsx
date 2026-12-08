"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FileText, Lightbulb, Pencil } from "lucide-react";
import dynamic from "next/dynamic";

const Warp = dynamic(
  () =>
    import("@paper-design/shaders-react").then((module) => module.Warp),
  { ssr: false },
);

export function BrandShader({ desktopOnly = false }: { desktopOnly?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const sceneId = useId().replaceAll(":", "");
  const [active, setActive] = useState(false);
  const [colors, setColors] = useState<string[] | null>(null);

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const styles = window.getComputedStyle(element);
    const palette = [
      "--auth-art-ivory",
      "--auth-art-sage",
      "--auth-art-forest",
      "--auth-art-lime",
    ].map((name) => styles.getPropertyValue(name).trim());
    setColors(palette.every(Boolean) ? palette : null);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 1024px)");
    let webgl = false;
    try {
      webgl = !!document.createElement("canvas").getContext("webgl2");
    } catch {
      /* use the static surface */
    }
    let visible = false;
    const update = () =>
      setActive(
        webgl &&
          visible &&
          (!desktopOnly || desktop.matches) &&
          !motion.matches &&
          document.visibilityState === "visible",
      );
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      update();
    });
    observer.observe(element);
    motion.addEventListener("change", update);
    desktop.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", update);
      desktop.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [desktopOnly]);

  return (
    <div ref={panel} aria-hidden="true" className="auth-visual-canvas absolute inset-0">
      <svg
        className="auth-visual-art absolute inset-0 h-full w-full"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${sceneId}-base`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--auth-art-ivory)" />
            <stop offset="0.56" stopColor="var(--auth-art-ivory)" />
            <stop offset="0.82" stopColor="var(--auth-art-sage)" />
            <stop offset="1" stopColor="var(--auth-art-leaf)" />
          </linearGradient>
          <linearGradient id={`${sceneId}-surface`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--auth-art-ivory)" />
            <stop offset="0.54" stopColor="var(--auth-art-ivory)" />
            <stop offset="0.78" stopColor="var(--auth-art-sage)" />
            <stop offset="0.9" stopColor="var(--auth-art-leaf)" />
            <stop offset="1" stopColor="var(--auth-art-forest)" />
          </linearGradient>
          <linearGradient id={`${sceneId}-refraction`} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--auth-art-forest)" stopOpacity="0.96" />
            <stop offset="0.38" stopColor="var(--auth-art-leaf)" stopOpacity="0.62" />
            <stop offset="1" stopColor="var(--auth-art-sage)" stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id={`${sceneId}-seam`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--auth-art-lime)" stopOpacity="0.32" />
            <stop offset="0.58" stopColor="var(--auth-art-lime)" />
            <stop offset="1" stopColor="var(--auth-art-lime)" stopOpacity="0.82" />
          </linearGradient>
        </defs>
        <rect width="1000" height="1000" fill={`url(#${sceneId}-base)`} />
        <path
          d="M 1000 72 C 950 218 846 341 650 432 C 454 523 218 567 0 548 L 0 1000 L 420 1000 C 520 830 580 660 650 525 C 740 395 820 323 1000 284 Z"
          fill={`url(#${sceneId}-refraction)`}
        />
        <path
          d="M 0 0 H 1000 C 956 188 833 338 650 432 C 452 533 213 570 0 548 Z"
          fill={`url(#${sceneId}-surface)`}
        />
        <path
          d="M 1000 72 C 950 218 846 341 650 432 C 454 523 218 567 0 548"
          fill="none"
          stroke={`url(#${sceneId}-seam)`}
          strokeWidth="16"
        />
        <path
          d="M 1000 72 C 950 218 846 341 650 432 C 454 523 218 567 0 548"
          fill="none"
          stroke="var(--auth-art-ivory)"
          strokeOpacity="0.66"
          strokeWidth="2.5"
        />
        <path
          d="M 1000 284 C 812 323 707 396 620 525 C 532 655 455 837 420 1000"
          fill="none"
          stroke="var(--auth-art-ivory)"
          strokeOpacity="0.5"
          strokeWidth="3"
        />
      </svg>
      {active && colors && (
        <Warp
          className="auth-visual-warp absolute inset-0 h-full w-full"
          colors={colors}
          shape="edge"
          scale={1.15}
          rotation={154}
          proportion={0.46}
          softness={0.16}
          distortion={0.03}
          swirl={0.08}
          swirlIterations={2}
          shapeScale={0.35}
          speed={0.035}
        />
      )}
    </div>
  );
}

export function AuthVisual({ mode }: { mode: "sign-in" | "sign-up" }) {

  const entries = [
    {
      Icon: Lightbulb,
      title: "Catch a thought",
      text: "Save it before it slips.",
    },
    {
      Icon: Pencil,
      title: "Find your words",
      text: "Give the idea some shape.",
    },
    {
      Icon: FileText,
      title: "Make it yours",
      text: "Keep your voice in it.",
    },
  ];

  return (
    <aside
      aria-label="About Morrow"
      className="auth-visual-panel relative hidden h-[calc(100dvh-40px)] overflow-hidden rounded-[20px] lg:flex lg:items-end"
    >
      <BrandShader desktopOnly />
      <div className="auth-visual-copy relative w-full p-10 xl:px-12 xl:pt-12 xl:pb-[76px]">
        <h2 className="max-w-[18ch] text-4xl font-medium leading-tight">
          {mode === "sign-up" ? (
            "Start with a thought."
          ) : (
            "Make something of today."
          )}
        </h2>
        <p className="mt-2 text-xl leading-7">
          {mode === "sign-up"
            ? "See where your words can take you."
            : "A little space for your next good idea."}
        </p>
        <div className="mt-7 grid grid-cols-3 gap-3">
          {entries.map(({ Icon, title, text }, index) => (
            <div
              key={title}
              className={`auth-visual-card min-h-[146px] ${index === 0 ? "auth-visual-card--featured" : "auth-visual-card--glass"}`}
            >
              <Icon className="mb-4 size-8" aria-hidden="true" />
              <p className="text-base font-semibold">{title}</p>
              {text && <p className="mt-1 text-sm leading-6">{text}</p>}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
