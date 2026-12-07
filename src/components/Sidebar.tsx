import React from "react";
import {
  AlertTriangle,
  FilePlus2,
  GitBranch,
  LayoutDashboard,
  MapPin,
  Shield,
} from "lucide-react";
import { ActiveView, UserRole } from "../types";

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  role: UserRole;
  proposalCount: number;
  parcelCount: number;
  alertCount: number;
}

const NAV_ITEMS: {
  id: ActiveView;
  label: string;
  sublabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: "dashboard",
    label: "National Dashboard",
    sublabel: "Overview & 8 KPIs",
    icon: LayoutDashboard,
  },
  {
    id: "gis",
    label: "GIS Parcel Map",
    sublabel: "Geo-tagged Land Parcels",
    icon: MapPin,
  },
  {
    id: "proposals",
    label: "Proposals & Workflow",
    sublabel: "State Machine & Audit",
    icon: GitBranch,
  },
  {
    id: "submit",
    label: "Submit New Proposal",
    sublabel: "Requiring Body Intake",
    icon: FilePlus2,
  },
  {
    id: "mis",
    label: "Decision Support & MIS",
    sublabel: "Alerts, Timelines & CSV",
    icon: AlertTriangle,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  role,
  proposalCount,
  parcelCount,
  alertCount,
}) => {
  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-r">
      <nav className="flex flex-row gap-1 overflow-x-auto p-2 lg:flex-col lg:p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;

          let badge: string | number | null = null;
          let badgeClass = "bg-slate-100 text-slate-600";
          if (item.id === "proposals") badge = proposalCount;
          if (item.id === "gis") badge = parcelCount;
          if (item.id === "mis" && alertCount > 0) {
            badge = alertCount;
            badgeClass = "bg-red-100 text-red-700";
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`group flex shrink-0 items-center justify-between rounded-lg px-3 py-2.5 text-left transition ${
                isActive
                  ? "bg-[#1E3A8A] text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-blue-200" : "text-slate-500 group-hover:text-slate-700"
                  }`}
                />
                <div>
                  <div className="text-xs font-semibold leading-tight sm:text-sm">
                    {item.label}
                  </div>
                  <div
                    className={`hidden text-[11px] lg:block ${
                      isActive ? "text-blue-200" : "text-slate-500"
                    }`}
                  >
                    {item.sublabel}
                  </div>
                </div>
              </div>
              {badge !== null && (
                <span
                  className={`ml-2 hidden rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums lg:inline-flex ${
                    isActive ? "bg-white/20 text-white" : badgeClass
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Role Permissions Summary Card */}
      <div className="mt-auto hidden border-t border-slate-200 p-4 lg:block">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Shield className="h-3.5 w-3.5 text-[#1E3A8A]" />
            <span>Role Capabilities</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
            {role === "Central / State Decision Maker" &&
              "Monitoring national KPIs, state progress, predictive delay alerts, and MIS CSV exports."}
            {role === "Requiring Body (Project Agency)" &&
              "Authorized to submit new acquisition proposals, attach parcels, and upload project documents."}
            {role === "Acquiring Authority / Field Officer" &&
              "Authorized to sync Cadastral API, record GPS field verification, advance statutory stages, and update compensation/R&R."}
          </p>
        </div>
      </div>
    </aside>
  );
};
