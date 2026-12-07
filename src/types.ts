export type WorkflowStage =
  | "DraftProposal"
  | "UnderVerification"
  | "NotificationSent"
  | "AwardDeclared"
  | "CompensationAndRR"
  | "PossessionTaken"
  | "AcquisitionClosed";

export type RRStatus = "Not Started" | "In Progress" | "Completed";

export type ProposalPossessionStatus = "Pending" | "Partial" | "Possession Taken";

export type ParcelPossessionStatus = "Pending" | "Acquired";

export type DelayRisk = "On Track" | "At Risk" | "Delayed";

export type UserRole =
  | "Central / State Decision Maker"
  | "Requiring Body (Project Agency)"
  | "Acquiring Authority / Field Officer";

export type ActiveView =
  | "dashboard"
  | "gis"
  | "proposals"
  | "submit"
  | "mis";

export interface LandParcel {
  parcelId: string;
  surveyNo: string;
  village: string;
  areaHectares: number;
  lat: number;
  lng: number;
  cadastralVerified: boolean;
  fieldVerified: boolean;
  possessionStatus: ParcelPossessionStatus;
}

export interface DocumentVersion {
  docId: string;
  title: string;
  version: string;
  updatedBy: string;
  timestamp: string;
}

export interface AcquisitionProposal {
  proposalId: string;
  projectName: string;
  requiringBody: string;
  stateName: string;
  districtName: string;
  proposedAreaHa: number;
  notifiedAreaHa: number;
  acquiredAreaHa: number;
  assessedCompensationCr: number;
  disbursedCompensationCr: number;
  affectedFamilies: number;
  displacedFamilies: number;
  rrStatus: RRStatus;
  possessionStatus: ProposalPossessionStatus;
  status: WorkflowStage;
  targetCompletionDate: string;
  delayRisk: DelayRisk;
  delayRootCause?: string;
  recommendedAction?: string;
  parcels: LandParcel[];
  documents: DocumentVersion[];
}

export interface AuditLogEntry {
  id: string;
  proposalId: string;
  projectName: string;
  action: string;
  details: string;
  performedBy: string;
  role: UserRole;
  timestamp: string;
}

export interface ProposalFilters {
  state: string;
  project: string;
  stage: string;
}
