"use client";

import { useEffect, useRef } from "react";

type Props = { as?: "h1" | "h2" | "h3" | "p"; className?: string; children: string; id?: string };

export default function RevealText({ as: Tag = "h2", className = "", children, id }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cleanup = () => {};
    let cancelled = false;

    void (async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);

      const ctx = gsap.context(() => {
        const words = root.querySelectorAll<HTMLElement>("[data-reveal-word]");
        gsap.set(words, { yPercent: 110, opacity: 0 });
        gsap.to(words, {
          yPercent: 0,
          opacity: 1,
          duration: 0.75,
          ease: "power3.out",
          stagger: 0.06,
          scrollTrigger: { trigger: root, start: "top 88%", once: true },
        });
      }, root);

      cleanup = () => ctx.revert();
    })();

    return () => { cancelled = true; cleanup(); };
  }, []);

  return (
    <Tag ref={ref as never} className={`reveal-text ${className}`} id={id}>
      {children.split(/(\s+)/).map((part, index) => {
        if (!part) return null;
        if (/^\s+$/.test(part)) return " ";
        return (
          <span className="reveal-word" key={`${part}-${index}`}>
            <span className="reveal-word-inner" data-reveal-word>{part}</span>
          </span>
        );
      })}
    </Tag>
  );
}
