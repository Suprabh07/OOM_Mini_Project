import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Info } from "lucide-react";
import { DashboardView } from "./components/DashboardView";
import { GisMapView } from "./components/GisMapView";
import { Header } from "./components/Header";
import { MisReportsView } from "./components/MisReportsView";
import { ProposalsView } from "./components/ProposalsView";
import { Sidebar } from "./components/Sidebar";
import { SubmitProposalView } from "./components/SubmitProposalView";
import { INITIAL_AUDIT_LOGS, INITIAL_PROPOSALS } from "./data/mockData";
import {
  AcquisitionProposal,
  ActiveView,
  AuditLogEntry,
  DelayRisk,
  ParcelPossessionStatus,
  ProposalFilters,
  ProposalPossessionStatus,
  RRStatus,
  UserRole,
} from "./types";
import {
  deriveProposalFromParcels,
  getStageMeta,
  validateStageTransition,
} from "./utils/workflow";

const STORAGE_PROPOSALS_KEY = "sih26016_nlams_proposals_v1";
const STORAGE_AUDIT_KEY = "sih26016_nlams_audit_v1";
const STORAGE_ROLE_KEY = "sih26016_nlams_role_v1";

function nowStamp(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min} IST`;
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function incrementSemver(version: string): string {
  const match = version.match(/^v(\d+)\.(\d+)$/i);
  if (!match) return "v1.1";
  const major = Number(match[1]);
  const minor = Number(match[2]) + 1;
  return `v${major}.${minor}`;
}

export function App() {
  const [proposals, setProposals] = useState<AcquisitionProposal[]>(() =>
    loadStored(STORAGE_PROPOSALS_KEY, INITIAL_PROPOSALS)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadStored(STORAGE_AUDIT_KEY, INITIAL_AUDIT_LOGS)
  );
  const [role, setRole] = useState<UserRole>(() =>
    loadStored(STORAGE_ROLE_KEY, "Central / State Decision Maker")
  );

  const [activeView, setActiveView] = useState<ActiveView>("dashboard");
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProposalFilters>({
    state: "ALL",
    project: "ALL",
    stage: "ALL",
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROPOSALS_KEY, JSON.stringify(proposals));
    } catch {
      // Ignore storage quota errors
    }
  }, [proposals]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUDIT_KEY, JSON.stringify(auditLogs));
    } catch {
      // Ignore storage quota errors
    }
  }, [auditLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ROLE_KEY, JSON.stringify(role));
    } catch {
      // Ignore storage quota errors
    }
  }, [role]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const appendAudit = (
    proposalId: string,
    projectName: string,
    action: string,
    details: string,
    actorRole: UserRole = role
  ) => {
    const entry: AuditLogEntry = {
      id: `AUD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
      proposalId,
      projectName,
      action,
      details,
      performedBy:
        actorRole === "Acquiring Authority / Field Officer"
          ? "SLAO / Field Officer"
          : actorRole === "Requiring Body (Project Agency)"
          ? "Project Agency Rep"
          : "Decision Maker",
      role: actorRole,
      timestamp: nowStamp(),
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  const handleOpenProposal = (proposalId: string) => {
    setSelectedProposalId(proposalId);
    setActiveView("proposals");
  };

  const handleResetDemoData = () => {
    setProposals(INITIAL_PROPOSALS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setFilters({ state: "ALL", project: "ALL", stage: "ALL" });
    setSelectedProposalId(null);
    try {
      localStorage.removeItem(STORAGE_PROPOSALS_KEY);
      localStorage.removeItem(STORAGE_AUDIT_KEY);
    } catch {
      // Ignore storage error
    }
    showToast("Demo data restored to initial SIH26016 baseline.");
  };

  const handleAdvanceStage = (proposalId: string) => {
    const target = proposals.find((p) => p.proposalId === proposalId);
    if (!target) return;

    const validation = validateStageTransition(target);
    if (!validation.canAdvance || !validation.nextStage) {
      showToast(validation.reason ?? "Stage prerequisites not satisfied.");
      return;
    }

    const nextStage = validation.nextStage;
    const stamp = nowStamp();

    setProposals((prev) =>
      prev.map((p) => {
        if (p.proposalId !== proposalId) return p;
        let updated: AcquisitionProposal = { ...p, status: nextStage };

        if (nextStage === "NotificationSent") {
          updated.notifiedAreaHa = p.proposedAreaHa;
          updated.documents = [
            ...p.documents,
            {
              docId: `DOC-${Date.now().toString().slice(-4)}`,
              title: "Section 11 Preliminary Notification",
              version: "v1.0",
              updatedBy: "Acquiring Authority / SLAO",
              timestamp: stamp,
            },
          ];
        } else if (nextStage === "AwardDeclared") {
          updated.documents = [
            ...p.documents,
            {
              docId: `DOC-${Date.now().toString().slice(-4)}`,
              title: "Award Declaration Order (Sec. 23)",
              version: "v1.0",
              updatedBy: "District Collector / SLAO",
              timestamp: stamp,
            },
          ];
        } else if (nextStage === "PossessionTaken") {
          const acquiredParcels = p.parcels.map((pr) => ({
            ...pr,
            possessionStatus: "Acquired" as const,
          }));
          updated = deriveProposalFromParcels(updated, acquiredParcels);
          updated.possessionStatus = "Possession Taken";
        } else if (nextStage === "AcquisitionClosed") {
          updated.rrStatus = "Completed";
          updated.possessionStatus = "Possession Taken";
          updated.delayRisk = "On Track";
        }

        return updated;
      })
    );

    appendAudit(
      proposalId,
      target.projectName,
      `Stage Transition → ${nextStage}`,
      `Advanced workflow from ${getStageMeta(target.status).label} to ${getStageMeta(nextStage).label}.`
    );
    showToast(`${proposalId} advanced to ${getStageMeta(nextStage).label}.`);
  };

  const handleToggleParcelCadastral = (proposalId: string, parcelId: string) => {
    const target = proposals.find((p) => p.proposalId === proposalId);
    if (!target) return;
    const parcel = target.parcels.find((pr) => pr.parcelId === parcelId);
    if (!parcel) return;
    const nextState = !parcel.cadastralVerified;

    setProposals((prev) =>
      prev.map((p) => {
        if (p.proposalId !== proposalId) return p;
        const nextParcels = p.parcels.map((pr) =>
          pr.parcelId === parcelId ? { ...pr, cadastralVerified: nextState } : pr
        );
        return { ...p, parcels: nextParcels };
      })
    );

    appendAudit(
      proposalId,
      target.projectName,
      nextState ? "Cadastral API Synced" : "Cadastral Sync Reset",
      `Parcel ${parcelId} (Survey ${parcel.surveyNo}) marked ${
        nextState ? "Cadastral Synced" : "Pending Sync"
      }.`
    );
  };

  const handleToggleParcelField = (proposalId: string, parcelId: string) => {
    const target = proposals.find((p) => p.proposalId === proposalId);
    if (!target) return;
    const parcel = target.parcels.find((pr) => pr.parcelId === parcelId);
    if (!parcel) return;
    const nextState = !parcel.fieldVerified;

    setProposals((prev) =>
      prev.map((p) => {
        if (p.proposalId !== proposalId) return p;
        const nextParcels = p.parcels.map((pr) =>
          pr.parcelId === parcelId ? { ...pr, fieldVerified: nextState } : pr
        );
        return { ...p, parcels: nextParcels };
      })
    );

    appendAudit(
      proposalId,
      target.projectName,
      nextState ? "Field GPS Verified" : "Field Verification Reset",
      `Parcel ${parcelId} (${parcel.lat.toFixed(4)}, ${parcel.lng.toFixed(4)}) marked ${
        nextState ? "GPS Field Verified" : "Pending Survey"
      }.`
    );
  };

  const handleToggleParcelPossession = (proposalId: string, parcelId: string) => {
    const target = proposals.find((p) => p.proposalId === proposalId);
    if (!target) return;
    const parcel = target.parcels.find((pr) => pr.parcelId === parcelId);
    if (!parcel) return;
    const nextStatus: ParcelPossessionStatus =
      parcel.possessionStatus === "Acquired" ? "Pending" : "Acquired";

    setProposals((prev) =>
      prev.map((p) => {
        if (p.proposalId !== proposalId) return p;
        const nextParcels = p.parcels.map((pr) =>
          pr.parcelId === parcelId ? { ...pr, possessionStatus: nextStatus } : pr
        );
        return deriveProposalFromParcels(p, nextParcels);
      })
    );

    appendAudit(
      proposalId,
      target.projectName,
      `Parcel Possession → ${nextStatus}`,
      `Parcel ${parcelId} (${parcel.areaHectares} Ha) physical possession updated to ${nextStatus}.`
    );
  };

  const handleUpdateCompensationAndRR = (
    proposalId: string,
    updates: {
      disbursedCompensationCr: number;
      affectedFamilies: number;
      displacedFamilies: number;
      rrStatus: RRStatus;
      possessionStatus: ProposalPossessionStatus;
      delayRisk: DelayRisk;
    }
  ) => {
    const target = proposals.find((p) => p.proposalId === proposalId);
    if (!target) return;

    setProposals((prev) =>
      prev.map((p) =>
        p.proposalId === proposalId
          ? {
              ...p,
              ...updates,
            }
          : p
      )
    );

    appendAudit(
      proposalId,
      target.projectName,
      "Compensation & R&R Updated",
      `Disbursed ₹${updates.disbursedCompensationCr.toFixed(1)} Cr · R&R: ${
        updates.rrStatus
      } · Possession: ${updates.possessionStatus} · Risk: ${updates.delayRisk}.`
    );
    showToast(`Updated compensation & R&R metrics for ${proposalId}.`);
  };

  const handleUploadDocument = (proposalId: string, title: string) => {
    const target = proposals.find((p) => p.proposalId === proposalId);
    if (!target) return;

    const matchingDocs = target.documents.filter(
      (d) => d.title.toLowerCase() === title.toLowerCase()
    );
    const nextVersion =
      matchingDocs.length > 0
        ? incrementSemver(matchingDocs[matchingDocs.length - 1].version)
        : "v1.0";

    const newDoc = {
      docId: `DOC-${Date.now().toString().slice(-5)}`,
      title,
      version: nextVersion,
      updatedBy: role,
      timestamp: nowStamp(),
    };

    setProposals((prev) =>
      prev.map((p) =>
        p.proposalId === proposalId
          ? { ...p, documents: [...p.documents, newDoc] }
          : p
      )
    );

    appendAudit(
      proposalId,
      target.projectName,
      `Document Uploaded (${nextVersion})`,
      `Uploaded "${title}" (${nextVersion}).`
    );
    showToast(`Uploaded ${title} (${nextVersion}).`);
  };

  const handleSubmitProposal = (proposal: AcquisitionProposal) => {
    setProposals((prev) => [proposal, ...prev]);
    appendAudit(
      proposal.proposalId,
      proposal.projectName,
      "New Proposal Submitted",
      `Submitted ${proposal.proposedAreaHa} Ha across ${proposal.parcels.length} parcel(s) in ${proposal.districtName}, ${proposal.stateName}.`,
      "Requiring Body (Project Agency)"
    );
    showToast(`Submitted ${proposal.proposalId} (${proposal.projectName}).`);
  };

  const totalParcels = useMemo(
    () => proposals.reduce((s, p) => s + p.parcels.length, 0),
    [proposals]
  );

  const alertCount = useMemo(
    () =>
      proposals.filter(
        (p) => p.delayRisk === "Delayed" || p.delayRisk === "At Risk"
      ).length,
    [proposals]
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        role={role}
        onRoleChange={(next) => {
          setRole(next);
          showToast(`Active RBAC role switched to ${next}.`);
        }}
        onResetDemoData={handleResetDemoData}
        delayedCount={alertCount}
      />

      <div className="flex flex-1 flex-col lg:flex-row">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          role={role}
          proposalCount={proposals.length}
          parcelCount={totalParcels}
          alertCount={alertCount}
        />

        <main className="min-w-0 flex-1 p-4 lg:p-6">
          {activeView === "dashboard" && (
            <DashboardView
              proposals={proposals}
              filters={filters}
              onFiltersChange={setFilters}
              onOpenProposal={handleOpenProposal}
            />
          )}

          {activeView === "gis" && (
            <GisMapView
              proposals={proposals}
              onOpenProposal={handleOpenProposal}
            />
          )}

          {activeView === "proposals" && (
            <ProposalsView
              proposals={proposals}
              auditLogs={auditLogs}
              role={role}
              selectedProposalId={selectedProposalId}
              onSelectProposal={setSelectedProposalId}
              onAdvanceStage={handleAdvanceStage}
              onToggleParcelCadastral={handleToggleParcelCadastral}
              onToggleParcelField={handleToggleParcelField}
              onToggleParcelPossession={handleToggleParcelPossession}
              onUpdateCompensationAndRR={handleUpdateCompensationAndRR}
              onUploadDocument={handleUploadDocument}
              onSwitchRole={setRole}
            />
          )}

          {activeView === "submit" && (
            <SubmitProposalView
              role={role}
              existingCount={proposals.length}
              onSubmitProposal={handleSubmitProposal}
              onSwitchRole={setRole}
              onNavigateToProposal={handleOpenProposal}
              onNavigateToDashboard={() => setActiveView("dashboard")}
            />
          )}

          {activeView === "mis" && (
            <MisReportsView
              proposals={proposals}
              auditLogs={auditLogs}
              onOpenProposal={handleOpenProposal}
            />
          )}
        </main>
      </div>

      {/* Live Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0F172A] px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast}</span>
          <Info className="hidden" />
        </div>
      )}
    </div>
  );
}

export default App;
