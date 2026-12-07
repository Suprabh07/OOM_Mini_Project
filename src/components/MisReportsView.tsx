import React, { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  History,
  TrendingUp,
} from "lucide-react";
import { AcquisitionProposal, AuditLogEntry } from "../types";
import {
  formatCurrencyCr,
  getProjectedTimelineInfo,
  getRiskBadgeClasses,
  getStageBadgeClasses,
  getStageMeta,
} from "../utils/workflow";

interface MisReportsViewProps {
  proposals: AcquisitionProposal[];
  auditLogs: AuditLogEntry[];
  onOpenProposal: (proposalId: string) => void;
}

export const MisReportsView: React.FC<MisReportsViewProps> = ({
  proposals,
  auditLogs,
  onOpenProposal,
}) => {
  const [stateFilter, setStateFilter] = useState("ALL");
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const states = useMemo(
    () => Array.from(new Set(proposals.map((p) => p.stateName))).sort(),
    [proposals]
  );

  const filtered = useMemo(() => {
    if (stateFilter === "ALL") return proposals;
    return proposals.filter((p) => p.stateName === stateFilter);
  }, [proposals, stateFilter]);

  const alertProposals = useMemo(() => {
    return filtered.filter(
      (p) => p.delayRisk === "Delayed" || p.delayRisk === "At Risk"
    );
  }, [filtered]);

  const deriveRootCause = (p: AcquisitionProposal) => {
    if (p.delayRootCause) return p.delayRootCause;
    const hasUncadastral = p.parcels.some((pr) => !pr.cadastralVerified);
    if (hasUncadastral) return "Cadastral mismatch";
    if (p.disbursedCompensationCr < p.assessedCompensationCr * 0.5) {
      return "Compensation disbursement lag";
    }
    if (p.rrStatus !== "Completed") return "Pending R&R clearance";
    return "Field possession bottleneck";
  };

  const deriveRecommendedAction = (p: AcquisitionProposal) => {
    if (p.recommendedAction) return p.recommendedAction;
    return `Conduct District Collector review for ${p.districtName} and clear pending workflow gate in ${getStageMeta(p.status).label}.`;
  };

  const handleExportCsv = () => {
    const headers = [
      "Proposal ID",
      "Project Name",
      "Requiring Body",
      "State",
      "District",
      "Workflow Stage",
      "Proposed Area (Ha)",
      "Notified Area (Ha)",
      "Acquired Area (Ha)",
      "Assessed Compensation (Cr)",
      "Disbursed Compensation (Cr)",
      "Affected Families",
      "Displaced Families",
      "R&R Status",
      "Possession Status",
      "Target Completion Date",
      "Projected Completion Date",
      "Delay Risk",
      "Root Cause",
    ];

    const escapeCsv = (val: string | number) => {
      const str = String(val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = filtered.map((p) => {
      const timeline = getProjectedTimelineInfo(p);
      return [
        p.proposalId,
        p.projectName,
        p.requiringBody,
        p.stateName,
        p.districtName,
        getStageMeta(p.status).label,
        p.proposedAreaHa.toFixed(2),
        p.notifiedAreaHa.toFixed(2),
        p.acquiredAreaHa.toFixed(2),
        p.assessedCompensationCr.toFixed(2),
        p.disbursedCompensationCr.toFixed(2),
        p.affectedFamilies,
        p.displacedFamilies,
        p.rrStatus,
        p.possessionStatus,
        p.targetCompletionDate,
        timeline.projectedDate,
        p.delayRisk,
        p.delayRisk === "On Track" ? "None" : deriveRootCause(p),
      ]
        .map(escapeCsv)
        .join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateSlug = new Date().toISOString().slice(0, 10);
    const scopeSlug =
      stateFilter === "ALL"
        ? "National"
        : stateFilter.replace(/\s+/g, "_");
    const filename = `SIH26016_NLAMS_MIS_Report_${scopeSlug}_${dateSlug}.csv`;

    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportNotice(`Downloaded ${filename} (${filtered.length} records)`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Export Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Decision Support, Delay Alerts &amp; MIS Reports
          </h2>
          <p className="text-xs text-slate-500">
            Automated bottleneck detection, predictive schedule adherence, and one-click statutory MIS CSV export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter MIS report by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]"
          >
            <option value="ALL">All States / UTs ({proposals.length})</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-900"
          >
            <Download className="h-4 w-4" />
            <span>Export MIS Report (CSV)</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <FileSpreadsheet className="h-4 w-4" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Automated Milestone & Delay Alerts Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-5 w-5 text-red-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Automated Milestone &amp; Delay Alerts ({alertProposals.length})
              </h3>
              <p className="text-xs text-slate-500">
                Proposals flagged At Risk or Delayed with root-cause diagnostics &amp; intervention guidance
              </p>
            </div>
          </div>
        </div>

        {alertProposals.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            All monitored proposals in this scope are currently On Track.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {alertProposals.map((p) => {
              const isDelayed = p.delayRisk === "Delayed";
              const cause = deriveRootCause(p);
              const action = deriveRecommendedAction(p);
              return (
                <div
                  key={p.proposalId}
                  className={`rounded-xl border p-4 ${
                    isDelayed
                      ? "border-red-200 bg-red-50/40"
                      : "border-amber-200 bg-amber-50/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1E3A8A]">
                          {p.proposalId}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getRiskBadgeClasses(
                            p.delayRisk
                          )}`}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {p.delayRisk}
                        </span>
                      </div>
                      <h4 className="mt-1 text-sm font-bold text-slate-900">
                        {p.projectName}
                      </h4>
                      <p className="text-[11px] text-slate-600">
                        {p.requiringBody} · {p.districtName}, {p.stateName}
                      </p>
                    </div>

                    <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800">
                      Root Cause: {cause}
                    </span>
                  </div>

                  <div className="mt-3 rounded-lg border border-slate-200/80 bg-white p-3 text-xs">
                    <span className="font-semibold text-slate-800">
                      Recommended Action:{" "}
                    </span>
                    <span className="text-slate-600">{action}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      Area: <strong>{p.proposedAreaHa} Ha</strong> · Disbursed:{" "}
                      <strong>
                        {formatCurrencyCr(p.disbursedCompensationCr)} /{" "}
                        {formatCurrencyCr(p.assessedCompensationCr)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenProposal(p.proposalId)}
                      className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] hover:underline"
                    >
                      <span>Resolve in Workflow</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Predictive Timeline Adherence Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <TrendingUp className="h-4 w-4 text-[#1E3A8A]" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Predictive Timeline Adherence &amp; Risk Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Projected completion forecast vs. sanctioned target completion date
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Proposal ID</th>
                <th className="px-4 py-3">Project Name</th>
                <th className="px-4 py-3">Current Stage</th>
                <th className="px-4 py-3 text-right">Stage Progress</th>
                <th className="px-4 py-3">Target Date</th>
                <th className="px-4 py-3">Projected Date</th>
                <th className="px-4 py-3 text-right">Variance</th>
                <th className="px-4 py-3">Risk Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((p) => {
                const info = getProjectedTimelineInfo(p);
                const scoreColor =
                  info.riskScore === "High"
                    ? "bg-red-50 text-red-700 border-red-200"
                    : info.riskScore === "Medium"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200";
                return (
                  <tr
                    key={p.proposalId}
                    onClick={() => onOpenProposal(p.proposalId)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-[#1E3A8A]">
                      {p.proposalId}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {p.projectName}
                      <div className="text-[11px] font-normal text-slate-500">
                        {p.stateName} · {p.requiringBody}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getStageBadgeClasses(
                          p.status
                        )}`}
                      >
                        {getStageMeta(p.status).label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums font-semibold text-slate-700">
                      {info.completionPct}%
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600">
                      {p.targetCompletionDate}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                      {info.projectedDate}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                      {info.varianceDays > 0 ? (
                        <span className="font-semibold text-red-600">
                          +{info.varianceDays}d
                        </span>
                      ) : info.varianceDays < 0 ? (
                        <span className="font-semibold text-emerald-700">
                          {info.varianceDays}d
                        </span>
                      ) : (
                        <span className="text-slate-500">0d</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${scoreColor}`}
                      >
                        {info.riskScore}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Global Audit Log Feed */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-[#1E3A8A]" />
          <h3 className="text-sm font-bold text-slate-900">
            Recent System-Wide Audit Events ({auditLogs.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {auditLogs.slice(0, 8).map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-xs"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-[#1E3A8A]">
                    {log.proposalId}
                  </span>
                  <span className="font-semibold text-slate-900">{log.action}</span>
                </div>
                <p className="mt-0.5 text-slate-600">{log.details}</p>
              </div>
              <div className="text-right text-[11px] text-slate-500">
                <div className="font-mono">{log.timestamp}</div>
                <div>{log.performedBy}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
