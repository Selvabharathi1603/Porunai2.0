"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { HeroCmsData } from "@/types/homeCms";
import { handleImageError } from "@/lib/imageFallback";

export default function HeroSection({
  data,
  loading,
}: {
  data?: HeroCmsData;
  loading: boolean;
}) {
  const cards = data?.cards || [];
  const durationSec = Math.max(6, Number(data?.orbitDurationSec || 18));
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const pausedRef = useRef(false);
  const angleRef = useRef(-Math.PI / 2);

  useEffect(() => {
    if (cards.length === 0) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let lastTs = performance.now();

    const positionCards = (baseAngle: number) => {
      const isNarrow = typeof window !== "undefined" && window.innerWidth < 640;
      const rx = isNarrow ? 115 : 195;
      const ry = isNarrow ? 36 : 56;
      const total = cards.length;

      for (let i = 0; i < total; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const theta = baseAngle + (i * Math.PI * 2) / total;
        const x = Math.cos(theta) * rx;
        const y = Math.sin(theta) * ry;
        const depth = (Math.sin(theta) + 1) / 2;
        const scale = 0.74 + depth * 0.32;
        const opacity = 0.62 + depth * 0.38;
        const zIndex =
          Math.sin(theta) > 0.12
            ? Math.round(25 + depth * 10)
            : Math.round(8 + depth * 10);

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
      }
    };

    positionCards(angleRef.current);
    if (prefersReduced) return;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!pausedRef.current) {
        angleRef.current += (dt * Math.PI * 2) / durationSec;
        positionCards(angleRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [cards.length, durationSec]);

  if (loading || !data) {
    return (
      <section className="relative min-h-[92vh] w-full bg-[#0b1b14] flex items-center py-28 px-4 sm:px-8">
        <div className="mx-auto max-w-7xl w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center animate-pulse">
          <div className="lg:col-span-6 space-y-6">
            <div className="h-14 w-5/6 rounded-2xl bg-white/10" />
            <div className="h-14 w-3/4 rounded-2xl bg-[#F5C724]/25" />
            <div className="h-14 w-2/3 rounded-2xl bg-white/10" />
            <div className="flex gap-4 pt-2">
              <div className="h-12 w-40 rounded-full bg-[#F5C724]/30" />
              <div className="h-12 w-40 rounded-full bg-white/10" />
            </div>
          </div>
          <div className="lg:col-span-6 h-80 rounded-3xl bg-white/5" />
        </div>
      </section>
    );
  }

  return (
    <section className="relative min-h-[94vh] w-full overflow-hidden bg-gradient-to-b from-[#081116] via-[#0b1b14] to-[#122B21] flex items-center pt-32 pb-20 sm:pt-36 sm:pb-28">
      {/* Full-Bleed Background Video (Zero opacity overlay / zero greenish veil / zero glow) */}
      {data.videoUrl && (
        <video
          key={data.videoUrl}
          autoPlay
          muted
          loop
          playsInline
          poster={data.posterUrl || undefined}
          className="absolute inset-0 h-full w-full object-cover opacity-100"
        >
          <source src={data.videoUrl} />
        </video>
      )}

      <div className="relative z-10 mx-auto max-w-7xl w-full px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">
        {/* LEFT SIDE: Headline & CTAs with Clean Whitespace */}
        <div className="lg:col-span-6 flex flex-col items-start text-left space-y-8">
          <h1 className="text-4xl sm:text-5xl xl:text-[62px] font-bold tracking-tight leading-[1.12] text-white space-y-1.5 drop-shadow-[0_6px_24px_rgba(0,0,0,0.72)]">
            <span
              className="block text-white font-sans font-extrabold text-2xl sm:text-4xl xl:text-[42px]"
              style={{ fontFamily: "var(--font-tamil), sans-serif" }}
            >
              {data.headlineLine1 || "நம்ம நெல்லை, நம்ம கெத்து —"}
            </span>
            <span className="block font-editorial italic font-semibold text-[#F5C724]">
              {data.headlineLine2 || "Next-Gen Sports &"}
            </span>
            <span className="block font-editorial font-semibold text-white">
              {data.headlineLine3 || "Lifestyle Arena"}
            </span>
          </h1>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <a
                href={data.bookNowHref || "#services"}
                className="inline-flex items-center justify-center rounded-full bg-[#F5C724] hover:bg-[#ffd644] px-8 py-3.5 text-sm font-bold text-[#081116] shadow-lg transition"
              >
                {data.bookNowLabel || "Book Now"}
              </a>
            </motion.div>

            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link
                href={data.aboutHref || "/about"}
                className="inline-flex items-center gap-2 rounded-full border border-[#F5C724]/55 bg-[#081116]/75 hover:bg-[#122B21] px-7 py-3.5 text-sm font-bold text-[#F7F4EB] backdrop-blur-md transition"
              >
                <span>{data.aboutLabel || "About Us"}</span>
                <ArrowRight className="h-4 w-4 text-[#F5C724]" />
              </Link>
            </motion.div>
          </div>
        </div>

        {/* RIGHT SIDE: Centered Goat + 5 Circular Orbiting Service Cards */}
        <div className="lg:col-span-6 flex items-center justify-center">
          <div
            onMouseEnter={() => {
              pausedRef.current = true;
            }}
            onMouseLeave={() => {
              pausedRef.current = false;
            }}
            className="relative w-full max-w-[540px] h-[300px] sm:h-[360px] flex items-center justify-center"
          >
            {cards.map((card, index) => (
              <Link
                key={card.id}
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                href={card.href || "#services"}
                className="group absolute w-28 sm:w-36 aspect-[3/4] rounded-2xl overflow-hidden border border-[#F5C724]/55 hover:border-[#F5C724] bg-[#0b1b14] shadow-[0_18px_36px_rgba(0,0,0,0.65)] will-change-transform transition-colors"
              >
                {card.imageUrl ? (
                  <img
                    src={card.imageUrl}
                    alt={card.title}
                    onError={handleImageError}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-b from-[#17362A] via-[#122B21] to-[#081116] flex items-center justify-center p-3 text-center">
                    <span className="text-[11px] font-bold text-[#F5C724]/70">
                      {card.title}
                    </span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#081116]/90 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 left-2.5 right-2.5 text-left text-[11px] font-bold text-[#F7F4EB] group-hover:text-[#F5C724] truncate transition-colors">
                  {card.title}
                </span>
              </Link>
            ))}

            {/* Centered Goat (Uploaded via Admin, or clean emblem ring placeholder) */}
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              style={{ zIndex: 20 }}
              className="relative pointer-events-none flex items-center justify-center"
            >
              {data.goatImageUrl ? (
                <img
                  src={data.goatImageUrl}
                  alt="Porunai Club Emblem"
                  className="h-44 sm:h-56 w-auto object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.75)]"
                />
              ) : (
                <div className="h-36 w-36 sm:h-44 sm:w-44 rounded-full border border-[#F5C724]/45 bg-[#081116]/85 backdrop-blur-md flex items-center justify-center shadow-2xl">
                  <span className="text-4xl font-black text-[#F5C724]">P</span>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
