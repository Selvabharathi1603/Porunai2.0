"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Camera, CheckCircle2, Loader2, MapPin, MessageCircle, Play } from "lucide-react";
import { FooterCmsData } from "@/types/homeCms";
import { useToast } from "@/components/ui/ToastContext";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const DEFAULT_FOOTER: FooterCmsData = {
  tagline: "நம்ம நெல்லை, நம்ம கெத்து — Play. Work. Celebrate. Unwind.",
  hoursLocationText: "Open Daily 5:30 AM – 11:00 PM · Porunai Riverfront, Tirunelveli",
  wordmark: "Porunai",
  ctaLabel: "Book Your Visit",
  ctaHref: "/turf#book-slots",
  inputPlaceholder: "WhatsApp number or email",
  noSpamCaption: "Instant match alerts & club updates. Zero spam, ever.",
  columns: [
    {
      title: "Arenas",
      links: [
        { label: "FIFA Turf & Cricket", href: "/turf" },
        { label: "Saltwater Pool", href: "/pool" },
        { label: "Tech Co-Work", href: "/coworking" },
        { label: "Grand Banquet", href: "/banquet" },
        { label: "Club Cafe", href: "/cafe" },
      ],
    },
    {
      title: "Club",
      links: [
        { label: "Memberships", href: "/membership" },
        { label: "All-Access Passes", href: "/passes" },
        { label: "My Bookings", href: "/my-bookings" },
        { label: "About Us", href: "/about" },
      ],
    },
    {
      title: "Policies & Legal",
      links: [
        { label: "Club Etiquette & Safety", href: "/about#safety" },
        { label: "Cancellation & Refund", href: "/about#refunds" },
        { label: "Privacy Policy", href: "/about#privacy" },
      ],
    },
  ],
  socialLinks: [
    { label: "Instagram", href: "https://instagram.com", platform: "instagram" },
    { label: "YouTube", href: "https://youtube.com", platform: "youtube" },
    { label: "WhatsApp", href: "https://wa.me/916381406998", platform: "whatsapp" },
    { label: "Google Maps", href: "https://maps.google.com", platform: "maps" },
  ],
};

export default function ClubFooter() {
  const pathname = usePathname();
  const isBanquet = pathname === "/banquet" || pathname === "/banquet-hall";
  const { showToast } = useToast();
  const [footer, setFooter] = useState<FooterCmsData>(DEFAULT_FOOTER);
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribedMsg, setSubscribedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/cms/global`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.sections?.footer) {
          setFooter({ ...DEFAULT_FOOTER, ...data.sections.footer });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim() || submitting) return;
    setErrorMsg(null);
    setSubscribedMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/club-updates/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact: contact.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Unable to subscribe.";
        setErrorMsg(msg);
        showToast(msg, "error");
        setSubmitting(false);
        return;
      }
      setSubscribedMsg("You're on the Porunai match alerts list!");
      showToast("Subscribed to Club Updates & Match Alerts!");
      setContact("");
    } catch {
      setErrorMsg("Unable to reach server.");
      showToast("Unable to reach server.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="relative bg-[#122B21] text-[#F4F6F5] border-t border-white/10">
      <div className="bg-[#122B21] py-8 sm:py-12 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Left Original Transparent Porunai Logo + Tagline */}
            <div className="md:col-span-4 space-y-4">
              <Link href="/" className="inline-block" aria-label="Porunai Sports & Recreation Club">
                <img
                  src="/images/porunai-logo-en.png"
                  alt="Porunai Sports and Recreation Club"
                  className="w-[125px] sm:w-[160px] h-auto object-contain"
                />
              </Link>
              <p className="text-sm text-[#F7F4EB]/90 max-w-xs leading-relaxed font-medium">
                {footer.tagline}
              </p>
            </div>

            {/* 3 PostgreSQL Link Columns */}
            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-6">
              {(footer.columns || []).map((col) => (
                <div key={col.title} className="space-y-3">
                  <h3 className="text-xs font-bold text-[#F5C724]">{col.title}</h3>
                  <ul className="space-y-2 text-xs text-[#F7F4EB]/80">
                    {(col.links || []).map((lnk) => (
                      <li key={lnk.label}>
                        <Link
                          href={lnk.href}
                          className="hover:text-[#F5C724] transition-colors"
                        >
                          {lnk.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Oversized Notched Bottom Card (Warm Ivory #F7F4EB) */}
          <div className="relative">
            {/* Operating hours/location positioned along stepped notch edge */}
            <div className="hidden lg:flex justify-end pr-6 pb-2 text-[11px] font-semibold text-[#F7F4EB]/85">
              {footer.hoursLocationText}
            </div>

            <div className="relative rounded-[28px] bg-[#F7F4EB] text-[#122B21] p-6 sm:p-10 shadow-2xl overflow-hidden">
              {/* Top Row: Oversized Porunai Wordmark + Gold CTA */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-[#122B21]/12">
                <div className="flex items-start gap-1">
                  <span className="text-4xl sm:text-6xl font-black tracking-tight text-[#122B21]">
                    {footer.wordmark || "Porunai"}
                  </span>
                  <span className="text-xs font-extrabold text-[#122B21] mt-1">™</span>
                </div>

                <Link
                  href={footer.ctaHref || "/turf#book-slots"}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F5C724] hover:bg-[#ffd644] px-6 py-3 text-xs sm:text-sm font-bold text-[#081116] shadow-md transition"
                >
                  <span>{footer.ctaLabel || "Book Your Visit"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Bottom Row: Club Updates & Match Alerts Pill + Social Icons */}
              <div className="pt-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-2.5 max-w-md w-full">
                  <div className="text-sm font-extrabold text-[#122B21]">
                    Club Updates &amp; Match Alerts
                  </div>

                  <form
                    onSubmit={handleSubscribe}
                    className="flex items-center rounded-full bg-[#122B21] p-1.5 pl-4 shadow-inner"
                  >
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder={footer.inputPlaceholder || "WhatsApp number or email"}
                      aria-label="WhatsApp number or email"
                      className="w-full bg-transparent text-xs sm:text-sm text-[#F7F4EB] placeholder:text-[#F7F4EB]/50 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      aria-label="Subscribe for club updates"
                      className="h-9 w-9 shrink-0 rounded-full bg-[#F5C724] hover:bg-[#ffd644] text-[#081116] inline-flex items-center justify-center transition cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                    </button>
                  </form>

                  {subscribedMsg && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{subscribedMsg}</span>
                    </div>
                  )}
                  {errorMsg && (
                    <div className="text-xs font-semibold text-rose-700">{errorMsg}</div>
                  )}

                  <p className="text-[11px] text-[#122B21]/70">
                    {footer.noSpamCaption}
                  </p>
                </div>

                {/* Social & Maps Icons */}
                <div className="flex items-center gap-2.5">
                  {(footer.socialLinks || []).map((s) => {
                    const Icon =
                      s.platform === "instagram"
                        ? Camera
                        : s.platform === "youtube"
                        ? Play
                        : s.platform === "whatsapp"
                        ? MessageCircle
                        : MapPin;
                    return (
                      <a
                        key={s.label}
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={s.label}
                        className="h-10 w-10 rounded-full border border-[#122B21]/20 bg-white/80 hover:bg-[#F5C724] text-[#122B21] inline-flex items-center justify-center transition"
                      >
                        <Icon className="h-4 w-4" />
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
