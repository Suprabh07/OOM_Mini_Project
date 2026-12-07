import React from "react";
import { RotateCcw, ShieldCheck, UserCheck } from "lucide-react";
import { UserRole } from "../types";

interface HeaderProps {
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  onResetDemoData: () => void;
  delayedCount: number;
}

const ROLES: { value: UserRole; short: string; desc: string }[] = [
  {
    value: "Central / State Decision Maker",
    short: "Decision Maker",
    desc: "Full national analytics, delay alerts & MIS export",
  },
  {
    value: "Requiring Body (Project Agency)",
    short: "Requiring Body",
    desc: "Submit new proposals, upload documents & track status",
  },
  {
    value: "Acquiring Authority / Field Officer",
    short: "Field Officer / SLAO",
    desc: "Verify cadastral/GIS records, advance stages & update R&R",
  },
];

export const Header: React.FC<HeaderProps> = ({
  role,
  onRoleChange,
  onResetDemoData,
  delayedCount,
}) => {
  const activeRoleMeta = ROLES.find((r) => r.value === role) ?? ROLES[0];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0F172A] text-white shadow-sm">
      {/* Subtle Tricolor Accent Top Strip */}
      <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-white to-emerald-600" />
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
        {/* Branding */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A] ring-1 ring-blue-400/30">
            <ShieldCheck className="h-6 w-6 text-blue-200" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                National Land Acquisition &amp; Management System
              </h1>
              <span className="inline-flex items-center rounded-md border border-blue-400/30 bg-[#1E3A8A] px-2 py-0.5 text-xs font-semibold tracking-wider text-blue-100">
                SIH26016
              </span>
              {delayedCount > 0 && (
                <span className="hidden items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-[11px] font-medium text-red-200 ring-1 ring-red-400/30 xl:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  {delayedCount} Active Delay {delayedCount === 1 ? "Alert" : "Alerts"}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              End-to-End Digital Monitoring, GIS Verification &amp; Decision Support Portal
            </p>
          </div>
        </div>

        {/* Right Controls: RBAC Role Switcher + Reset Demo Data */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5">
            <UserCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <div className="flex flex-col">
              <label
                htmlFor="rbac-role-select"
                className="text-[10px] font-medium uppercase tracking-wider text-slate-400"
              >
                Active Role (RBAC)
              </label>
              <select
                id="rbac-role-select"
                value={role}
                onChange={(e) => onRoleChange(e.target.value as UserRole)}
                title={activeRoleMeta.desc}
                className="cursor-pointer bg-transparent text-xs font-semibold text-white outline-none sm:text-sm"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value} className="bg-slate-900 text-white">
                    {r.value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-700 active:scale-[0.99]"
            title="Restore initial seeded SIH26016 dataset"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-300" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </div>
    </header>
  );
};
