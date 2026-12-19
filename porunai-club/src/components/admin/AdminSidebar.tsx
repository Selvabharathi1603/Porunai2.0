"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Building2,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Crown,
  IndianRupee,
  Laptop,
  LayoutDashboard,
  Layers,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Waves,
} from "lucide-react";
import { AdminModuleId } from "./AdminTypes";

interface NavItem {
  id: AdminModuleId;
  label: string;
  badge?: string;
  badgeTone?: "gold" | "emerald" | "cyan";
  icon: React.ComponentType<{ className?: string }>;
  group: "OVERVIEW & TURF" | "OTHER FACILITIES" | "ADMINISTRATION";
  permKey: string;
}

const TURF_SUBTABS: { id: AdminModuleId; label: string }[] = [
  { id: "turf-dashboard", label: "Dashboard" },
  { id: "turf-cms", label: "CMS Studio (EN & TA)" },
  { id: "turf-sports", label: "Sports Management" },
  { id: "turf-settings", label: "Booking Settings & Modes" },
  { id: "turf-calendar", label: "Booking Calendar" },
  { id: "turf-pricing", label: "Pricing & Offers" },
  { id: "turf-bookings", label: "All Bookings" },
  { id: "turf-manual", label: "Manual Booking" },
  { id: "turf-recurring", label: "Recurring Bookings" },
  { id: "turf-maintenance", label: "Maintenance & Holidays" },
  { id: "turf-customers", label: "Customers" },
  { id: "turf-qr", label: "QR Check-In" },
  { id: "turf-reports", label: "Reports" },
];

const POOL_SUBTABS: { id: AdminModuleId; label: string }[] = [
  { id: "pool-cms", label: "CMS Studio (5 Tabs)" },
  { id: "pool-slots", label: "Slots & Academy Mark" },
  { id: "pool-finance", label: "Finance, Pricing & GST" },
  { id: "pool-customers", label: "Swimmers, WA & QR" },
];

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "OVERVIEW & TURF", permKey: "overview" },
  { id: "desk", label: "Walk-In, Gate & PlaySpots", badge: "Live", badgeTone: "emerald", icon: CalendarClock, group: "OVERVIEW & TURF", permKey: "overview" },
  { id: "turf-dashboard", label: "Turf Management", badge: "1 Turf", badgeTone: "gold", icon: Trophy, group: "OVERVIEW & TURF", permKey: "turf" },
  { id: "pool-cms", label: "Swimming Pool", badge: "6 Lanes", badgeTone: "cyan", icon: Waves, group: "OVERVIEW & TURF", permKey: "pool" },
  { id: "activity", label: "Live Activity", badge: "12", badgeTone: "emerald", icon: Activity, group: "OVERVIEW & TURF", permKey: "activity" },
  { id: "cms", label: "Global CMS Studio", icon: Layers, group: "OTHER FACILITIES", permKey: "cms" },
  { id: "cowork", label: "Tech Co-Work", badge: "1 Gbps", badgeTone: "gold", icon: Laptop, group: "OTHER FACILITIES", permKey: "cowork" },
  { id: "banquet", label: "Banquet & Events", icon: Building2, group: "OTHER FACILITIES", permKey: "banquet" },
  { id: "cafe", label: "Cafe & KDS", badge: "3", badgeTone: "emerald", icon: Coffee, group: "OTHER FACILITIES", permKey: "cafe" },
  { id: "passes", label: "Club Passes", icon: Crown, group: "OTHER FACILITIES", permKey: "passes" },
  { id: "finance", label: "Global GST Ledger", icon: IndianRupee, group: "ADMINISTRATION", permKey: "finance" },
  { id: "home-settings", label: "Home Page Settings", icon: Sparkles, group: "ADMINISTRATION", permKey: "cms" },
  { id: "integrations", label: "OTP & Members", icon: MessageSquare, group: "ADMINISTRATION", permKey: "staff" },
  { id: "staff", label: "Settings & RBAC", icon: Users, group: "ADMINISTRATION", permKey: "staff" },
];

interface AdminSidebarProps {
  activeModule: AdminModuleId;
  onSelectModule: (id: AdminModuleId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  currentUserRole: string;
  currentUserName: string;
  permissions: Record<string, boolean>;
  highContrast: boolean;
  onToggleContrast: () => void;
}

export default function AdminSidebar({
  activeModule,
  onSelectModule,
  searchQuery,
  onSearchChange,
  currentUserRole,
  currentUserName,
  permissions,
  highContrast,
  onToggleContrast,
}: AdminSidebarProps) {
  const [expanded, setExpanded] = useState(true);
  const [turfOpen, setTurfOpen] = useState(true);
  const [poolOpen, setPoolOpen] = useState(true);

  const visibleItems = NAV_ITEMS.filter((item) => {
    const allowed =
      currentUserRole === "Super Admin" || permissions[item.permKey] !== false;
    const matchesSearch =
      !searchQuery.trim() ||
      item.label.toLowerCase().includes(searchQuery.toLowerCase());
    return allowed && matchesSearch;
  });

  const groups: Array<NavItem["group"]> = [
    "OVERVIEW & TURF",
    "OTHER FACILITIES",
    "ADMINISTRATION",
  ];

  const badgeClass = (tone?: NavItem["badgeTone"]) => {
    if (tone === "emerald")
      return "bg-emerald-500/20 text-emerald-300 border-emerald-400/30";
    if (tone === "cyan")
      return "bg-cyan-500/20 text-cyan-300 border-cyan-400/30";
    return "bg-[#F5C724]/15 text-[#F5C724] border-[#F5C724]/35";
  };

  return (
    <motion.aside
      layout
      initial={false}
      animate={{ width: expanded ? 280 : 82 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      className="relative shrink-0 h-[calc(100vh-2rem)] sticky top-4 rounded-3xl border border-white/20 bg-gradient-to-b from-white/[0.1] via-[#122B21]/40 to-white/[0.04] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_60px_rgba(6,18,13,0.55),inset_0_1px_1px_rgba(255,255,255,0.28)] flex flex-col justify-between p-3.5 z-40"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
        className="absolute -right-3.5 top-6 z-50 flex h-7 w-7 items-center justify-center rounded-full border border-[#F5C724]/50 bg-[#122B21] text-[#F5C724] shadow-lg hover:bg-[#F5C724] hover:text-[#081116] transition cursor-pointer"
      >
        {expanded ? (
          <ChevronLeft className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </button>

      <div className="space-y-3 overflow-hidden">
        {/* Big Clean Porunai Logo Only (No Extra Text) */}
        <div className="flex items-center justify-center py-2">
          <img
            src="/images/porunai-logo-en.png"
            alt="Porunai"
            className={
              expanded
                ? "h-14 w-auto max-w-[185px] object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.5)]"
                : "h-10 w-10 object-contain"
            }
          />
        </div>

        {expanded && (
          <div className="relative px-1">
            <Search className="absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#B5C7BF]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search modules... ⌘K"
              className="w-full rounded-xl border border-white/15 bg-[#081116]/65 pl-8 pr-3 py-2 text-xs text-[#F4F6F5] placeholder:text-[#B5C7BF]/60 focus:border-[#F5C724]/60 focus:outline-none"
            />
          </div>
        )}

        <nav className="space-y-3 overflow-y-auto max-h-[calc(100vh-12.5rem)] pr-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {groups.map((group) => {
            const groupItems = visibleItems.filter((i) => i.group === group);
            if (groupItems.length === 0) return null;
            return (
              <div key={group} className="space-y-1">
                {expanded && (
                  <div className="px-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F5C724]/75">
                    {group}
                  </div>
                )}
                {groupItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  const isTurfRoot = item.id === "turf-dashboard";
                  const isPoolRoot = item.id === "pool-cms";
                  return (
                    <div key={item.id} className="relative group">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectModule(item.id);
                          if (isTurfRoot && expanded) setTurfOpen((v) => !v);
                          if (isPoolRoot && expanded) setPoolOpen((v) => !v);
                        }}
                        className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                          active
                            ? "bg-white/[0.12] text-[#F5C724] border border-[#F5C724]/50 shadow-[0_0_20px_rgba(245,199,36,0.16)]"
                            : "text-[#B5C7BF] hover:bg-white/[0.06] hover:text-[#F4F6F5] border border-transparent"
                        } ${!expanded ? "justify-center px-0" : ""}`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-[#F5C724]" : "text-[#B5C7BF]"
                          }`}
                        />
                        {expanded && (
                          <>
                            <span className="flex-1 text-left truncate">
                              {item.label}
                            </span>
                            {item.badge && (
                              <span
                                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass(
                                  item.badgeTone
                                )}`}
                              >
                                {item.badge}
                              </span>
                            )}
                            {(isTurfRoot || isPoolRoot) && (
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform ${
                                  (isTurfRoot ? turfOpen : poolOpen) ? "rotate-180" : ""
                                }`}
                              />
                            )}
                          </>
                        )}
                      </button>

                      {/* Expandable Turf Sub-Tabs */}
                      {expanded && isTurfRoot && turfOpen && (
                        <div className="ml-6 mt-1 space-y-1 border-l border-[#F5C724]/25 pl-2.5">
                          {TURF_SUBTABS.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => onSelectModule(sub.id)}
                              className={`w-full text-left rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                                activeModule === sub.id
                                  ? "text-[#F5C724] bg-[#F5C724]/15 font-bold"
                                  : "text-[#B5C7BF] hover:text-white"
                              }`}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Expandable Swimming Pool Sub-Tabs */}
                      {expanded && isPoolRoot && poolOpen && (
                        <div className="ml-6 mt-1 space-y-1 border-l border-cyan-400/30 pl-2.5">
                          {POOL_SUBTABS.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => onSelectModule(sub.id)}
                              className={`w-full text-left rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                                activeModule === sub.id
                                  ? "text-[#F5C724] bg-[#F5C724]/15 font-bold"
                                  : "text-[#B5C7BF] hover:text-white"
                              }`}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {!expanded && (
                        <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 hidden group-hover:flex items-center gap-2 whitespace-nowrap rounded-full border border-[#F5C724]/35 bg-[#081116]/95 px-3 py-1.5 text-xs font-semibold text-[#F4F6F5] shadow-xl backdrop-blur-xl z-50">
                          <span>{item.label}</span>
                          {item.badge && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass(
                                item.badgeTone
                              )}`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/15 pt-3">
        <div
          className={`flex items-center gap-2.5 rounded-2xl border border-[#F5C724]/30 bg-white/[0.06] backdrop-blur-xl px-3 py-2.5 ${
            !expanded ? "justify-center px-0" : ""
          }`}
        >
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          {expanded && (
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#F4F6F5] truncate">
                {currentUserName}
              </div>
              <div className="text-[10px] text-[#F5C724] truncate">
                {currentUserRole}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.aside>
  );
}
