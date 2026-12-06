"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function useInView<T extends HTMLElement>(options?: IntersectionObserverInit) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px", ...options },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [options]);
  return { ref, inView };
}

interface RevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  variant?: "rise" | "mask";
  style?: CSSProperties;
}

export function Reveal({ children, delay = 0, className = "", variant = "rise", style }: RevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const cls = variant === "mask" ? "mask-line" : "reveal";
  return (
    <div
      ref={ref}
      className={`${cls} ${inView ? "is-in" : ""} ${className}`}
      style={{ ["--reveal-delay" as string]: `${delay}ms`, ...style }}
    >
      {variant === "mask" ? <span>{children}</span> : children}
    </div>
  );
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/\\<>*#%@";

/** Signature motion: the title decodes itself from noise. */
export function ScrambleText({
  text,
  className = "",
  speed = 34,
  start = true,
}: {
  text: string;
  className?: string;
  speed?: number;
  start?: boolean;
}) {
  const reduced = useReducedMotion();
  const [output, setOutput] = useState(reduced || !start ? text : "");

  useEffect(() => {
    if (reduced || !start) {
      setOutput(text);
      return;
    }
    let frame = 0;
    let raf = 0;
    let last = 0;
    const total = text.length * 2 + 8;
    const tick = (now: number) => {
      if (now - last >= speed) {
        last = now;
        frame++;
        const revealed = Math.floor(frame / 2);
        let out = "";
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (ch === " ") {
            out += " ";
          } else if (i < revealed) {
            out += ch;
          } else {
            out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
        }
        setOutput(out);
      }
      if (frame < total) raf = requestAnimationFrame(tick);
      else setOutput(text);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, speed, start, reduced]);

  return (
    <span className={className} aria-label={text}>
      <span aria-hidden="true">{output || text}</span>
    </span>
  );
}

/** Animated count-up used by the stats band. */
export function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduced = useReducedMotion();
  const { ref, inView } = useInView<HTMLSpanElement>();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setDisplay(value);
      return;
    }
    const duration = 1400;
    const startedAt = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, reduced]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString("es")}
      {suffix}
    </span>
  );
}

/** Pointer-driven 3D tilt (perspective is set by the parent wrapper). */
export function Tilt({
  children,
  className = "",
  max = 9,
  style,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const [transform, setTransform] = useState("perspective(900px) rotateX(0deg) rotateY(0deg)");

  const onMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (reduced) return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTransform(
      `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(
        2,
      )}deg) translate3d(0,0,10px)`,
    );
  };

  const reset = () => setTransform("perspective(900px) rotateX(0deg) rotateY(0deg)");

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={reset}
      className={`tilt ${className}`}
      style={{ transform, ...style }}
    >
      {children}
    </div>
  );
}

export function Marquee({
  items,
  className = "",
  reverse = false,
}: {
  items: ReactNode[];
  className?: string;
  reverse?: boolean;
}) {
  const doubled = useMemo(() => [...items, ...items], [items]);
  return (
    <div className={`relative flex overflow-hidden ${className}`}>
      <div
        className="flex min-w-max animate-marquee items-center gap-8 pr-8"
        style={reverse ? { animationDirection: "reverse" } : undefined}
      >
        {doubled.map((item, i) => (
          <div key={i} className="flex shrink-0 items-center gap-8">
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}
