import {
  AcquisitionProposal,
  DelayRisk,
  LandParcel,
  UserRole,
  WorkflowStage,
} from "../types";

export const WORKFLOW_STAGES: {
  key: WorkflowStage;
  label: string;
  shortLabel: string;
  sectionRef: string;
  description: string;
}[] = [
  {
    key: "DraftProposal",
    label: "Draft Proposal",
    shortLabel: "Draft",
    sectionRef: "Sec. 4 / DPR",
    description: "Requiring Body prepares project alignment, SIA outline & parcel schedule.",
  },
  {
    key: "UnderVerification",
    label: "Under Verification",
    shortLabel: "Verification",
    sectionRef: "Bhoomi / Cadastral",
    description: "Cadastral API sync & GPS field verification of all scheduled land parcels.",
  },
  {
    key: "NotificationSent",
    label: "Notification Sent",
    shortLabel: "Notified",
    sectionRef: "Sec. 11 / Sec. 19",
    description: "Preliminary & declaration statutory notifications published in Gazette.",
  },
  {
    key: "AwardDeclared",
    label: "Award Declared",
    shortLabel: "Award",
    sectionRef: "Sec. 23 / 30",
    description: "Collector declares compensation award & solatium assessment.",
  },
  {
    key: "CompensationAndRR",
    label: "Compensation & R&R",
    shortLabel: "Comp. & R&R",
    sectionRef: "Sec. 31 / Sch. II",
    description: "DBT compensation disbursement & Rehabilitation & Resettlement execution.",
  },
  {
    key: "PossessionTaken",
    label: "Possession Taken",
    shortLabel: "Possession",
    sectionRef: "Sec. 38",
    description: "Physical possession handed over to Requiring Body with mutation update.",
  },
  {
    key: "AcquisitionClosed",
    label: "Acquisition Closed",
    shortLabel: "Closed",
    sectionRef: "Final RoR",
    description: "All parcels vested, R&R milestones closed & RoR transferred.",
  },
];

export const STAGE_INDEX: Record<WorkflowStage, number> = WORKFLOW_STAGES.reduce(
  (acc, s, idx) => {
    acc[s.key] = idx;
    return acc;
  },
  {} as Record<WorkflowStage, number>
);

export function getStageMeta(stage: WorkflowStage) {
  return WORKFLOW_STAGES.find((s) => s.key === stage) ?? WORKFLOW_STAGES[0];
}

export function getNextStage(stage: WorkflowStage): WorkflowStage | null {
  const idx = STAGE_INDEX[stage];
  if (idx < 0 || idx >= WORKFLOW_STAGES.length - 1) return null;
  return WORKFLOW_STAGES[idx + 1].key;
}

export interface StageValidationResult {
  canAdvance: boolean;
  nextStage: WorkflowStage | null;
  reason?: string;
  checklist: { label: string; met: boolean }[];
}

/**
 * Validates state-machine transition prerequisites for an AcquisitionProposal.
 */
export function validateStageTransition(
  proposal: AcquisitionProposal
): StageValidationResult {
  const nextStage = getNextStage(proposal.status);
  if (!nextStage) {
    return {
      canAdvance: false,
      nextStage: null,
      reason: "Proposal has reached final stage (AcquisitionClosed).",
      checklist: [{ label: "All statutory stages completed", met: true }],
    };
  }

  const allCadastral =
    proposal.parcels.length > 0 &&
    proposal.parcels.every((p) => p.cadastralVerified);
  const allField =
    proposal.parcels.length > 0 &&
    proposal.parcels.every((p) => p.fieldVerified);
  const allAcquired =
    proposal.parcels.length > 0 &&
    proposal.parcels.every((p) => p.possessionStatus === "Acquired");

  switch (proposal.status) {
    case "DraftProposal": {
      const hasParcels = proposal.parcels.length > 0;
      const hasDocs = proposal.documents.length > 0;
      const met = hasParcels && hasDocs;
      return {
        canAdvance: met,
        nextStage,
        reason: met
          ? undefined
          : "Attach at least 1 land parcel and 1 proposal document before initiating verification.",
        checklist: [
          { label: "At least 1 geo-tagged parcel linked", met: hasParcels },
          { label: "Initial proposal document uploaded", met: hasDocs },
        ],
      };
    }

    case "UnderVerification": {
      const met = allCadastral && allField;
      return {
        canAdvance: met,
        nextStage,
        reason: met
          ? undefined
          : "Cannot issue statutory notification until Cadastral API sync and GPS Field Verification are completed for all parcels.",
        checklist: [
          {
            label: `Cadastral API synced (${proposal.parcels.filter((p) => p.cadastralVerified).length}/${proposal.parcels.length} parcels)`,
            met: allCadastral,
          },
          {
            label: `GPS field verification completed (${proposal.parcels.filter((p) => p.fieldVerified).length}/${proposal.parcels.length} parcels)`,
            met: allField,
          },
        ],
      };
    }

    case "NotificationSent": {
      const hasNotified = proposal.notifiedAreaHa > 0;
      return {
        canAdvance: hasNotified,
        nextStage,
        reason: hasNotified
          ? undefined
          : "Notified area (Ha) must be recorded before declaring Compensation Award.",
        checklist: [
          { label: "Preliminary / Sec. 11 notification area > 0 Ha", met: hasNotified },
        ],
      };
    }

    case "AwardDeclared": {
      const hasAssessment = proposal.assessedCompensationCr > 0;
      return {
        canAdvance: hasAssessment,
        nextStage,
        reason: hasAssessment
          ? undefined
          : "Assessed compensation amount (₹ Cr) must be greater than zero.",
        checklist: [
          {
            label: `Compensation award assessed (₹${proposal.assessedCompensationCr.toFixed(2)} Cr)`,
            met: hasAssessment,
          },
        ],
      };
    }

    case "CompensationAndRR": {
      const hasDisbursal = proposal.disbursedCompensationCr > 0;
      const rrStartedOrDone = proposal.rrStatus !== "Not Started";
      const met = hasDisbursal && rrStartedOrDone;
      return {
        canAdvance: met,
        nextStage,
        reason: met
          ? undefined
          : "Disburse compensation (> ₹0 Cr) and initiate R&R milestones before recording possession.",
        checklist: [
          {
            label: `Compensation disbursed (₹${proposal.disbursedCompensationCr.toFixed(2)} Cr)`,
            met: hasDisbursal,
          },
          {
            label: `R&R status initiated (${proposal.rrStatus})`,
            met: rrStartedOrDone,
          },
        ],
      };
    }

    case "PossessionTaken": {
      const rrDone = proposal.rrStatus === "Completed";
      const met = allAcquired && rrDone;
      return {
        canAdvance: met,
        nextStage,
        reason: met
          ? undefined
          : "All parcels must be marked Acquired and R&R Status must be Completed to close acquisition.",
        checklist: [
          {
            label: `All parcels possession acquired (${proposal.parcels.filter((p) => p.possessionStatus === "Acquired").length}/${proposal.parcels.length})`,
            met: allAcquired,
          },
          {
            label: `R&R milestones completed (${proposal.rrStatus})`,
            met: rrDone,
          },
        ],
      };
    }

    default:
      return {
        canAdvance: false,
        nextStage: null,
        checklist: [],
      };
  }
}

/**
 * Recalculates acquiredAreaHa and possessionStatus from parcel list.
 */
export function deriveProposalFromParcels(
  proposal: AcquisitionProposal,
  parcels: LandParcel[]
): AcquisitionProposal {
  const proposedAreaHa = Number(
    parcels.reduce((sum, p) => sum + p.areaHectares, 0).toFixed(2)
  );
  const acquiredAreaHa = Number(
    parcels
      .filter((p) => p.possessionStatus === "Acquired")
      .reduce((sum, p) => sum + p.areaHectares, 0)
      .toFixed(2)
  );
  const acquiredCount = parcels.filter(
    (p) => p.possessionStatus === "Acquired"
  ).length;

  let possessionStatus = proposal.possessionStatus;
  if (parcels.length > 0) {
    if (acquiredCount === 0) possessionStatus = "Pending";
    else if (acquiredCount === parcels.length)
      possessionStatus = "Possession Taken";
    else possessionStatus = "Partial";
  }

  return {
    ...proposal,
    parcels,
    proposedAreaHa: proposedAreaHa > 0 ? proposedAreaHa : proposal.proposedAreaHa,
    acquiredAreaHa,
    possessionStatus,
  };
}

export type MapColorCategory = "blue" | "amber" | "green" | "red";

export function getParcelMapCategory(
  proposal: AcquisitionProposal,
  parcel: LandParcel
): MapColorCategory {
  if (proposal.delayRisk === "Delayed") {
    return "red";
  }
  if (
    proposal.status === "PossessionTaken" ||
    proposal.status === "AcquisitionClosed" ||
    parcel.possessionStatus === "Acquired"
  ) {
    return "green";
  }
  if (
    proposal.status === "AwardDeclared" ||
    proposal.status === "CompensationAndRR"
  ) {
    return "amber";
  }
  return "blue";
}

export const MAP_CATEGORY_META: Record<
  MapColorCategory,
  { label: string; color: string; stroke: string; badgeClass: string }
> = {
  blue: {
    label: "Verification / Notified",
    color: "#2563EB",
    stroke: "#1E3A8A",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  amber: {
    label: "Award / Compensation & R&R",
    color: "#D97706",
    stroke: "#92400E",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  green: {
    label: "Possession Taken / Closed",
    color: "#059669",
    stroke: "#065F46",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  red: {
    label: "Delayed / Attention Required",
    color: "#DC2626",
    stroke: "#991B1B",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
};

export function canPerformAction(
  role: UserRole,
  action: "submit" | "verify_and_workflow" | "upload_doc" | "export_mis"
): boolean {
  if (action === "export_mis") {
    return role === "Central / State Decision Maker" || role === "Acquiring Authority / Field Officer";
  }
  if (action === "submit") {
    return role === "Requiring Body (Project Agency)";
  }
  if (action === "upload_doc") {
    return (
      role === "Requiring Body (Project Agency)" ||
      role === "Acquiring Authority / Field Officer"
    );
  }
  if (action === "verify_and_workflow") {
    return role === "Acquiring Authority / Field Officer";
  }
  return false;
}

export function getProjectedTimelineInfo(proposal: AcquisitionProposal): {
  projectedDate: string;
  varianceDays: number;
  riskScore: "Low" | "Medium" | "High";
  completionPct: number;
} {
  const stageIdx = STAGE_INDEX[proposal.status];
  const completionPct = Math.round(((stageIdx + 1) / WORKFLOW_STAGES.length) * 100);

  let varianceDays = 0;
  let riskScore: "Low" | "Medium" | "High" = "Low";

  if (proposal.delayRisk === "At Risk") {
    varianceDays = 42;
    riskScore = "Medium";
  } else if (proposal.delayRisk === "Delayed") {
    varianceDays = 108;
    riskScore = "High";
  } else if (proposal.status === "AcquisitionClosed") {
    varianceDays = -12;
    riskScore = "Low";
  }

  const target = new Date(proposal.targetCompletionDate + "T00:00:00Z");
  const projected = new Date(target.getTime() + varianceDays * 86400000);
  const projectedDate = projected.toISOString().slice(0, 10);

  return {
    projectedDate,
    varianceDays,
    riskScore,
    completionPct,
  };
}

export function formatCurrencyCr(val: number): string {
  return `₹${val.toLocaleString("en-IN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })} Cr`;
}

export function getRiskBadgeClasses(risk: DelayRisk): string {
  switch (risk) {
    case "On Track":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "At Risk":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Delayed":
      return "bg-red-50 text-red-700 border-red-200";
  }
}

export function getStageBadgeClasses(stage: WorkflowStage): string {
  switch (stage) {
    case "DraftProposal":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "UnderVerification":
    case "NotificationSent":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "AwardDeclared":
    case "CompensationAndRR":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "PossessionTaken":
    case "AcquisitionClosed":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
}
