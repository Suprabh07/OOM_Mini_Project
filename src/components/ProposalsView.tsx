import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileText,
  History,
  IndianRupee,
  Lock,
  MapPin,
  RefreshCw,
  Satellite,
  Search,
  Upload,
  X,
} from "lucide-react";
import {
  AcquisitionProposal,
  AuditLogEntry,
  DelayRisk,
  ProposalPossessionStatus,
  RRStatus,
  UserRole,
} from "../types";
import {
  STAGE_INDEX,
  WORKFLOW_STAGES,
  canPerformAction,
  formatCurrencyCr,
  getRiskBadgeClasses,
  getStageBadgeClasses,
  getStageMeta,
  validateStageTransition,
} from "../utils/workflow";

interface ProposalsViewProps {
  proposals: AcquisitionProposal[];
  auditLogs: AuditLogEntry[];
  role: UserRole;
  selectedProposalId: string | null;
  onSelectProposal: (proposalId: string | null) => void;
  onAdvanceStage: (proposalId: string) => void;
  onToggleParcelCadastral: (proposalId: string, parcelId: string) => void;
  onToggleParcelField: (proposalId: string, parcelId: string) => void;
  onToggleParcelPossession: (proposalId: string, parcelId: string) => void;
  onUpdateCompensationAndRR: (
    proposalId: string,
    updates: {
      disbursedCompensationCr: number;
      affectedFamilies: number;
      displacedFamilies: number;
      rrStatus: RRStatus;
      possessionStatus: ProposalPossessionStatus;
      delayRisk: DelayRisk;
    }
  ) => void;
  onUploadDocument: (proposalId: string, title: string) => void;
  onSwitchRole: (role: UserRole) => void;
}

type DrawerTab = "workflow" | "parcels" | "compensation" | "documents";

export const ProposalsView: React.FC<ProposalsViewProps> = ({
  proposals,
  auditLogs,
  role,
  selectedProposalId,
  onSelectProposal,
  onAdvanceStage,
  onToggleParcelCadastral,
  onToggleParcelField,
  onToggleParcelPossession,
  onUpdateCompensationAndRR,
  onUploadDocument,
  onSwitchRole,
}) => {
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("workflow");
  const [newDocTitle, setNewDocTitle] = useState("");
  const [compSavedBanner, setCompSavedBanner] = useState(false);

  const states = useMemo(
    () => Array.from(new Set(proposals.map((p) => p.stateName))).sort(),
    [proposals]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return proposals.filter((p) => {
      if (stateFilter !== "ALL" && p.stateName !== stateFilter) return false;
      if (stageFilter !== "ALL" && p.status !== stageFilter) return false;
      if (!q) return true;
      return (
        p.proposalId.toLowerCase().includes(q) ||
        p.projectName.toLowerCase().includes(q) ||
        p.requiringBody.toLowerCase().includes(q) ||
        p.districtName.toLowerCase().includes(q) ||
        p.stateName.toLowerCase().includes(q)
      );
    });
  }, [proposals, search, stateFilter, stageFilter]);

  const activeProposal = useMemo(
    () => proposals.find((p) => p.proposalId === selectedProposalId) ?? null,
    [proposals, selectedProposalId]
  );

  // Local editable form state synced when activeProposal changes
  const [disbursedInput, setDisbursedInput] = useState<string>("");
  const [affectedInput, setAffectedInput] = useState<string>("");
  const [displacedInput, setDisplacedInput] = useState<string>("");
  const [rrInput, setRrInput] = useState<RRStatus>("Not Started");
  const [possessionInput, setPossessionInput] =
    useState<ProposalPossessionStatus>("Pending");
  const [delayRiskInput, setDelayRiskInput] = useState<DelayRisk>("On Track");

  const openDrawer = (p: AcquisitionProposal, tab: DrawerTab = "workflow") => {
    setDisbursedInput(String(p.disbursedCompensationCr));
    setAffectedInput(String(p.affectedFamilies));
    setDisplacedInput(String(p.displacedFamilies));
    setRrInput(p.rrStatus);
    setPossessionInput(p.possessionStatus);
    setDelayRiskInput(p.delayRisk);
    setCompSavedBanner(false);
    setDrawerTab(tab);
    onSelectProposal(p.proposalId);
  };

  // Keep form synced if user opens via Dashboard/Map
  React.useEffect(() => {
    if (activeProposal) {
      setDisbursedInput(String(activeProposal.disbursedCompensationCr));
      setAffectedInput(String(activeProposal.affectedFamilies));
      setDisplacedInput(String(activeProposal.displacedFamilies));
      setRrInput(activeProposal.rrStatus);
      setPossessionInput(activeProposal.possessionStatus);
      setDelayRiskInput(activeProposal.delayRisk);
    }
  }, [
    activeProposal?.proposalId,
    activeProposal?.disbursedCompensationCr,
    activeProposal?.rrStatus,
    activeProposal?.possessionStatus,
    activeProposal?.delayRisk,
  ]);

  const proposalAuditLogs = useMemo(() => {
    if (!activeProposal) return [];
    return auditLogs.filter((l) => l.proposalId === activeProposal.proposalId);
  }, [auditLogs, activeProposal]);

  const canModifyWorkflow = canPerformAction(role, "verify_and_workflow");
  const canUploadDoc = canPerformAction(role, "upload_doc");

  const validation = activeProposal
    ? validateStageTransition(activeProposal)
    : null;

  const handleSaveComp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProposal || !canModifyWorkflow) return;
    onUpdateCompensationAndRR(activeProposal.proposalId, {
      disbursedCompensationCr: Math.max(0, Number(disbursedInput) || 0),
      affectedFamilies: Math.max(0, Math.round(Number(affectedInput) || 0)),
      displacedFamilies: Math.max(0, Math.round(Number(displacedInput) || 0)),
      rrStatus: rrInput,
      possessionStatus: possessionInput,
      delayRisk: delayRiskInput,
    });
    setCompSavedBanner(true);
    setTimeout(() => setCompSavedBanner(false), 3000);
  };

  const handleUploadDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProposal || !canUploadDoc || !newDocTitle.trim()) return;
    onUploadDocument(activeProposal.proposalId, newDocTitle.trim());
    setNewDocTitle("");
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Header */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Proposals &amp; Interactive Workflow State Machine
          </h2>
          <p className="text-xs text-slate-500">
            Manage statutory stages, cadastral/GPS verification, compensation &amp; R&amp;R, and document versions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, project, agency..."
              className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-[#1E3A8A]"
            />
          </div>

          <select
            aria-label="Filter proposals by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]"
          >
            <option value="ALL">All States</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter proposals by stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]"
          >
            <option value="ALL">All Stages</option>
            {WORKFLOW_STAGES.map((st) => (
              <option key={st.key} value={st.key}>
                {st.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Proposals Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Proposal ID</th>
                <th className="px-4 py-3">Project Name &amp; Body</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3 text-right">Proposed / Acq.</th>
                <th className="px-4 py-3 text-right">Disbursed / Assd.</th>
                <th className="px-4 py-3">R&amp;R</th>
                <th className="px-4 py-3">Current Stage</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((p) => {
                const isSelected = activeProposal?.proposalId === p.proposalId;
                return (
                  <tr
                    key={p.proposalId}
                    className={`transition ${
                      isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-[#1E3A8A]">
                      {p.proposalId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{p.projectName}</div>
                      <div className="text-[11px] text-slate-500">
                        {p.requiringBody} · {p.parcels.length} Parcels
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      <div>{p.stateName}</div>
                      <div className="text-[11px] text-slate-500">{p.districtName}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      <div className="font-semibold text-slate-900">
                        {p.proposedAreaHa.toFixed(1)} Ha
                      </div>
                      <div className="text-[11px] text-emerald-700">
                        {p.acquiredAreaHa.toFixed(1)} Ha acq.
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      <div className="font-semibold text-slate-900">
                        ₹{p.disbursedCompensationCr.toFixed(1)} Cr
                      </div>
                      <div className="text-[11px] text-slate-500">
                        of ₹{p.assessedCompensationCr.toFixed(1)} Cr
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {p.rrStatus}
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
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDrawer(p)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-blue-900"
                      >
                        <span>Manage / View Details</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    No proposals match your search or filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-over Proposal Detail & Workflow Drawer */}
      {activeProposal && validation && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
          onClick={() => onSelectProposal(null)}
        >
          <div
            className="flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-start justify-between border-b border-slate-200 bg-[#0F172A] px-6 py-4 text-white">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-blue-500/20 px-2 py-0.5 font-mono text-xs font-bold text-blue-200 ring-1 ring-blue-400/30">
                    {activeProposal.proposalId}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageBadgeClasses(
                      activeProposal.status
                    )}`}
                  >
                    {getStageMeta(activeProposal.status).label}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getRiskBadgeClasses(
                      activeProposal.delayRisk
                    )}`}
                  >
                    {activeProposal.delayRisk}
                  </span>
                </div>
                <h3 className="mt-1.5 text-base font-bold text-white sm:text-lg">
                  {activeProposal.projectName}
                </h3>
                <p className="text-xs text-slate-300">
                  {activeProposal.requiringBody} · {activeProposal.districtName},{" "}
                  {activeProposal.stateName} · Target: {activeProposal.targetCompletionDate}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close proposal drawer"
                onClick={() => onSelectProposal(null)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* RBAC Notice Banner if role cannot edit workflow */}
            {!canModifyWorkflow && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    Active role <strong>{role}</strong> is in view-only mode for stage transitions, parcel verification, and compensation updates.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSwitchRole("Acquiring Authority / Field Officer")
                  }
                  className="rounded-md bg-amber-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-900"
                >
                  Switch to Field Officer
                </button>
              </div>
            )}

            {/* 4 Drawer Tabs */}
            <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-6">
              {(
                [
                  { id: "workflow", label: "1. Workflow Stepper", icon: ClipboardList },
                  {
                    id: "parcels",
                    label: `2. Parcels & Verification (${activeProposal.parcels.length})`,
                    icon: MapPin,
                  },
                  {
                    id: "compensation",
                    label: "3. Compensation & R&R",
                    icon: IndianRupee,
                  },
                  {
                    id: "documents",
                    label: `4. Documents (${activeProposal.documents.length}) & Audit`,
                    icon: FileText,
                  },
                ] as {
                  id: DrawerTab;
                  label: string;
                  icon: React.FC<{ className?: string }>;
                }[]
              ).map((t) => {
                const Icon = t.icon;
                const active = drawerTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDrawerTab(t.id)}
                    className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition ${
                      active
                        ? "border-[#1E3A8A] text-[#1E3A8A]"
                        : "border-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Drawer Tab Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* TAB 1: WORKFLOW STAGE STEPPER */}
              {drawerTab === "workflow" && (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Statutory Land Acquisition State Machine
                    </h4>
                    <p className="text-xs text-slate-500">
                      Sequential state transitions enforced by RFCTLARR / SIH26016 validation gates
                    </p>
                  </div>

                  {/* Horizontal Visual Stepper */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex min-w-[680px] items-start justify-between gap-2">
                      {WORKFLOW_STAGES.map((st, index) => {
                        const currentIdx = STAGE_INDEX[activeProposal.status];
                        const isDone = index < currentIdx;
                        const isCurrent = index === currentIdx;
                        return (
                          <div
                            key={st.key}
                            className="flex flex-1 flex-col items-center text-center"
                          >
                            <div className="flex w-full items-center">
                              <div
                                className={`h-0.5 flex-1 ${
                                  index === 0
                                    ? "bg-transparent"
                                    : index <= currentIdx
                                    ? "bg-emerald-500"
                                    : "bg-slate-300"
                                }`}
                              />
                              <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-4 ${
                                  isDone
                                    ? "bg-emerald-600 text-white ring-emerald-100"
                                    : isCurrent
                                    ? "bg-[#1E3A8A] text-white ring-blue-100"
                                    : "bg-white text-slate-400 ring-slate-100 border border-slate-300"
                                }`}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                  index + 1
                                )}
                              </div>
                              <div
                                className={`h-0.5 flex-1 ${
                                  index === WORKFLOW_STAGES.length - 1
                                    ? "bg-transparent"
                                    : index < currentIdx
                                    ? "bg-emerald-500"
                                    : "bg-slate-300"
                                }`}
                              />
                            </div>
                            <div className="mt-2 px-1">
                              <div
                                className={`text-[11px] font-bold leading-tight ${
                                  isCurrent
                                    ? "text-[#1E3A8A]"
                                    : isDone
                                    ? "text-emerald-700"
                                    : "text-slate-500"
                                }`}
                              >
                                {st.shortLabel}
                              </div>
                              <div className="mt-0.5 text-[10px] text-slate-400">
                                {st.sectionRef}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Current Stage Card + Transition Gate */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Current State
                        </span>
                        <h5 className="mt-0.5 text-base font-bold text-slate-900">
                          {getStageMeta(activeProposal.status).label}{" "}
                          <span className="font-mono text-xs font-medium text-slate-500">
                            ({activeProposal.status})
                          </span>
                        </h5>
                        <p className="mt-1 text-xs text-slate-600">
                          {getStageMeta(activeProposal.status).description}
                        </p>
                      </div>

                      {validation.nextStage && (
                        <div className="text-right">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Next State
                          </span>
                          <div className="mt-0.5 font-mono text-xs font-bold text-[#1E3A8A]">
                            {validation.nextStage}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Gate Checklist */}
                    <div className="mt-4 space-y-2 rounded-lg bg-slate-50 p-3.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Transition Gate Prerequisites
                      </div>
                      {validation.checklist.map((item, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            {item.met ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-amber-600" />
                            )}
                            <span
                              className={
                                item.met ? "text-slate-700" : "font-medium text-amber-900"
                              }
                            >
                              {item.label}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-semibold ${
                              item.met ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {item.met ? "Verified" : "Required"}
                          </span>
                        </div>
                      ))}
                    </div>

                    {validation.reason && validation.nextStage && (
                      <div className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          <span>{validation.reason}</span>
                        </div>
                        {activeProposal.status === "UnderVerification" && (
                          <button
                            type="button"
                            onClick={() => setDrawerTab("parcels")}
                            className="shrink-0 rounded bg-amber-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-900"
                          >
                            Verify Parcels
                          </button>
                        )}
                        {(activeProposal.status === "CompensationAndRR" ||
                          activeProposal.status === "PossessionTaken") && (
                          <button
                            type="button"
                            onClick={() => setDrawerTab("compensation")}
                            className="shrink-0 rounded bg-amber-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-900"
                          >
                            Update R&amp;R / Comp.
                          </button>
                        )}
                      </div>
                    )}

                    <div className="mt-5 flex justify-end">
                      {validation.nextStage ? (
                        <button
                          type="button"
                          disabled={!canModifyWorkflow || !validation.canAdvance}
                          onClick={() => onAdvanceStage(activeProposal.proposalId)}
                          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                            canModifyWorkflow && validation.canAdvance
                              ? "bg-[#1E3A8A] text-white shadow-sm hover:bg-blue-900"
                              : "cursor-not-allowed bg-slate-200 text-slate-500"
                          }`}
                        >
                          <span>
                            Advance to {getStageMeta(validation.nextStage).label}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          Acquisition Workflow Completed
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PARCELS & FIELD VERIFICATION */}
              {drawerTab === "parcels" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        Scheduled Land Parcels &amp; Mobile Field Verification
                      </h4>
                      <p className="text-xs text-slate-500">
                        Sync state cadastral API records, confirm GPS field verification, and record physical possession
                      </p>
                    </div>
                    <div className="text-xs font-semibold text-slate-700 tabular-nums">
                      Acquired: {activeProposal.acquiredAreaHa.toFixed(2)} /{" "}
                      {activeProposal.proposedAreaHa.toFixed(2)} Ha
                    </div>
                  </div>

                  <div className="space-y-3">
                    {activeProposal.parcels.map((parcel) => (
                      <div
                        key={parcel.parcelId}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-[#1E3A8A]">
                                {parcel.parcelId}
                              </span>
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                Survey {parcel.surveyNo}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  parcel.possessionStatus === "Acquired"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {parcel.possessionStatus}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">
                              Village: <strong>{parcel.village}</strong> · Area:{" "}
                              <strong className="tabular-nums">
                                {parcel.areaHectares.toFixed(2)} Ha
                              </strong>{" "}
                              · GPS:{" "}
                              <span className="font-mono text-[11px]">
                                {parcel.lat.toFixed(4)}, {parcel.lng.toFixed(4)}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={!canModifyWorkflow}
                              onClick={() =>
                                onToggleParcelCadastral(
                                  activeProposal.proposalId,
                                  parcel.parcelId
                                )
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                parcel.cadastralVerified
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                              } disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              {parcel.cadastralVerified
                                ? "Cadastral Synced"
                                : "Sync Cadastral API"}
                            </button>

                            <button
                              type="button"
                              disabled={!canModifyWorkflow}
                              onClick={() =>
                                onToggleParcelField(
                                  activeProposal.proposalId,
                                  parcel.parcelId
                                )
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                parcel.fieldVerified
                                  ? "border-blue-200 bg-blue-50 text-[#1E3A8A]"
                                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                              } disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                              <Satellite className="h-3.5 w-3.5" />
                              {parcel.fieldVerified
                                ? "Field Verified (GPS)"
                                : "Mark Field Verified (GPS)"}
                            </button>

                            <button
                              type="button"
                              disabled={!canModifyWorkflow}
                              onClick={() =>
                                onToggleParcelPossession(
                                  activeProposal.proposalId,
                                  parcel.parcelId
                                )
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                parcel.possessionStatus === "Acquired"
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                              } disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {parcel.possessionStatus === "Acquired"
                                ? "Possession Acquired"
                                : "Mark Possession Taken"}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: COMPENSATION & R&R TRACKER */}
              {drawerTab === "compensation" && (
                <form onSubmit={handleSaveComp} className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        Compensation Disbursement &amp; R&amp;R Tracker
                      </h4>
                      <p className="text-xs text-slate-500">
                        Updates immediately recalculate National Dashboard KPIs and Decision Support scores
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                      Assessed Award: {formatCurrencyCr(activeProposal.assessedCompensationCr)}
                    </div>
                  </div>

                  {compSavedBanner && (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" />
                      Compensation &amp; R&amp;R metrics updated and logged to Audit Trail.
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Disbursed Compensation (₹ Crores)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        disabled={!canModifyWorkflow}
                        value={disbursedInput}
                        onChange={(e) => setDisbursedInput(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-[#1E3A8A] disabled:bg-slate-100"
                      />
                      <div className="mt-1.5 flex gap-2">
                        <button
                          type="button"
                          disabled={!canModifyWorkflow}
                          onClick={() =>
                            setDisbursedInput(
                              String(activeProposal.assessedCompensationCr)
                            )
                          }
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          Set 100% ({activeProposal.assessedCompensationCr} Cr)
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        R&amp;R Milestone Status
                      </label>
                      <select
                        disabled={!canModifyWorkflow}
                        value={rrInput}
                        onChange={(e) => setRrInput(e.target.value as RRStatus)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-[#1E3A8A] disabled:bg-slate-100"
                      >
                        <option value="Not Started">Not Started</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Affected Families (Count)
                      </label>
                      <input
                        type="number"
                        min="0"
                        disabled={!canModifyWorkflow}
                        value={affectedInput}
                        onChange={(e) => setAffectedInput(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E3A8A] disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Displaced Families (Count)
                      </label>
                      <input
                        type="number"
                        min="0"
                        disabled={!canModifyWorkflow}
                        value={displacedInput}
                        onChange={(e) => setDisplacedInput(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E3A8A] disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Physical Possession Status
                      </label>
                      <select
                        disabled={!canModifyWorkflow}
                        value={possessionInput}
                        onChange={(e) =>
                          setPossessionInput(
                            e.target.value as ProposalPossessionStatus
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-[#1E3A8A] disabled:bg-slate-100"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Partial">Partial</option>
                        <option value="Possession Taken">Possession Taken</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Schedule / Delay Risk Classification
                      </label>
                      <select
                        disabled={!canModifyWorkflow}
                        value={delayRiskInput}
                        onChange={(e) =>
                          setDelayRiskInput(e.target.value as DelayRisk)
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-[#1E3A8A] disabled:bg-slate-100"
                      >
                        <option value="On Track">On Track</option>
                        <option value="At Risk">At Risk</option>
                        <option value="Delayed">Delayed</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={!canModifyWorkflow}
                      className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      Save Compensation &amp; R&amp;R Update
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 4: DOCUMENTS & AUDIT TRAIL */}
              {drawerTab === "documents" && (
                <div className="space-y-6">
                  {/* Document Repository */}
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          Versioned Statutory Document Repository
                        </h4>
                        <p className="text-xs text-slate-500">
                          Uploading an existing title automatically increments its semantic version (e.g. v1.0 → v1.1)
                        </p>
                      </div>
                    </div>

                    {canUploadDoc && (
                      <form
                        onSubmit={handleUploadDoc}
                        className="mb-4 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                      >
                        <input
                          type="text"
                          value={newDocTitle}
                          onChange={(e) => setNewDocTitle(e.target.value)}
                          placeholder="e.g., Section 11 Preliminary Notification or SIA Addendum"
                          className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#1E3A8A]"
                        />
                        <button
                          type="submit"
                          disabled={!newDocTitle.trim()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-900 disabled:bg-slate-300"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Upload Document Version
                        </button>
                      </form>
                    )}

                    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                      {activeProposal.documents.map((doc) => (
                        <div
                          key={doc.docId}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                        >
                          <div className="flex items-start gap-3">
                            <div className="rounded-lg bg-blue-50 p-2 text-[#1E3A8A]">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900">
                                  {doc.title}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1E3A8A]">
                                  {doc.version}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                Updated by {doc.updatedBy} · {doc.docId}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500">
                            {doc.timestamp}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Immutable Chronological Audit Log */}
                  <div>
                    <div className="mb-3 flex items-center gap-2">
                      <History className="h-4 w-4 text-[#1E3A8A]" />
                      <h4 className="text-sm font-bold text-slate-900">
                        Immutable Chronological Audit Trail ({proposalAuditLogs.length})
                      </h4>
                    </div>

                    {proposalAuditLogs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                        No session events recorded for this proposal yet. Stage transitions, parcel verifications, and compensation updates appear here automatically.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {proposalAuditLogs.map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">
                                {entry.action}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">
                                {entry.timestamp}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-600">{entry.details}</p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              Actor: {entry.performedBy} ({entry.role})
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
