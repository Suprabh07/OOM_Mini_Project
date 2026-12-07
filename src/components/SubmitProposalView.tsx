import React, { useState } from "react";
import {
  CheckCircle2,
  FilePlus2,
  Lock,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { INDIAN_STATES, STATE_SAMPLE_COORDS } from "../data/mockData";
import { AcquisitionProposal, LandParcel, UserRole } from "../types";
import { canPerformAction } from "../utils/workflow";

interface SubmitProposalViewProps {
  role: UserRole;
  existingCount: number;
  onSubmitProposal: (proposal: AcquisitionProposal) => void;
  onSwitchRole: (role: UserRole) => void;
  onNavigateToProposal: (proposalId: string) => void;
  onNavigateToDashboard: () => void;
}

interface DraftParcelRow {
  surveyNo: string;
  village: string;
  areaHectares: string;
  lat: string;
  lng: string;
}

export const SubmitProposalView: React.FC<SubmitProposalViewProps> = ({
  role,
  existingCount,
  onSubmitProposal,
  onSwitchRole,
  onNavigateToProposal,
  onNavigateToDashboard,
}) => {
  const canSubmit = canPerformAction(role, "submit");

  const [projectName, setProjectName] = useState("");
  const [requiringBody, setRequiringBody] = useState("NHAI");
  const [stateName, setStateName] = useState<string>("Karnataka");
  const [districtName, setDistrictName] = useState("Bengaluru Rural");
  const [targetCompletionDate, setTargetCompletionDate] = useState("2027-06-30");
  const [affectedFamilies, setAffectedFamilies] = useState("120");
  const [displacedFamilies, setDisplacedFamilies] = useState("24");
  const [assessedCompensationCr, setAssessedCompensationCr] = useState("245.5");
  const [initialDocTitle, setInitialDocTitle] = useState(
    "Preliminary DPR & Land Requisition Schedule"
  );

  const [parcelRows, setParcelRows] = useState<DraftParcelRow[]>([
    {
      surveyNo: "142/1A",
      village: "Hoskote",
      areaHectares: "32.5",
      lat: "13.0827",
      lng: "77.7980",
    },
  ]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdProposalId, setCreatedProposalId] = useState<string | null>(null);

  const handleStateChange = (nextState: string) => {
    setStateName(nextState);
    const sample = STATE_SAMPLE_COORDS[nextState];
    if (sample) {
      setDistrictName(sample.district);
    }
  };

  const handleAddParcelRow = () => {
    const sample = STATE_SAMPLE_COORDS[stateName] ?? STATE_SAMPLE_COORDS["Karnataka"];
    const jitterLat = (Math.random() - 0.5) * 0.14;
    const jitterLng = (Math.random() - 0.5) * 0.14;
    setParcelRows((prev) => [
      ...prev,
      {
        surveyNo: `${150 + prev.length * 11}/${prev.length + 1}B`,
        village: sample.village,
        areaHectares: "24.0",
        lat: (sample.lat + jitterLat).toFixed(4),
        lng: (sample.lng + jitterLng).toFixed(4),
      },
    ]);
  };

  const handleAutoFillCoordinates = () => {
    const sample = STATE_SAMPLE_COORDS[stateName] ?? STATE_SAMPLE_COORDS["Karnataka"];
    setDistrictName(sample.district);
    setParcelRows((prev) =>
      prev.map((row, idx) => ({
        ...row,
        village: row.village || sample.village,
        lat: (sample.lat + idx * 0.045).toFixed(4),
        lng: (sample.lng + idx * 0.055).toFixed(4),
      }))
    );
  };

  const handleRemoveRow = (idx: number) => {
    if (parcelRows.length <= 1) return;
    setParcelRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateRow = (idx: number, field: keyof DraftParcelRow, value: string) => {
    setParcelRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!canSubmit) {
      setErrorMsg(
        "Switch active role to 'Requiring Body (Project Agency)' to submit a new acquisition proposal."
      );
      return;
    }

    if (!projectName.trim() || !requiringBody.trim() || !districtName.trim()) {
      setErrorMsg("Please fill in Project Name, Requiring Body, and District.");
      return;
    }

    const parsedParcels: LandParcel[] = [];
    for (let i = 0; i < parcelRows.length; i++) {
      const r = parcelRows[i];
      const area = Number(r.areaHectares);
      const lat = Number(r.lat);
      const lng = Number(r.lng);
      if (!r.surveyNo.trim() || !r.village.trim() || isNaN(area) || area <= 0) {
        setErrorMsg(`Parcel row #${i + 1} requires valid Survey No, Village, and Area (Ha > 0).`);
        return;
      }
      if (isNaN(lat) || isNaN(lng)) {
        setErrorMsg(`Parcel row #${i + 1} requires valid numeric Latitude and Longitude.`);
        return;
      }
      parsedParcels.push({
        parcelId: `SUR-${r.surveyNo.trim()}`,
        surveyNo: r.surveyNo.trim(),
        village: r.village.trim(),
        areaHectares: Number(area.toFixed(2)),
        lat,
        lng,
        cadastralVerified: false,
        fieldVerified: false,
        possessionStatus: "Pending",
      });
    }

    const totalProposedHa = Number(
      parsedParcels.reduce((s, p) => s + p.areaHectares, 0).toFixed(2)
    );

    const stateCode = stateName
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
    const seq = String(existingCount + 1).padStart(3, "0");
    const proposalId = `LA-${stateCode}-2026-${seq}`;

    const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

    const newProposal: AcquisitionProposal = {
      proposalId,
      projectName: projectName.trim(),
      requiringBody: requiringBody.trim(),
      stateName,
      districtName: districtName.trim(),
      proposedAreaHa: totalProposedHa,
      notifiedAreaHa: 0,
      acquiredAreaHa: 0,
      assessedCompensationCr: Math.max(0, Number(assessedCompensationCr) || 0),
      disbursedCompensationCr: 0,
      affectedFamilies: Math.max(0, Math.round(Number(affectedFamilies) || 0)),
      displacedFamilies: Math.max(0, Math.round(Number(displacedFamilies) || 0)),
      rrStatus: "Not Started",
      possessionStatus: "Pending",
      status: "DraftProposal",
      targetCompletionDate,
      delayRisk: "On Track",
      parcels: parsedParcels,
      documents: [
        {
          docId: `DOC-${stateCode}-${seq}`,
          title: initialDocTitle.trim() || "Initial Acquisition Requisition",
          version: "v1.0",
          updatedBy: requiringBody.trim(),
          timestamp: nowStamp,
        },
      ],
    };

    onSubmitProposal(newProposal);
    setCreatedProposalId(proposalId);
    setProjectName("");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Submit New Land Acquisition Proposal
            </h2>
            <p className="text-xs text-slate-500">
              Requiring Body intake portal — creates a DraftProposal with geo-tagged survey parcels &amp; v1.0 dossier
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1E3A8A]">
            <FilePlus2 className="h-3.5 w-3.5" />
            RFCTLARR Intake Form
          </span>
        </div>
      </div>

      {!canSubmit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Current role is <strong>{role}</strong>. Only a{" "}
              <strong>Requiring Body (Project Agency)</strong> can submit new acquisition proposals.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSwitchRole("Requiring Body (Project Agency)")}
            className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900"
          >
            Switch to Requiring Body
          </button>
        </div>
      )}

      {createdProposalId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div>
              <div className="font-bold">
                Proposal {createdProposalId} submitted successfully!
              </div>
              <div className="text-emerald-800">
                Initial v1.0 document, geo-tagged parcels, and Audit Trail entry are now live across Dashboard &amp; GIS Map.
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onNavigateToDashboard}
              className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              View Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigateToProposal(createdProposalId)}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
            >
              Open in Workflow
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Section 1: Project & Jurisdiction */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">
            1. Project &amp; Jurisdiction Details
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Infrastructure Project Name *
              </label>
              <input
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., Pune–Nashik Semi High-Speed Rail Corridor"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Requiring Body / Agency *
              </label>
              <input
                type="text"
                required
                value={requiringBody}
                onChange={(e) => setRequiringBody(e.target.value)}
                placeholder="e.g., NHAI, BMRCL, Ministry of Railways"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                State / Union Territory *
              </label>
              <select
                value={stateName}
                onChange={(e) => handleStateChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E3A8A]"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                District *
              </label>
              <input
                type="text"
                required
                value={districtName}
                onChange={(e) => setDistrictName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Target Completion Date *
              </label>
              <input
                type="date"
                required
                value={targetCompletionDate}
                onChange={(e) => setTargetCompletionDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Dynamic Land Parcel Rows */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <MapPin className="h-4 w-4 text-[#1E3A8A]" />
                <span>2. Geo-Tagged Land Parcel Schedule</span>
              </h3>
              <p className="text-xs text-slate-500">
                Add survey numbers with area (Ha) and WGS84 coordinates for GIS mapping
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleAutoFillCoordinates}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Auto-Fill Sample Coordinates
              </button>
              <button
                type="button"
                onClick={handleAddParcelRow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Land Parcel
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {parcelRows.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-6"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Survey No.
                  </label>
                  <input
                    type="text"
                    value={row.surveyNo}
                    onChange={(e) => updateRow(idx, "surveyNo", e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Village
                  </label>
                  <input
                    type="text"
                    value={row.village}
                    onChange={(e) => updateRow(idx, "village", e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Area (Ha)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={row.areaHectares}
                    onChange={(e) => updateRow(idx, "areaHectares", e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={row.lat}
                    onChange={(e) => updateRow(idx, "lat", e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={row.lng}
                    onChange={(e) => updateRow(idx, "lng", e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div className="flex items-end justify-end">
                  <button
                    type="button"
                    disabled={parcelRows.length <= 1}
                    onClick={() => handleRemoveRow(idx)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Socio-Economic & Financial Estimates */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-slate-900">
            3. Compensation Estimate, Family Impact &amp; Initial Document
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Affected Families (Est.)
              </label>
              <input
                type="number"
                min="0"
                value={affectedFamilies}
                onChange={(e) => setAffectedFamilies(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Displaced Families (Est.)
              </label>
              <input
                type="number"
                min="0"
                value={displacedFamilies}
                onChange={(e) => setDisplacedFamilies(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Assessed Compensation (₹ Cr)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={assessedCompensationCr}
                onChange={(e) => setAssessedCompensationCr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">
                Initial Statutory Document Title (v1.0)
              </label>
              <input
                type="text"
                value={initialDocTitle}
                onChange={(e) => setInitialDocTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <div className="text-xs text-slate-600">
              Total Scheduled Area:{" "}
              <strong className="text-slate-900 tabular-nums">
                {parcelRows
                  .reduce((s, r) => s + (Number(r.areaHectares) || 0), 0)
                  .toFixed(2)}{" "}
                Ha
              </strong>{" "}
              across {parcelRows.length} parcel(s)
            </div>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <FilePlus2 className="h-4 w-4" />
              Submit Acquisition Proposal
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
