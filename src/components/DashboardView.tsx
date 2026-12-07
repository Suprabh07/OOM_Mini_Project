import React, { useMemo } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Filter,
  IndianRupee,
  Landmark,
  Map as MapIcon,
  RotateCcw,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AcquisitionProposal, ProposalFilters, WorkflowStage } from "../types";
import {
  STAGE_INDEX,
  WORKFLOW_STAGES,
  formatCurrencyCr,
  getRiskBadgeClasses,
  getStageBadgeClasses,
  getStageMeta,
} from "../utils/workflow";

interface DashboardViewProps {
  proposals: AcquisitionProposal[];
  filters: ProposalFilters;
  onFiltersChange: (next: ProposalFilters) => void;
  onOpenProposal: (proposalId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  proposals,
  filters,
  onFiltersChange,
  onOpenProposal,
}) => {
  const uniqueStates = useMemo(
    () => Array.from(new Set(proposals.map((p) => p.stateName))).sort(),
    [proposals]
  );

  const uniqueProjects = useMemo(
    () =>
      proposals
        .filter((p) => filters.state === "ALL" || p.stateName === filters.state)
        .map((p) => ({ id: p.proposalId, name: p.projectName })),
    [proposals, filters.state]
  );

  const filtered = useMemo(() => {
    return proposals.filter((p) => {
      if (filters.state !== "ALL" && p.stateName !== filters.state) return false;
      if (filters.project !== "ALL" && p.proposalId !== filters.project) return false;
      if (filters.stage !== "ALL" && p.status !== filters.stage) return false;
      return true;
    });
  }, [proposals, filters]);

  const kpis = useMemo(() => {
    const totalProposedHa = filtered.reduce((s, p) => s + p.proposedAreaHa, 0);
    const totalNotifiedHa = filtered.reduce((s, p) => s + p.notifiedAreaHa, 0);
    const totalAcquiredHa = filtered.reduce((s, p) => s + p.acquiredAreaHa, 0);
    const acquiredPct =
      totalProposedHa > 0 ? Math.round((totalAcquiredHa / totalProposedHa) * 100) : 0;

    const notificationStageIdx = STAGE_INDEX["NotificationSent"];
    const notificationsIssuedCount = filtered.filter(
      (p) => STAGE_INDEX[p.status] >= notificationStageIdx
    ).length;

    const awardStageIdx = STAGE_INDEX["AwardDeclared"];
    const awardsDeclaredCount = filtered.filter(
      (p) => STAGE_INDEX[p.status] >= awardStageIdx
    ).length;
    const awardsPct =
      filtered.length > 0
        ? Math.round((awardsDeclaredCount / filtered.length) * 100)
        : 0;

    const assessedCr = filtered.reduce((s, p) => s + p.assessedCompensationCr, 0);
    const disbursedCr = filtered.reduce((s, p) => s + p.disbursedCompensationCr, 0);
    const disbursedPct =
      assessedCr > 0 ? Math.round((disbursedCr / assessedCr) * 100) : 0;

    const possessionFullCount = filtered.filter(
      (p) => p.possessionStatus === "Possession Taken"
    ).length;
    const possessionPartialCount = filtered.filter(
      (p) => p.possessionStatus === "Partial"
    ).length;

    const affectedFamilies = filtered.reduce((s, p) => s + p.affectedFamilies, 0);
    const displacedFamilies = filtered.reduce((s, p) => s + p.displacedFamilies, 0);

    const rrScore = filtered.reduce((s, p) => {
      if (p.rrStatus === "Completed") return s + 100;
      if (p.rrStatus === "In Progress") return s + 50;
      return s;
    }, 0);
    const rrProgressPct =
      filtered.length > 0 ? Math.round(rrScore / filtered.length) : 0;
    const rrCompletedCount = filtered.filter(
      (p) => p.rrStatus === "Completed"
    ).length;

    const onTrackCount = filtered.filter((p) => p.delayRisk === "On Track").length;
    const alertCount = filtered.filter(
      (p) => p.delayRisk === "At Risk" || p.delayRisk === "Delayed"
    ).length;
    const timelineAdherencePct =
      filtered.length > 0 ? Math.round((onTrackCount / filtered.length) * 100) : 0;

    return {
      totalProposedHa,
      totalNotifiedHa,
      totalAcquiredHa,
      acquiredPct,
      notificationsIssuedCount,
      awardsDeclaredCount,
      awardsPct,
      assessedCr,
      disbursedCr,
      disbursedPct,
      possessionFullCount,
      possessionPartialCount,
      affectedFamilies,
      displacedFamilies,
      rrProgressPct,
      rrCompletedCount,
      onTrackCount,
      alertCount,
      timelineAdherencePct,
    };
  }, [filtered]);

  const stateChartData = useMemo(() => {
    const map = new Map<
      string,
      { state: string; Proposed: number; Notified: number; Acquired: number }
    >();
    filtered.forEach((p) => {
      const existing = map.get(p.stateName) ?? {
        state: p.stateName,
        Proposed: 0,
        Notified: 0,
        Acquired: 0,
      };
      existing.Proposed = Number((existing.Proposed + p.proposedAreaHa).toFixed(1));
      existing.Notified = Number((existing.Notified + p.notifiedAreaHa).toFixed(1));
      existing.Acquired = Number((existing.Acquired + p.acquiredAreaHa).toFixed(1));
      map.set(p.stateName, existing);
    });
    return Array.from(map.values());
  }, [filtered]);

  const stageSummary = useMemo(() => {
    return WORKFLOW_STAGES.map((st) => {
      const items = filtered.filter((p) => p.status === st.key);
      const area = items.reduce((s, p) => s + p.proposedAreaHa, 0);
      return {
        ...st,
        count: items.length,
        areaHa: Number(area.toFixed(1)),
      };
    });
  }, [filtered]);

  const hasActiveFilters =
    filters.state !== "ALL" ||
    filters.project !== "ALL" ||
    filters.stage !== "ALL";

  return (
    <div className="space-y-6">
      {/* Header & Filters Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            National Acquisition Overview &amp; Real-Time KPIs
          </h2>
          <p className="text-xs text-slate-500">
            Showing {filtered.length} of {proposals.length} monitored infrastructure acquisition proposals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            <span>Filters:</span>
          </div>

          <select
            aria-label="Filter by State or UT"
            value={filters.state}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                state: e.target.value,
                project: "ALL",
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]"
          >
            <option value="ALL">All States / UTs</option>
            {uniqueStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Project"
            value={filters.project}
            onChange={(e) =>
              onFiltersChange({ ...filters, project: e.target.value })
            }
            className="max-w-[220px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]"
          >
            <option value="ALL">All Projects</option>
            {uniqueProjects.map((pr) => (
              <option key={pr.id} value={pr.id}>
                {pr.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Acquisition Stage"
            value={filters.stage}
            onChange={(e) =>
              onFiltersChange({ ...filters, stage: e.target.value })
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]"
          >
            <option value="ALL">All Acquisition Stages</option>
            {WORKFLOW_STAGES.map((st) => (
              <option key={st.key} value={st.key}>
                {st.label}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() =>
                onFiltersChange({ state: "ALL", project: "ALL", stage: "ALL" })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
            >
              <RotateCcw className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* 8 Key KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Land Proposed vs Acquired */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                1. Land Proposed vs. Acquired
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpis.totalAcquiredHa.toFixed(1)}{" "}
                <span className="text-sm font-medium text-slate-500">
                  / {kpis.totalProposedHa.toFixed(1)} Ha
                </span>
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <MapIcon className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-600">
              <span>Acquisition Progress</span>
              <span className="font-bold text-emerald-700 tabular-nums">
                {kpis.acquiredPct}% Acquired
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${Math.min(100, kpis.acquiredPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 2. Notifications Issued */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                2. Notifications Issued
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpis.notificationsIssuedCount}{" "}
                <span className="text-sm font-medium text-slate-500">
                  / {filtered.length} Proposals
                </span>
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-2 text-[#1E3A8A]">
              <FileCheck2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            Notified Statutory Area:{" "}
            <span className="font-semibold text-slate-900 tabular-nums">
              {kpis.totalNotifiedHa.toFixed(1)} Ha
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Sec. 11 &amp; Sec. 19 Gazette Notifications
          </p>
        </div>

        {/* 3. Awards Declared */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                3. Awards Declared
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpis.awardsDeclaredCount}{" "}
                <span className="text-sm font-medium text-slate-500">
                  ({kpis.awardsPct}%)
                </span>
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <Landmark className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-600">
              <span>Sec. 23 Collector Awards</span>
              <span className="font-semibold text-amber-700 tabular-nums">
                {kpis.awardsDeclaredCount} of {filtered.length}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${Math.min(100, kpis.awardsPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 4. Compensation Assessed vs Disbursed */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                4. Compensation Disbursed
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {formatCurrencyCr(kpis.disbursedCr)}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-600">
              <span>Assessed: {formatCurrencyCr(kpis.assessedCr)}</span>
              <span className="font-bold text-[#1E3A8A] tabular-nums">
                {kpis.disbursedPct}% Disbursed
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#1E3A8A] transition-all duration-300"
                style={{ width: `${Math.min(100, kpis.disbursedPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 5. Possession Status */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                5. Physical Possession Status
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpis.totalAcquiredHa.toFixed(1)} Ha{" "}
                <span className="text-sm font-medium text-emerald-700">
                  ({kpis.acquiredPct}%)
                </span>
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            <span className="font-semibold text-emerald-700">
              {kpis.possessionFullCount} Complete
            </span>{" "}
            ·{" "}
            <span className="font-semibold text-amber-700">
              {kpis.possessionPartialCount} Partial
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Sec. 38 Vested Parcel Handover
          </p>
        </div>

        {/* 6. Affected & Displaced Families */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                6. Affected &amp; Displaced Families
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpis.affectedFamilies.toLocaleString("en-IN")}{" "}
                <span className="text-sm font-medium text-slate-500">Affected</span>
              </p>
            </div>
            <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            Displaced Families:{" "}
            <span className="font-semibold text-slate-900 tabular-nums">
              {kpis.displacedFamilies.toLocaleString("en-IN")}
            </span>{" "}
            <span className="text-slate-500">
              (
              {kpis.affectedFamilies > 0
                ? Math.round((kpis.displacedFamilies / kpis.affectedFamilies) * 100)
                : 0}
              %)
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            SIA &amp; Socio-Economic Entitlement Roll
          </p>
        </div>

        {/* 7. R&R Progress */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                7. R&amp;R Progress
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpis.rrProgressPct}%{" "}
                <span className="text-sm font-medium text-slate-500">
                  Milestones
                </span>
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-600">
              <span>{kpis.rrCompletedCount} Projects Completed R&amp;R</span>
              <span className="font-semibold text-amber-700 tabular-nums">
                {kpis.rrProgressPct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${Math.min(100, kpis.rrProgressPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 8. Timeline Adherence */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                8. Timeline Adherence
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                {kpis.timelineAdherencePct}%{" "}
                <span className="text-sm font-medium text-slate-500">On Schedule</span>
              </p>
            </div>
            <div className="rounded-lg bg-red-50 p-2 text-red-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-slate-600">
              {kpis.onTrackCount} of {filtered.length} On Track
            </span>
            {kpis.alertCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                <AlertCircle className="h-3 w-3" />
                {kpis.alertCount} Delay {kpis.alertCount === 1 ? "Alert" : "Alerts"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                Zero Alerts
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Charts + Pipeline Breakdown */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* State-wise Land Acquisition Progress Bar Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                State-wise Land Acquisition Progress (Hectares)
              </h3>
              <p className="text-xs text-slate-500">
                Comparison of Proposed vs. Notified vs. Physically Acquired area
              </p>
            </div>
          </div>

          {stateChartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
              No proposals match the current filters.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stateChartData}
                  margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="state"
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={{ stroke: "#CBD5E1" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={{ stroke: "#CBD5E1" }}
                    unit=" Ha"
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="Proposed" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Notified" fill="#1E3A8A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Acquired" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Stage-wise Proposal Pipeline Cards */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">
              Stage-wise Proposal Pipeline
            </h3>
            <p className="text-xs text-slate-500">
              Click any stage to filter dashboard metrics
            </p>
          </div>
          <div className="space-y-2">
            {stageSummary.map((st) => {
              const isSelected = filters.stage === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      stage: isSelected ? "ALL" : (st.key as WorkflowStage),
                    })
                  }
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                    isSelected
                      ? "border-[#1E3A8A] bg-blue-50/70"
                      : "border-slate-200 bg-slate-50/60 hover:bg-slate-100"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        {st.label}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500">
                        {st.sectionRef}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="text-slate-500">{st.areaHa} Ha</span>
                    <span
                      className={`inline-flex min-w-[24px] justify-center rounded-full px-2 py-0.5 font-bold ${
                        st.count > 0
                          ? "bg-[#1E3A8A] text-white"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {st.count}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filtered Proposals Snapshot Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Active Acquisition Proposals Summary
            </h3>
            <p className="text-xs text-slate-500">
              Click a proposal row to inspect workflow state, parcels, and audit trail
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Proposal ID</th>
                <th className="px-4 py-3">Project &amp; Agency</th>
                <th className="px-4 py-3">State / District</th>
                <th className="px-4 py-3 text-right">Area (Acq / Prop)</th>
                <th className="px-4 py-3 text-right">Comp. (Disb / Assd)</th>
                <th className="px-4 py-3">Workflow Stage</th>
                <th className="px-4 py-3">Schedule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((p) => (
                <tr
                  key={p.proposalId}
                  onClick={() => onOpenProposal(p.proposalId)}
                  className="cursor-pointer transition hover:bg-blue-50/40"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-[#1E3A8A]">
                    {p.proposalId}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{p.projectName}</div>
                    <div className="text-[11px] text-slate-500">{p.requiringBody}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {p.stateName}
                    <div className="text-[11px] text-slate-500">{p.districtName}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {p.acquiredAreaHa.toFixed(1)}
                    </span>{" "}
                    <span className="text-slate-500">/ {p.proposedAreaHa.toFixed(1)} Ha</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                    <span className="font-semibold text-slate-900">
                      ₹{p.disbursedCompensationCr.toFixed(1)}
                    </span>{" "}
                    <span className="text-slate-500">
                      / ₹{p.assessedCompensationCr.toFixed(1)} Cr
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeClasses(
                        p.status
                      )}`}
                    >
                      {getStageMeta(p.status).label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getRiskBadgeClasses(
                        p.delayRisk
                      )}`}
                    >
                      {p.delayRisk}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No proposals found matching the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
