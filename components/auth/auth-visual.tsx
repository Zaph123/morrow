"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Lightbulb, Pencil } from "lucide-react";
import dynamic from "next/dynamic";

const Warp = dynamic(
  () =>
    import("@paper-design/shaders-react").then((module) => module.Warp),
  { ssr: false },
);

export function BrandShader({ desktopOnly = false }: { desktopOnly?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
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

  return <div ref={panel} aria-hidden="true" className="absolute inset-0 bg-[#dcebc2]">{active && <Warp className="absolute inset-0 h-full w-full" colors={["#f3f4df", "#cfe7ad", "#34773c", "#c7ed42"]} shape="edge" scale={1.4} rotation={155} proportion={0.45} softness={0.38} distortion={0.12} swirl={0.45} swirlIterations={5} shapeScale={0.6} speed={0.12} />}</div>;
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
      className="relative hidden min-h-[calc(100dvh-40px)] overflow-hidden rounded-[20px] bg-[#dcebc2] text-[#16351a] lg:flex lg:items-end"
    >
      <BrandShader desktopOnly />
      <div className="relative w-full bg-gradient-to-t from-[#edf4d8]/65 via-[#edf4d8]/55 to-transparent p-10 xl:p-12">
        <h2 className="text-3xl font-medium leading-tight">
          {mode === "sign-up" ? (
            "Start with a thought."
          ) : (
            <>
              Make something of <em>today.</em>
            </>
          )}
        </h2>
        <p className="mt-2 text-base">
          {mode === "sign-up"
            ? "See where your words can take you."
            : "A little space for your next good idea."}
        </p>
        <div className="mt-7 grid grid-cols-3 gap-3">
          {entries.map(({ Icon, title, text }, index) => (
            <div
              key={title}
              className={`rounded-2xl border border-white/60 p-4 ${index === 0 ? "bg-white" : "bg-[#eef5df] supports-[backdrop-filter:blur(1px)]:bg-[#eef5df]/40 supports-[backdrop-filter:blur(1px)]:backdrop-blur-sm"}`}
            >
              <Icon className="mb-3 size-6" aria-hidden="true" />
              <p className="text-sm font-semibold">{title}</p>
              {text && <p className="mt-1 text-xs leading-5">{text}</p>}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
