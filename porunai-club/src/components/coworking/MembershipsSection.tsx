"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, X } from "lucide-react";
import EditorialHeading from "./EditorialHeading";
import { MembershipsData, MembershipTier } from "./coworkingTypes";
import { useToast } from "@/components/ui/ToastContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

interface MembershipsSectionProps {
  data: MembershipsData | null;
  loading: boolean;
  onBookPlan: (tier: MembershipTier) => void;
}

type MaterialPreset = "PEARL_WHITE" | "METALLIC_GOLD" | "POLISHED_GREEN" | "FROSTED_GREEN";

function inferMaterialPreset(tier: MembershipTier): MaterialPreset {
  const raw = tier.cardPreset;
  if (raw === "PEARL_WHITE" || raw === "flexi") return "PEARL_WHITE";
  if (raw === "METALLIC_GOLD" || raw === "dedicated") return "METALLIC_GOLD";
  if (raw === "POLISHED_GREEN" || raw === "executive") return "POLISHED_GREEN";
  if (raw === "FROSTED_GREEN" || raw === "virtual") return "FROSTED_GREEN";

  const key = `${tier.id} ${tier.name}`.toLowerCase();
  if (key.includes("flex") || key.includes("day")) return "PEARL_WHITE";
  if (key.includes("prime") || key.includes("dedicated")) return "METALLIC_GOLD";
  if (key.includes("elite") || key.includes("executive") || key.includes("suite")) {
    return "POLISHED_GREEN";
  }
  return "FROSTED_GREEN";
}

function getMembershipIdentity(tier: MembershipTier): { displayName: string; category: string } {
  const key = `${tier.id} ${tier.name}`.toLowerCase();
  if (key.includes("flex") || key.includes("day")) {
    return {
      displayName: tier.name === "Executive Day Pass" || tier.name === "Flexi Day Pass" ? "PORUNAI FLEX" : tier.name,
      category: tier.categoryLabel || "(Day Pass)",
    };
  }
  if (key.includes("prime") || key.includes("dedicated")) {
    return {
      displayName: tier.name === "Dedicated Monthly Desk" || tier.name === "Dedicated Desk" ? "PORUNAI PRIME" : tier.name,
      category: tier.categoryLabel || "(Dedicated Desk)",
    };
  }
  if (key.includes("elite") || key.includes("executive") || key.includes("suite")) {
    return {
      displayName: tier.name === "Private Executive Suite" || tier.name === "Executive Suite" ? "PORUNAI ELITE" : tier.name,
      category: tier.categoryLabel || "(Private Office)",
    };
  }
  if (key.includes("axis") || key.includes("virtual")) {
    return {
      displayName: tier.name === "Virtual Office Plan" || tier.name === "Virtual Office" ? "PORUNAI AXIS" : tier.name,
      category: tier.categoryLabel || "(Virtual Office)",
    };
  }
  return {
    displayName: tier.name,
    category: tier.categoryLabel || "",
  };
}

function formatCycleSuffix(cycle: string): string {
  const c = cycle.toLowerCase();
  if (c.includes("day")) return "/ day";
  if (c.includes("week")) return "/ week";
  if (c.includes("quarter")) return "/ quarter";
  if (c.includes("annual") || c.includes("year")) return "/ year";
  return "/ month";
}

export default function MembershipsSection({
  data,
  loading,
  onBookPlan,
}: MembershipsSectionProps) {
  const { showToast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);

  const activeTiers = useMemo(
    () =>
      (data?.tiers || [])
        .filter((t) => t.isActive !== false)
        .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0)),
    [data]
  );

  const hasClubTiers = useMemo(
    () => activeTiers.some((t) => t.membershipGroup === "club") || Boolean(data?.enableClubCombinations),
    [activeTiers, data?.enableClubCombinations]
  );

  const [groupFilter, setGroupFilter] = useState<"workspace" | "club">("workspace");
  const filteredTiers = useMemo(() => {
    if (!hasClubTiers) return activeTiers;
    const matched = activeTiers.filter((t) => (t.membershipGroup || "workspace") === groupFilter);
    return matched.length > 0 ? matched : activeTiers;
  }, [activeTiers, hasClubTiers, groupFilter]);

  const [selectedTierId, setSelectedTierId] = useState<string>("");
  const selectedTier = useMemo(() => {
    return filteredTiers.find((t) => t.id === selectedTierId) || filteredTiers[0] || null;
  }, [filteredTiers, selectedTierId]);

  const availableCyclesForTier = useMemo(() => {
    if (!selectedTier) return [];
    const configuredOrder = data?.cycles?.length
      ? data.cycles
      : ["Day Pass", "Daily", "Weekly", "Monthly", "Quarterly", "Annual"];
    const tierPriceKeys = Object.entries(selectedTier.prices || {})
      .filter(([, val]) => Number(val) > 0)
      .map(([k]) => k);

    const ordered = configuredOrder.filter((c) => tierPriceKeys.includes(c));
    for (const k of tierPriceKeys) {
      if (!ordered.includes(k)) ordered.push(k);
    }
    return ordered;
  }, [selectedTier, data?.cycles]);

  const [selectedCycle, setSelectedCycle] = useState<string>("");
  const activeCycle = useMemo(() => {
    if (availableCyclesForTier.length === 0) return "";
    return availableCyclesForTier.includes(selectedCycle)
      ? selectedCycle
      : availableCyclesForTier[0];
  }, [availableCyclesForTier, selectedCycle]);

  const [tilt, setTilt] = useState<{ rx: number; ry: number; mx: number; my: number; hovering: boolean }>({
    rx: 0,
    ry: 0,
    mx: 50,
    my: 50,
    hovering: false,
  });

  const [enquiryTier, setEnquiryTier] = useState<MembershipTier | null>(null);
  const [fullName, setFullName] = useState("");
  const [contact, setContact] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: Number((-(py - 0.5) * 5.5).toFixed(2)),
      ry: Number(((px - 0.5) * 5.5).toFixed(2)),
      mx: Number((px * 100).toFixed(1)),
      my: Number((py * 100).toFixed(1)),
      hovering: true,
    });
  };

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim() || !enquiryTier) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/coworking/enquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: contact.trim(),
          contact_type: contact.includes("@") ? "email" : "whatsapp",
          full_name: fullName.trim(),
          plan_slug: enquiryTier.id,
          notes: `${activeCycle || "Enquiry"} · ${notes.trim()}`,
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        showToast(out.error || "Unable to submit enquiry.", "error");
        return;
      }
      const iden = getMembershipIdentity(enquiryTier);
      showToast(
        `Enquiry received for ${iden.displayName}. Our concierge will reach out shortly.`,
        "success"
      );
      setEnquiryTier(null);
      setFullName("");
      setContact("");
      setNotes("");
    } catch {
      showToast("Network error while submitting enquiry.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <section className="bg-[#0B1B14] py-20 px-4 sm:px-8 border-t border-white/10">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse">
          <div className="lg:col-span-5 h-72 rounded-3xl bg-white/10" />
          <div className="lg:col-span-7 h-96 rounded-3xl bg-white/5" />
        </div>
      </section>
    );
  }

  if (!data || !selectedTier) {
    return null;
  }

  const preset = inferMaterialPreset(selectedTier);
  const selectedIdentity = getMembershipIdentity(selectedTier);
  const shineEnabled = selectedTier.shineEnabled !== false;
  const activePrice = activeCycle ? Number(selectedTier.prices?.[activeCycle] ?? 0) : 0;
  const hasValidPrice = activePrice > 0;
  const effectiveActionType =
    hasValidPrice && selectedTier.actionType === "BOOK_SLOT" ? "BOOK_SLOT" : "ENQUIRY";

  // 4 Controlled Porunai Material Finishes (Strictly Forest Green, Golden Yellow, White)
  const passStyles: Record<
    MaterialPreset,
    {
      container: string;
      backGlow: string;
      title: string;
      subtitle: string;
      accent: string;
      chip: string;
      pattern: string;
      shineGradient: string;
      glintColor: string;
    }
  > = {
    PEARL_WHITE: {
      container:
        "bg-gradient-to-br from-white via-[#F6F8F7] to-[#EAEFED] text-[#122B21] border-[#F5C724]/80 shadow-[0_28px_60px_rgba(7,19,14,0.55)]",
      backGlow: "bg-white/25",
      title: "text-[#122B21]",
      subtitle: "text-[#122B21]/75",
      accent: "text-[#122B21] bg-[#F5C724]",
      chip: "border-[#122B21]/15 bg-[#122B21]/5 text-[#122B21]",
      pattern: "border-[#F5C724]/45",
      shineGradient:
        "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.65) 48%, rgba(245,199,36,0.22) 54%, transparent 78%)",
      glintColor: "#F5C724",
    },
    METALLIC_GOLD: {
      container:
        "bg-gradient-to-br from-[#FED93C] via-[#F5C724] to-[#D9AA18] text-[#122B21] border-white/60 shadow-[0_28px_60px_rgba(7,19,14,0.6)]",
      backGlow: "bg-[#F5C724]/25",
      title: "text-[#122B21]",
      subtitle: "text-[#122B21]/80",
      accent: "text-[#F5C724] bg-[#122B21]",
      chip: "border-[#122B21]/20 bg-[#122B21]/10 text-[#122B21]",
      pattern: "border-[#122B21]/20",
      shineGradient:
        "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.42) 48%, rgba(255,255,255,0.16) 56%, transparent 78%)",
      glintColor: "#FFFFFF",
    },
    POLISHED_GREEN: {
      container:
        "bg-gradient-to-br from-[#17362A] via-[#122B21] to-[#0B1B14] text-white border-[#F5C724]/85 shadow-[0_32px_70px_rgba(7,19,14,0.7)]",
      backGlow: "bg-[#17362A]/65",
      title: "text-[#F5C724]",
      subtitle: "text-white/80",
      accent: "text-[#122B21] bg-[#F5C724]",
      chip: "border-[#F5C724]/35 bg-[#0B1B14]/80 text-[#F5C724]",
      pattern: "border-[#F5C724]/30",
      shineGradient:
        "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.14) 48%, rgba(245,199,36,0.16) 54%, transparent 78%)",
      glintColor: "#F5C724",
    },
    FROSTED_GREEN: {
      container:
        "bg-[#122B21]/72 backdrop-blur-xl text-white border-white/30 shadow-[0_24px_60px_rgba(7,19,14,0.55)]",
      backGlow: "bg-white/15",
      title: "text-white",
      subtitle: "text-white/80",
      accent: "text-[#122B21] bg-[#F5C724]",
      chip: "border-white/20 bg-white/10 text-white",
      pattern: "border-white/20",
      shineGradient:
        "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.18) 50%, transparent 78%)",
      glintColor: "#FFFFFF",
    },
  };

  const style = passStyles[preset];

  return (
    <section
      id="coworking-memberships"
      aria-label="Coworking Memberships and Plans"
      className="bg-[#0B1B14] text-white py-20 sm:py-28 px-4 sm:px-8 border-t border-white/10"
    >
      <div className="mx-auto max-w-7xl space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <EditorialHeading
            prefix={data.heading || "A Plan That"}
            highlight={data.headingHighlight || "Works For You."}
            subtitle={
              data.subheading ||
              "Choose the flexibility you need and the space that works best for you."
            }
          />

          {hasClubTiers ? (
            <div
              role="tablist"
              aria-label="Membership Type"
              className="inline-flex items-center rounded-full border border-white/15 bg-[#122B21] p-1 self-start lg:self-end"
            >
              {(
                [
                  ["workspace", "Workspace Membership"],
                  ["club", "Club Membership"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={groupFilter === key}
                  onClick={() => setGroupFilter(key)}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    groupFilter === key
                      ? "bg-[#F5C724] text-[#122B21]"
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* MOBILE PLAN SWITCHER (< lg): Tap any plan and immediately see the Digital Pass below update */}
        <div className="lg:hidden grid grid-cols-2 gap-2">
          {filteredTiers.map((tier) => {
            const isSelected = tier.id === selectedTier.id;
            const iden = getMembershipIdentity(tier);
            return (
              <button
                key={`mob-tab-${tier.id}`}
                type="button"
                onClick={() => setSelectedTierId(tier.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                  isSelected
                    ? "border-[#F5C724] bg-[#F5C724] text-[#122B21]"
                    : "border-white/15 bg-[#122B21] text-white hover:border-white/30"
                }`}
              >
                <p className="text-xs font-extrabold truncate">{iden.displayName}</p>
                <p
                  className={`text-[10px] font-medium truncate ${
                    isSelected ? "text-[#122B21]/80" : "text-white/65"
                  }`}
                >
                  {iden.category.replace(/[()]/g, "")}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
          {/* LEFT: Interactive Reflective Digital Membership Pass */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4 sm:space-y-5">
            <div className="relative">
              {/* Restrained Edge-Hugging Background Illumination */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-1.5 rounded-[28px] blur-xl opacity-55 transition-colors duration-500 ${style.backGlow}`}
              />

              <div
                ref={cardRef}
                onPointerMove={handleCardPointerMove}
                onPointerLeave={() =>
                  setTilt({ rx: 0, ry: 0, mx: 50, my: 50, hovering: false })
                }
                style={{
                  transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transition: tilt.hovering
                    ? "transform 160ms ease-out"
                    : "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border p-4 sm:p-8 aspect-[1.58/1] flex flex-col justify-between transition-colors duration-500 ${style.container}`}
              >
                {/* Layer 2: Subtle Brand Architectural Pattern */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full border ${style.pattern}`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-6 -top-6 h-32 w-32 rounded-full border ${style.pattern}`}
                />

                {/* Layer 3: Moving Diagonal Metallic Shine */}
                {shineEnabled ? (
                  <div
                    aria-hidden="true"
                    style={{ background: style.shineGradient }}
                    className="porunai-shine-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-2/3"
                  />
                ) : null}

                {/* Layer 4: Pointer-Following Specular Reflection */}
                {tilt.hovering ? (
                  <div
                    aria-hidden="true"
                    style={{
                      background: `radial-gradient(circle 220px at ${tilt.mx}% ${tilt.my}%, rgba(255,255,255,0.2), transparent 70%)`,
                    }}
                    className="pointer-events-none absolute inset-0"
                  />
                ) : null}

                {/* Layer 5: Controlled 4-Point Corner Glint */}
                {shineEnabled ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="porunai-glint-star pointer-events-none absolute top-4 right-5 h-4 w-4"
                  >
                    <path
                      d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 24 L9.8 14.2 L0 12 L9.8 9.8 Z"
                      fill={style.glintColor}
                    />
                  </svg>
                ) : null}

                {/* Layer 6: Original Logo + Readable Membership Identity */}
                <div className="relative z-10 flex items-start justify-between gap-2 sm:gap-4">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <img
                      src="/images/porunai-logo-en.png"
                      alt="Porunai Sports and Recreation Club"
                      className="h-8 sm:h-10 w-auto object-contain rounded-lg bg-[#122B21]/90 p-1 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider opacity-80 truncate">
                        Porunai Co-Work
                      </p>
                      <p className="text-[11px] sm:text-xs font-semibold opacity-95 truncate">
                        {selectedIdentity.category.replace(/[()]/g, "") || "Workspace Pass"}
                      </p>
                    </div>
                  </div>

                  {activeCycle ? (
                    <span
                      className={`rounded-full px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-extrabold shrink-0 ${style.accent}`}
                    >
                      {activeCycle}
                    </span>
                  ) : null}
                </div>

                <div className="relative z-10 flex items-end justify-between gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <h3
                      className={`font-extrabold tracking-tight truncate ${
                        preset === "POLISHED_GREEN"
                          ? "text-lg sm:text-3xl"
                          : "text-base sm:text-2xl"
                      } ${style.title}`}
                    >
                      {selectedIdentity.displayName}
                    </h3>
                    <p className={`text-[11px] sm:text-sm mt-0.5 sm:mt-1 line-clamp-1 ${style.subtitle}`}>
                      {selectedTier.subtitle}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    {hasValidPrice ? (
                      <>
                        <p className="text-lg sm:text-2xl font-extrabold tabular-nums">
                          ₹{activePrice.toLocaleString("en-IN")}
                        </p>
                        <p className={`text-[10px] sm:text-[11px] font-medium ${style.subtitle}`}>
                          {formatCycleSuffix(activeCycle)}
                        </p>
                      </>
                    ) : (
                      <span
                        className={`inline-block rounded-full border px-2.5 py-1 text-[11px] font-bold ${style.chip}`}
                      >
                        Custom Quote
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Selected Plan Benefits & Tax Summary */}
            <div className="rounded-2xl border border-white/12 bg-[#122B21]/85 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#F5C724]">
                  Included with {selectedIdentity.displayName}
                </h4>
                {selectedTier.taxNote ? (
                  <span className="text-xs text-white/70">{selectedTier.taxNote}</span>
                ) : null}
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(selectedTier.perks || []).map((perk, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-white/85">
                    <CheckCircle2 className="h-4 w-4 text-[#F5C724] shrink-0 mt-0.5" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-white/70 space-y-0.5">
                  {selectedTier.eligibility ? <p>Eligibility: {selectedTier.eligibility}</p> : null}
                  {selectedTier.availabilityNote ? <p>{selectedTier.availabilityNote}</p> : null}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (effectiveActionType === "BOOK_SLOT") {
                      onBookPlan(selectedTier);
                    } else {
                      setEnquiryTier(selectedTier);
                    }
                  }}
                  className="group inline-flex items-center gap-2 rounded-full bg-[#F5C724] px-6 py-3 text-sm font-extrabold text-[#122B21] transition-all hover:-translate-y-0.5 hover:bg-[#FED93C] active:scale-[0.98] cursor-pointer"
                >
                  <span>
                    {hasValidPrice
                      ? selectedTier.ctaLabel || "Select Plan"
                      : "Enquire for Pricing"}
                  </span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Selectable Plans & Valid Billing Cycles (Desktop list; mobile uses compact switcher above) */}
          <div className="lg:col-span-7 space-y-5">
            {availableCyclesForTier.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/70">
                  Billing Cycle
                </span>
                <div
                  role="tablist"
                  aria-label="Billing Cycle"
                  className="inline-flex flex-wrap items-center rounded-full border border-white/15 bg-[#122B21] p-1"
                >
                  {availableCyclesForTier.map((cycle) => {
                    const active = cycle === activeCycle;
                    return (
                      <button
                        key={cycle}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedCycle(cycle)}
                        className={`rounded-full px-3.5 sm:px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#F5C724] text-[#122B21]"
                            : "text-white/80 hover:text-white"
                        }`}
                      >
                        {cycle}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="hidden lg:block space-y-3.5">
              {filteredTiers.map((tier) => {
                const isSelected = tier.id === selectedTier.id;
                const iden = getMembershipIdentity(tier);
                const tierCycles = Object.entries(tier.prices || {}).filter(([, v]) => Number(v) > 0);
                const matchedPrice =
                  activeCycle && Number(tier.prices?.[activeCycle] ?? 0) > 0
                    ? { cycle: activeCycle, price: Number(tier.prices[activeCycle]) }
                    : tierCycles[0]
                    ? { cycle: tierCycles[0][0], price: Number(tierCycles[0][1]) }
                    : null;

                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedTierId(tier.id)}
                    className={`w-full text-left rounded-2xl border p-5 sm:p-6 transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? "border-[#F5C724] bg-[#17362A] shadow-[0_18px_40px_rgba(7,19,14,0.45)]"
                        : "border-white/12 bg-[#122B21]/75 hover:border-white/30 hover:bg-[#122B21]"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg sm:text-xl font-bold text-white">
                            {iden.displayName}
                          </h3>
                          {iden.category ? (
                            <span className="text-xs font-semibold text-[#F5C724]">
                              {iden.category}
                            </span>
                          ) : null}
                          {tier.highlighted ? (
                            <span className="rounded-full bg-[#F5C724]/15 border border-[#F5C724]/45 px-2.5 py-0.5 text-[11px] font-bold text-[#F5C724]">
                              Popular
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs sm:text-sm text-white/75">{tier.subtitle}</p>
                        <div className="flex flex-wrap gap-1.5 pt-2">
                          {tierCycles.map(([c]) => (
                            <span
                              key={c}
                              className="rounded-full border border-white/12 bg-[#0B1B14]/65 px-2.5 py-0.5 text-[11px] font-medium text-white/80"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="sm:text-right shrink-0">
                        {matchedPrice ? (
                          <>
                            <p className="text-2xl font-extrabold text-[#F5C724] tabular-nums">
                              ₹{matchedPrice.price.toLocaleString("en-IN")}
                            </p>
                            <p className="text-xs text-white/70">
                              {formatCycleSuffix(matchedPrice.cycle)}
                            </p>
                          </>
                        ) : (
                          <span className="inline-block rounded-full border border-[#F5C724]/45 px-3 py-1 text-xs font-bold text-[#F5C724]">
                            Enquire
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Membership Enquiry Modal */}
      {enquiryTier ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Enquire for ${getMembershipIdentity(enquiryTier).displayName}`}
          onClick={() => setEnquiryTier(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1B14]/85 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#F5C724]/45 bg-[#122B21] p-6 text-white shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold">
                  {getMembershipIdentity(enquiryTier).displayName}
                </h3>
                <p className="text-xs text-white/75 mt-0.5">
                  Share your contact details for pricing and availability.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnquiryTier(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitEnquiry} className="space-y-3">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your Full Name"
                required
                className="w-full rounded-xl border border-white/15 bg-[#0B1B14] px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-[#F5C724] focus:outline-none"
              />
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="WhatsApp Number or Email"
                required
                className="w-full rounded-xl border border-white/15 bg-[#0B1B14] px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-[#F5C724] focus:outline-none"
              />
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Team size, preferred move-in date, or requirements"
                className="w-full rounded-xl border border-white/15 bg-[#0B1B14] px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-[#F5C724] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#F5C724] py-3 text-sm font-extrabold text-[#122B21] hover:bg-[#FED93C] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>Submit Enquiry</span>
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
