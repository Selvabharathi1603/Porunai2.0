"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  MotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  Armchair,
  ArrowRight,
  Award,
  CalendarCheck,
  Coffee,
  Droplets,
  Flame,
  Headphones,
  HeartPulse,
  Leaf,
  Music,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Utensils,
  Waves,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { ServiceCardItem, ServicesCmsData } from "@/types/homeCms";
import { handleImageError } from "@/lib/imageFallback";

const ICON_MAP: Record<string, LucideIcon> = {
  Armchair,
  Award,
  CalendarCheck,
  Coffee,
  Droplets,
  Flame,
  Headphones,
  HeartPulse,
  Leaf,
  Music,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Utensils,
  Waves,
  Wifi,
  Zap,
};

function ScrollServiceCard({
  service,
  index,
  total,
  progress,
}: {
  service: ServiceCardItem;
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [coords, setCoords] = useState({ x: 50, y: 50 });
  const [active, setActive] = useState(false);

  const BannerIcon = ICON_MAP[service.bannerIcon] || Sparkles;
  const isEven = index % 2 === 0;
  const staggerClass = isEven ? "lg:translate-y-7" : "lg:-translate-y-4";

  // Staggered scroll window per card so cards glide in sequentially as user scrolls from Hero
  const sliceStart = (index / Math.max(1, total)) * 0.35;
  const sliceEnd = Math.min(1, sliceStart + 0.65);

  const entryY = useTransform(
    progress,
    [sliceStart, sliceEnd],
    [isEven ? -72 : 72, 0]
  );
  const entryRotate = useTransform(
    progress,
    [sliceStart, sliceEnd],
    [(index - Math.floor(total / 2)) * 4.5, 0]
  );
  const entryScale = useTransform(progress, [sliceStart, sliceEnd], [0.88, 1]);
  const entryOpacity = useTransform(progress, [sliceStart, sliceEnd], [0.15, 1]);

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <motion.div
      style={{
        y: entryY,
        rotate: entryRotate,
        scale: entryScale,
        opacity: entryOpacity,
      }}
      className={`relative will-change-transform ${staggerClass}`}
    >
      <Link
        ref={cardRef}
        href={service.href || "/turf"}
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
        onPointerMove={handlePointerMove}
        style={{
          backgroundImage: active
            ? `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, rgba(${
                service.spotlightRgb || "245, 199, 36"
              }, 0.24), transparent 70%)`
            : undefined,
        }}
        className="group relative z-10 rounded-[24px] bg-[#17362a] border border-[#F5C724]/20 hover:border-[#F5C724]/80 p-2.5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-2 shadow-[0_16px_36px_-14px_rgba(0,0,0,0.65)] cursor-pointer overflow-hidden"
      >
        <div>
          {/* 1. Framed Photo Area + Top-Left Pill Badge */}
          <div className="relative">
            <div className="relative h-48 xl:h-52 w-full rounded-[18px] bg-[#0e221a] overflow-hidden border border-white/10">
              {service.imageUrl ? (
                <img
                  src={encodeURI(service.imageUrl)}
                  alt={service.title}
                  onError={handleImageError}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-[#122B21] to-[#081116] flex items-center justify-center">
                  <BannerIcon className="h-10 w-10 text-[#F5C724]/40" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b1c15]/45 via-transparent to-black/10" />

              <span className="absolute top-2 left-2 rounded-xl bg-[#122B21]/90 backdrop-blur-md border border-[#F5C724]/40 px-2.5 py-1 text-[11px] font-extrabold tracking-tight text-[#F5C724] shadow-md transition-transform duration-300 group-hover:scale-105">
                {service.topBadge}
              </span>
            </div>

            {/* 2. Overlapping Gold Accent Strip */}
            <div className="relative z-10 -mt-3.5 mx-1.5 rounded-lg bg-gradient-to-r from-[#F5C724] via-[#f8d347] to-[#e5b516] px-2.5 py-1.5 text-[#122B21] shadow-[0_6px_14px_rgba(0,0,0,0.35)] flex items-center gap-1.5 overflow-hidden">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
              <BannerIcon className="h-3 w-3 shrink-0 stroke-[2.3]" />
              <span className="truncate text-[10px] font-bold tracking-tight">
                {service.bannerText}
              </span>
            </div>
          </div>

          {/* 3. Title + Inline Action Link Row */}
          <div className="mt-3.5 px-1 flex items-center justify-between gap-1.5">
            <h3 className="text-sm xl:text-base font-extrabold tracking-tight text-[#F4F6F5] group-hover:text-[#F5C724] transition-colors truncate">
              {service.title}
            </h3>

            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#F5C724] group-hover:text-[#ffe066] transition-colors shrink-0">
              <span>{service.actionLabel || "Book"}</span>
              <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </div>

          {/* 4. Divider */}
          <div className="my-2.5 mx-1 h-px bg-white/10" />
        </div>

        {/* 5. Four Compact Feature Tiles */}
        <div className="grid grid-cols-4 gap-1">
          {(service.features || []).slice(0, 4).map((feat) => {
            const FeatIcon = ICON_MAP[feat.icon] || Sparkles;
            return (
              <div
                key={feat.label}
                className="group/tile rounded-xl bg-[#122B21]/85 hover:bg-[#122B21] border border-white/10 hover:border-[#F5C724]/55 py-1.5 px-0.5 flex flex-col items-center justify-center text-center transition-all duration-200 hover:-translate-y-0.5"
              >
                <FeatIcon className="h-3.5 w-3.5 text-[#F5C724]/85 group-hover/tile:text-[#F5C724] group-hover/tile:scale-110 transition-transform duration-200 stroke-[1.9]" />
                <span className="mt-1 w-full truncate text-[9px] font-medium text-[#d4e0da] group-hover/tile:text-[#F4F6F5]">
                  {feat.label}
                </span>
              </div>
            );
          })}
        </div>
      </Link>
    </motion.div>
  );
}

export default function ServicesSection({
  data,
  loading,
}: {
  data?: ServicesCmsData;
  loading: boolean;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 0.94", "start 0.25"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 22,
    mass: 0.7,
  });

  const visibleItems = (data?.items || []).filter((item) => item.isVisible !== false);

  return (
    <section
      ref={sectionRef}
      id="services"
      aria-label="Porunai Club Services"
      className="relative w-full bg-[#122B21] text-[#F4F6F5] py-20 sm:py-28 px-4 sm:px-8 border-t border-[#F5C724]/15 overflow-x-clip"
    >
      <div className="mx-auto max-w-7xl space-y-12 sm:space-y-16">
        <div>
          <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-[#F4F6F5]">
            {data?.heading || "Curated Spaces, Crafted For You"}
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 py-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-80 rounded-[24px] border border-[#F5C724]/15 bg-[#17362a]/70 animate-pulse"
              />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-[#081116]/70 p-10 text-center text-sm text-[#B5C7BF]">
            No active services configured in Super Admin yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 items-center py-6">
            {visibleItems.map((service, idx) => (
              <ScrollServiceCard
                key={service.id}
                service={service}
                index={idx}
                total={visibleItems.length}
                progress={smoothProgress}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
