"use client";

import React, { useRef, useState } from "react";
import {
  ArrowRight,
  Sparkles,
  Sun,
  Trophy,
  Users,
  ShieldCheck,
  Waves,
  Droplets,
  Award,
  Wifi,
  Zap,
  Headphones,
  Armchair,
  CalendarCheck,
  Music,
  Utensils,
  Coffee,
  Flame,
  Leaf,
  HeartPulse,
  type LucideIcon,
} from "lucide-react";
import { handleImageError } from "@/lib/imageFallback";

interface MiniFeature {
  label: string;
  icon: LucideIcon;
}

interface ClubServiceCard {
  id: string;
  title: string;
  topBadge: string;
  bannerText: string;
  bannerIcon: LucideIcon;
  actionLabel: string;
  image: string;
  mascot: string;
  hoverTiltClass: string;
  staggerClass: string;
  spotlightRgb: string;
  features: [MiniFeature, MiniFeature, MiniFeature, MiniFeature];
}

const CLUB_SERVICES: ClubServiceCard[] = [
  {
    id: "fifa-turf",
    title: "FIFA Turf",
    topBadge: "5s & 7s",
    bannerText: "5 AM – 11 PM · 0% Fee",
    bannerIcon: Sun,
    actionLabel: "Book",
    image: "/images/TURF.jpg",
    mascot: "/images/turf mascot.png",
    hoverTiltClass: "-translate-y-2.5 scale-105 -rotate-3",
    staggerClass: "lg:translate-y-7",
    spotlightRgb: "245, 199, 36",
    features: [
      { label: "FIFA", icon: Trophy },
      { label: "Floodlit", icon: Sun },
      { label: "Split", icon: Users },
      { label: "0% Fee", icon: ShieldCheck },
    ],
  },
  {
    id: "saltwater-pool",
    title: "Saltwater Pool",
    topBadge: "36m",
    bannerText: "Salt Lanes · 6 AM – 9 PM",
    bannerIcon: Waves,
    actionLabel: "Book",
    image: "/images/swiiming pool.jpg",
    mascot: "/images/mascot-swim.webp",
    hoverTiltClass: "-translate-y-2.5 scale-105 rotate-3",
    staggerClass: "lg:-translate-y-4",
    spotlightRgb: "74, 222, 128",
    features: [
      { label: "Salt", icon: Droplets },
      { label: "36m", icon: Waves },
      { label: "Coach", icon: Award },
      { label: "Clean", icon: Sparkles },
    ],
  },
  {
    id: "refuel-cafe",
    title: "Refuel Cafe",
    topBadge: "Fresh",
    bannerText: "6:30 AM – 10:30 PM",
    bannerIcon: Coffee,
    actionLabel: "Visit",
    image: "/images/cafe.jpg",
    mascot: "/images/mascot-cafe.webp",
    hoverTiltClass: "-translate-y-2.5 scale-105 -rotate-2",
    staggerClass: "lg:translate-y-7",
    spotlightRgb: "245, 199, 36",
    features: [
      { label: "Coffee", icon: Coffee },
      { label: "Protein", icon: Flame },
      { label: "Organic", icon: Leaf },
      { label: "Refuel", icon: HeartPulse },
    ],
  },
  {
    id: "co-working",
    title: "Co-Working",
    topBadge: "1Gbps",
    bannerText: "Pods · 8 AM – 10 PM",
    bannerIcon: Wifi,
    actionLabel: "Book",
    image: "/images/co working space.jpg",
    mascot: "/images/mascot-cowork.webp",
    hoverTiltClass: "-translate-y-2.5 scale-105 rotate-2",
    staggerClass: "lg:-translate-y-4",
    spotlightRgb: "74, 222, 128",
    features: [
      { label: "1Gbps", icon: Wifi },
      { label: "UPS", icon: Zap },
      { label: "Pods", icon: Headphones },
      { label: "Ergo", icon: Armchair },
    ],
  },
  {
    id: "mini-banquet",
    title: "Mini Banquet",
    topBadge: "180 Cap",
    bannerText: "Events & Team Offsites",
    bannerIcon: CalendarCheck,
    actionLabel: "Enquire",
    image: "/images/Banqurt hall.jpg",
    mascot: "/images/mascot-banquethall.webp",
    hoverTiltClass: "-translate-y-2.5 scale-105 -rotate-3",
    staggerClass: "lg:translate-y-7",
    spotlightRgb: "245, 199, 36",
    features: [
      { label: "180 Cap", icon: Users },
      { label: "Audio", icon: Music },
      { label: "Dining", icon: Utensils },
      { label: "Custom", icon: CalendarCheck },
    ],
  },
];

interface SpotlightServiceCardProps {
  service: ClubServiceCard;
  onOpenBooking?: (facilityLabel?: string) => void;
}

function SpotlightServiceCard({
  service,
  onOpenBooking,
}: SpotlightServiceCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ x: 50, y: 50 });
  const [active, setActive] = useState(false);

  const BannerIcon = service.bannerIcon;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      className={`relative transition-transform duration-300 ${service.staggerClass} pt-24 xl:pt-28`}
    >
      {/* Static Standalone Mascot — Reacts Only When Hovered Over This Specific Card */}
      <img
        src={encodeURI(service.mascot)}
        alt=""
        aria-hidden="true"
        style={{ transformOrigin: "bottom center" }}
        className={`pointer-events-none absolute -top-2 right-0 z-20 h-36 w-36 xl:h-40 xl:w-40 object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.72)] transition-transform duration-300 ease-out ${
          active ? service.hoverTiltClass : "translate-y-0 scale-100 rotate-0"
        }`}
      />

      {/* Main Card Surface */}
      <div
        ref={cardRef}
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
        onPointerMove={handlePointerMove}
        onClick={() => onOpenBooking?.(service.title)}
        style={{
          backgroundImage: active
            ? `radial-gradient(240px circle at ${coords.x}px ${coords.y}px, rgba(${service.spotlightRgb}, 0.24), transparent 70%)`
            : undefined,
        }}
        className="group relative z-10 rounded-[24px] bg-[#17362a] border border-[#F5C724]/20 hover:border-[#F5C724]/80 p-2.5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1.5 shadow-[0_16px_36px_-14px_rgba(0,0,0,0.65)] cursor-pointer overflow-hidden"
      >
        <div>
          {/* 1. Framed Photo + Top-Left Pill Badge */}
          <div className="relative">
            <div className="relative h-48 xl:h-52 w-full rounded-[18px] bg-[#122B21] overflow-hidden border border-white/10">
              <img
                src={encodeURI(service.image)}
                alt={service.title}
                onError={handleImageError}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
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

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenBooking?.(service.title);
              }}
              className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#F5C724] hover:text-[#ffe066] transition-colors cursor-pointer shrink-0"
            >
              <span>{service.actionLabel}</span>
              <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>

          {/* 4. Divider */}
          <div className="my-2.5 mx-1 h-px bg-white/10" />
        </div>

        {/* 5. Four Compact Feature Tiles */}
        <div className="grid grid-cols-4 gap-1">
          {service.features.map((feat) => {
            const FeatIcon = feat.icon;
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
      </div>
    </div>
  );
}

interface MascotServicesSectionProps {
  onOpenBooking?: (facilityLabel?: string) => void;
}

export default function MascotServicesSection({
  onOpenBooking,
}: MascotServicesSectionProps) {
  return (
    <section
      id="services"
      aria-label="Porunai Club Services"
      className="relative w-full bg-[#122B21] text-[#F4F6F5] py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#F5C724]/15"
    >
      <div className="mx-auto max-w-[1440px]">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-12">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C724]/35 bg-[#17362a] px-3.5 py-1 text-xs font-semibold text-[#F5C724] mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Five Club Services</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-[#F4F6F5]">
              Our <span className="text-[#F5C724]">Signature Spaces</span>
            </h2>
          </div>

          <p className="max-w-md text-xs sm:text-sm leading-relaxed text-[#b5c7bf]">
            Move your cursor across any card to catch the spotlight glow and
            book directly with zero middleman fees.
          </p>
        </div>

        {/* All 5 Services in One Single Row with Static Mascots & Hover Micro-Interaction */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 items-center py-4">
          {CLUB_SERVICES.map((service) => (
            <SpotlightServiceCard
              key={service.id}
              service={service}
              onOpenBooking={onOpenBooking}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
