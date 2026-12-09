# National Land Acquisition & Management System (`NLAMS` — `SIH26016`)

An end-to-end digital monitoring, GIS parcel verification, and decision-support web portal built for **SIH26016: Real-Time National Land Acquisition & Management System** and Object-Oriented Modeling (OOM) showcase.

The application models the statutory Indian land acquisition lifecycle (aligned with **RFCTLARR Act** stages), enforces role-based access control (RBAC) across three administrative personas, visualizes geo-tagged land parcels across India on an interactive GIS map, tracks compensation & Rehabilitation and Resettlement (R&R) progress, maintains an immutable audit log with versioned statutory documents, and computes real-time national KPIs and predictive delay alerts.

---

## Table of Contents

1. [Project Overview & Objectives](#1-project-overview--objectives)
2. [Tech Stack](#2-tech-stack)
3. [Quick Start & Available Scripts](#3-quick-start--available-scripts)
4. [System Architecture & Data Flow](#4-system-architecture--data-flow)
5. [Object-Oriented Domain Model (`src/types.ts`)](#5-object-oriented-domain-model-srctypests)
6. [Workflow State Machine, RBAC & Business Rules (`src/utils/workflow.ts`)](#6-workflow-state-machine-rbac--business-rules-srcutilsworkflowts)
7. [Detailed Module & View Breakdown](#7-detailed-module--view-breakdown)
8. [Pre-Seeded Dataset (`src/data/mockData.ts`)](#8-pre-seeded-dataset-srcdatamockdatats)
9. [Complete File-by-File Reference](#9-complete-file-by-file-reference)
10. [Demo & Report Walkthrough Guide](#10-demo--report-walkthrough-guide)

---

## 1. Project Overview & Objectives

Land acquisition for national infrastructure corridors (expressways, freight railways, metro rail, solar parks, and airport links) often faces delays due to fragmented revenue records, manual field verification, compensation disbursement lags, and delayed R&R clearances.

**NLAMS (`SIH26016`)** solves this in a single-page React + TypeScript application with:
- **Real-Time Reactivity:** Every mutation—submitting a proposal, syncing cadastral records, verifying GPS coordinates, disbursing compensation, updating R&R status, or advancing a workflow stage—immediately updates the 8 National Dashboard KPIs, GIS Map pins/polygons, Predictive Timeline table, and Audit Trail.
- **Simulated RBAC:** Switch between **Central / State Decision Maker**, **Requiring Body (Project Agency)**, and **Acquiring Authority / Field Officer** directly from the top header.
- **Zero-Backend Persistence:** Seeded with realistic Indian infrastructure data and persisted automatically in browser `localStorage` with a one-click **Reset Demo Data** button.

---

## 2. Tech Stack

| Layer | Technology | Version / Role |
| :--- | :--- | :--- |
| **UI Framework** | React + TypeScript | `react@^18.3.1`, `react-dom@^18.3.1`, `typescript@~5.6.2` |
| **Build Tool** | Vite | `vite@^6.0.5`, `@vitejs/plugin-react@^4.3.4` |
| **Styling** | Tailwind CSS + PostCSS | `tailwindcss@^3.4.17`, `autoprefixer@^10.4.20`, `postcss@^8.4.49` |
| **Icons** | Lucide React | `lucide-react@^0.468.0` |
| **Interactive GIS Map** | Leaflet | `leaflet@^1.9.4`, `@types/leaflet@^1.9.16` |
| **Analytics & Charts** | Recharts | `recharts@^2.15.0` |
| **Persistence** | Browser `localStorage` | Persists proposals, audit logs, and active RBAC role |

---

## 3. Quick Start & Available Scripts

### Prerequisites
- **Node.js** (v18+ or v22+ recommended) and **npm**

### Run Locally
```bash
# 1. Install dependencies
npm install

# 2. Start Vite development server
npm run dev

# 3. Type-check and build production bundle (outputs to dist/)
npm run build

# 4. Preview production build locally
npm run preview
```

> **Note on Offline / Restricted Networks:** If OpenStreetMap tiles are blocked or offline, the GIS Map automatically detects tile errors and offers a one-click **Cadastral Grid Mode** so geo-tagged parcel polygons, markers, and the inspector side panel remain 100% functional.

---

## 4. System Architecture & Data Flow

`App.tsx` acts as the centralized state container and controller. It loads initial state from `localStorage` (falling back to `INITIAL_PROPOSALS` and `INITIAL_AUDIT_LOGS`), exposes domain action handlers down to the 5 views, and persists updates back to `localStorage`.

```text
                        ┌───────────────────────────────────────┐
                        │           src/App.tsx                 │
                        │  State: proposals, auditLogs, role,   │
                        │  activeView, selectedProposalId,      │
                        │  filters + localStorage persistence   │
                        └───────────────────┬───────────────────┘
                                            │
         ┌──────────────────┬───────────────┼───────────────┬──────────────────┐
         ▼                  ▼               ▼               ▼                  ▼
  DashboardView        GisMapView     ProposalsView   SubmitProposalView  MisReportsView
  (8 KPIs, BarChart,   (Leaflet Map,  (Table + 4-Tab  (3-Section Intake   (Delay Alerts,
   Pipeline, Table)     Inspector)     Drawer/State)   & Parcel Builder)   Timeline & CSV)
         │                  │               │               │                  │
         └──────────────────┴───────────────┴───────────────┴──────────────────┘
                                            │
                          ┌─────────────────┴─────────────────┐
                          ▼                                   ▼
                 src/utils/workflow.ts                src/data/mockData.ts
            (State Machine, Gate Validation,        (7 Indian Infra Projects,
             RBAC Checks, Parcel Aggregation,       5 Initial Audit Logs,
             Timeline & Map Categorization)         State Sample Coordinates)
```

### `localStorage` Keys Used
- `sih26016_nlams_proposals_v1`: Serialized array of `AcquisitionProposal` objects.
- `sih26016_nlams_audit_v1`: Serialized array of `AuditLogEntry` objects (newest first).
- `sih26016_nlams_role_v1`: Currently selected `UserRole`.

---

## 5. Object-Oriented Domain Model (`src/types.ts`)

All core entities and enumerated domain types map directly to an OOM class diagram:

### Core Interfaces

1. **`AcquisitionProposal`** (Aggregate Root)
   - `proposalId: string` — Unique statutory identifier (e.g., `"LA-KA-2026-001"`).
   - `projectName: string` — Infrastructure project title.
   - `requiringBody: string` — Sponsoring agency (e.g., `"NHAI"`, `"Ministry of Railways"`, `"MMRCL"`, `"SECI"`).
   - `stateName: string` & `districtName: string` — Jurisdiction.
   - `proposedAreaHa: number`, `notifiedAreaHa: number`, `acquiredAreaHa: number` — Land area metrics in hectares.
   - `assessedCompensationCr: number`, `disbursedCompensationCr: number` — Financial metrics in ₹ Crores.
   - `affectedFamilies: number`, `displacedFamilies: number` — Socio-economic impact counts.
   - `rrStatus: RRStatus` — `"Not Started" | "In Progress" | "Completed"`.
   - `possessionStatus: ProposalPossessionStatus` — `"Pending" | "Partial" | "Possession Taken"`.
   - `status: WorkflowStage` — Current state in the 7-stage acquisition lifecycle.
   - `targetCompletionDate: string` — Sanctioned target date (`YYYY-MM-DD`).
   - `delayRisk: DelayRisk` — `"On Track" | "At Risk" | "Delayed"`.
   - `delayRootCause?: string` & `recommendedAction?: string` — Optional diagnostic overrides for decision support.
   - `parcels: LandParcel[]` — Composition of scheduled survey parcels.
   - `documents: DocumentVersion[]` — Composition of versioned statutory documents.

2. **`LandParcel`** (Geo-Tagged Survey Unit)
   - `parcelId: string` (e.g., `"SUR-104/2A"`), `surveyNo: string`, `village: string`.
   - `areaHectares: number` — Parcel extent in hectares.
   - `lat: number`, `lng: number` — WGS84 centroid coordinates.
   - `cadastralVerified: boolean` — Indicates sync with state land record APIs (e.g., Bhoomi / ApnaKhata).
   - `fieldVerified: boolean` — Indicates on-ground GPS verification by Field Officer.
   - `possessionStatus: ParcelPossessionStatus` — `"Pending" | "Acquired"`.

3. **`DocumentVersion`** (Versioned Statutory Artifact)
   - `docId: string`, `title: string`, `version: string` (e.g., `"v1.0"`, `"v1.1"`), `updatedBy: string`, `timestamp: string`.

4. **`AuditLogEntry`** (Immutable Event Record)
   - `id: string`, `proposalId: string`, `projectName: string`, `action: string`, `details: string`, `performedBy: string`, `role: UserRole`, `timestamp: string`.

5. **Supporting Types**
   - `WorkflowStage`: 7 union literals from `"DraftProposal"` to `"AcquisitionClosed"`.
   - `UserRole`: `"Central / State Decision Maker" | "Requiring Body (Project Agency)" | "Acquiring Authority / Field Officer"`.
   - `ActiveView`: `"dashboard" | "gis" | "proposals" | "submit" | "mis"`.
   - `ProposalFilters`: `{ state: string; project: string; stage: string }`.

---

## 6. Workflow State Machine, RBAC & Business Rules (`src/utils/workflow.ts`)

### 7-Stage Acquisition State Machine (`WORKFLOW_STAGES`)

| # | Stage Key | Label | Statutory Ref | Transition Gate (`validateStageTransition`) | Automatic Side Effects on Advance (`App.tsx`) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `DraftProposal` | Draft Proposal | Sec. 4 / DPR | ≥ 1 geo-tagged parcel linked AND ≥ 1 document uploaded | Moves to `UnderVerification` |
| 2 | `UnderVerification` | Under Verification | Bhoomi / Cadastral | **All** parcels have `cadastralVerified === true` AND `fieldVerified === true` | Sets `notifiedAreaHa = proposedAreaHa` & appends `Section 11 Preliminary Notification (v1.0)` |
| 3 | `NotificationSent` | Notification Sent | Sec. 11 / Sec. 19 | `notifiedAreaHa > 0` | Appends `Award Declaration Order (Sec. 23) (v1.0)` |
| 4 | `AwardDeclared` | Award Declared | Sec. 23 / 30 | `assessedCompensationCr > 0` | Moves to `CompensationAndRR` |
| 5 | `CompensationAndRR` | Compensation & R&R | Sec. 31 / Sch. II | `disbursedCompensationCr > 0` AND `rrStatus !== "Not Started"` | Marks all parcels `Acquired`, recalculates `acquiredAreaHa`, sets `possessionStatus = "Possession Taken"` |
| 6 | `PossessionTaken` | Possession Taken | Sec. 38 | **All** parcels `possessionStatus === "Acquired"` AND `rrStatus === "Completed"` | Sets `rrStatus = "Completed"`, `possessionStatus = "Possession Taken"`, `delayRisk = "On Track"` |
| 7 | `AcquisitionClosed` | Acquisition Closed | Final RoR | Terminal state (`nextStage = null`) | Workflow complete |

### Simulated RBAC Matrix (`canPerformAction`)

| Role | View Analytics & MIS CSV | Submit New Proposal | Upload Documents | Verify Parcels, Advance Stage & Update Comp./R&R |
| :--- | :---: | :---: | :---: | :---: |
| **Central / State Decision Maker** | Yes (`export_mis`) | No | No | No (Read-only with 1-click switch prompt) |
| **Requiring Body (Project Agency)** | View only (MIS tab accessible) | Yes (`submit`) | Yes (`upload_doc`) | No |
| **Acquiring Authority / Field Officer** | Yes (`export_mis`) | No | Yes (`upload_doc`) | Yes (`verify_and_workflow`) |

### Key Helper Functions in `src/utils/workflow.ts`
- **`deriveProposalFromParcels(proposal, parcels)`**: Recomputes `proposedAreaHa` (sum of parcel areas), `acquiredAreaHa` (sum of `"Acquired"` parcels), and derives proposal `possessionStatus` (`"Pending"`, `"Partial"`, or `"Possession Taken"`).
- **`getParcelMapCategory(proposal, parcel)`**: Assigns GIS color category:
  - **Red (`red`)**: `proposal.delayRisk === "Delayed"`
  - **Green (`green`)**: `PossessionTaken`, `AcquisitionClosed`, or `parcel.possessionStatus === "Acquired"`
  - **Amber (`amber`)**: `AwardDeclared` or `CompensationAndRR`
  - **Blue (`blue`)**: `DraftProposal`, `UnderVerification`, or `NotificationSent`
- **`getProjectedTimelineInfo(proposal)`**: Calculates stage completion %, risk score (`Low`, `Medium`, `High`), day variance (`-12d` if closed, `0d` On Track, `+42d` At Risk, `+108d` Delayed), and `projectedDate`.
- **`formatCurrencyCr(val)`**: Formats Indian Rupee values in Crores (`₹... Cr`) with `en-IN` locale separators.

---

## 7. Detailed Module & View Breakdown

### Layout Shell (`Header.tsx` & `Sidebar.tsx`)
- **`Header.tsx`**: Sticky dark-navy (`#0F172A`) e-governance bar with tricolor top accent, `National Land Acquisition & Management System` title, `SIH26016` badge, live active delay alerts pill, **Active Role (RBAC)** selector dropdown, and **Reset Demo Data** button.
- **`Sidebar.tsx`**: Responsive navigation across the 5 views with live count badges (total proposals, total parcels, active delay alerts) and a **Role Capabilities** summary card.

### View 1: National Dashboard (`src/components/DashboardView.tsx`)
- **Filters Bar**: Filter all KPIs, charts, pipeline counts, and summary rows by **State / UT**, **Project** (dynamically scoped to selected State), and **Acquisition Stage**, with a **Clear** button.
- **8 Real-Time KPI Cards**:
  1. **Land Proposed vs. Acquired**: Acquired Ha vs. Proposed Ha + `% Acquired` progress bar.
  2. **Notifications Issued**: Count of proposals at or beyond `NotificationSent` + Notified Statutory Area (Ha).
  3. **Awards Declared**: Count & percentage of proposals at or beyond `AwardDeclared` + progress bar.
  4. **Compensation Disbursed**: `₹ Cr` disbursed vs. assessed + `% Disbursed` progress bar.
  5. **Physical Possession Status**: Acquired Ha (%) + count of `Complete` vs. `Partial` proposals.
  6. **Affected & Displaced Families**: Total affected families vs. displaced families count and ratio.
  7. **R&R Progress**: Weighted percentage (`Completed = 100%`, `In Progress = 50%`, `Not Started = 0%`) + completed count.
  8. **Timeline Adherence**: Percentage of projects `On Track` + active delay alert badge (`At Risk` + `Delayed`).
- **Visualizations & Summary**:
  - **State-wise Land Acquisition Progress (`Recharts` BarChart)**: Grouped comparison of `Proposed`, `Notified`, and `Acquired` hectares per State.
  - **Stage-wise Proposal Pipeline**: Interactive clickable list of all 7 workflow stages showing area (Ha) and count.
  - **Active Acquisition Proposals Summary Table**: Clickable rows that jump straight to that proposal's workflow drawer.

### View 2: GIS Parcel Map (`src/components/GisMapView.tsx`)
- **Leaflet Map**: Centered on India (`21.1458° N, 79.0882° E`, zoom `5`) using OpenStreetMap tiles plus a **Cadastral Grid Mode** toggle and automatic `tileerror` banner fallback.
- **Parcel Polygons & Markers**: Renders both a geo-scaled parcel polygon footprint (proportional to `areaHectares`) and a `circleMarker` with hover tooltips showing parcel ID, village, project, area, and status.
- **Controls**: Project filter dropdown (auto-flies to selected project), **Reset India View** button, color-coded status filter pills (`Blue`, `Amber`, `Green`, `Red`), and clickable parcel chips below the map.
- **Parcel Telemetry Side Panel**: Shows Parcel ID, Survey No., Village, District & State, Area (Ha), WGS84 coordinates, `Cadastral API Sync` badge, `Field GPS Verification` badge, `Parcel Possession` badge, Parent Proposal summary, **Zoom to Parcel**, and **View Proposal** button.

### View 3: Proposals & Workflow Management (`src/components/ProposalsView.tsx`)
- **Searchable, Filterable Registry**: Filter proposals by free-text search (ID, project, agency, district, state), State, and Stage.
- **4-Tab Slide-over Detail Drawer** (opened via **Manage / View Details**):
  1. **Workflow Stepper**: Horizontal 7-stage state diagram, current state description, live **Transition Gate Prerequisites** checklist, quick-jump remediation buttons (e.g., *Verify Parcels*, *Update R&R / Comp.*), and **Advance to [Next Stage]** button.
  2. **Parcels & Verification**: Per-parcel cards with toggles for **Sync Cadastral API**, **Mark Field Verified (GPS)**, and **Mark Possession Taken** (which dynamically recalculates proposal acquired area and possession status).
  3. **Compensation & R&R**: Form to update `Disbursed Compensation (₹ Cr)` (with a `Set 100%` helper), `R&R Milestone Status`, `Affected Families`, `Displaced Families`, `Physical Possession Status`, and `Schedule / Delay Risk Classification`.
  4. **Documents & Audit**: Lists statutory documents with semantic version tags (`v1.0`, `v1.1`, auto-incrementing when uploading a matching document title) alongside the proposal's immutable chronological **Audit Trail**.

### View 4: Submit New Proposal (`src/components/SubmitProposalView.tsx`)
- **RBAC Guard**: Requires `Requiring Body (Project Agency)` role (includes a 1-click role switch banner if another role is active).
- **3-Section Intake Form**:
  1. **Project & Jurisdiction Details**: Project Name, Requiring Body, State/UT dropdown (auto-populates sample district), District, Target Completion Date.
  2. **Geo-Tagged Land Parcel Schedule**: Dynamic add/remove parcel rows (Survey No., Village, Area Ha, Latitude, Longitude) plus an **Auto-Fill Sample Coordinates** helper powered by `STATE_SAMPLE_COORDS`.
  3. **Compensation Estimate, Family Impact & Initial Document**: Affected/Displaced family estimates, Assessed Compensation (`₹ Cr`), and initial `v1.0` document title.
- **Submission Behavior**: Computes `proposedAreaHa` from parcels, generates sequential ID `LA-<STATE_CODE>-2026-<SEQ>`, initializes `DraftProposal` with a `v1.0` document and audit log entry, and offers immediate links to Dashboard or Workflow Drawer.

### View 5: Decision Support, Alerts & MIS Reports (`src/components/MisReportsView.tsx`)
- **Automated Milestone & Delay Alerts Panel**: Surfaces every `At Risk` or `Delayed` proposal with root-cause tags (*Cadastral mismatch*, *Compensation disbursement lag*, *Pending R&R clearance*, *Field possession bottleneck*), recommended corrective action, and a **Resolve in Workflow** link.
- **Predictive Timeline Adherence & Risk Matrix**: Table comparing Target Date vs. Projected Date, day variance, stage progress %, and Risk Score (`Low`, `Medium`, `High`).
- **One-Click MIS Report Export (CSV)**: Generates and downloads `SIH26016_NLAMS_MIS_Report_<Scope>_<YYYY-MM-DD>.csv` containing 19 statutory columns for the active State filter.
- **Recent System-Wide Audit Events**: Displays the latest 8 system-wide audit entries.

---

## 8. Pre-Seeded Dataset (`src/data/mockData.ts`)

### Pre-Seeded Infrastructure Proposals (`INITIAL_PROPOSALS`)

| Proposal ID | Project Name | Requiring Body | State / District | Proposed / Acq. (Ha) | Assd. / Disb. (₹ Cr) | Stage | Risk |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `LA-KA-2026-001` | Bengaluru–Chennai Expressway Phase II | NHAI | Karnataka / Bengaluru Rural | 142.6 / 88.2 | 485.0 / 362.5 | `CompensationAndRR` | `At Risk` |
| `LA-GJ-2026-002` | Dedicated Freight Corridor – Gujarat Section | Ministry of Railways | Gujarat / Bharuch | 215.0 / 215.0 | 610.0 / 610.0 | `AcquisitionClosed` | `On Track` |
| `LA-MH-2026-003` | Metro Rail Phase 3 – Maharashtra | MMRCL | Maharashtra / Mumbai Suburban | 64.5 / 0.0 | 940.0 / 185.0 | `AwardDeclared` | `Delayed` |
| `LA-RJ-2026-004` | Solar Park Corridor – Rajasthan | SECI | Rajasthan / Jodhpur | 380.0 / 0.0 | 295.0 / 0.0 | `UnderVerification` | `Delayed` |
| `LA-TN-2026-005` | Chennai Peripheral Ring Road – Sec. III | TNRDC / NHAI | Tamil Nadu / Kancheepuram | 126.4 / 126.4 | 412.0 / 398.5 | `PossessionTaken` | `On Track` |
| `LA-UP-2026-006` | Noida International Airport Multimodal Link | YEIDA | Uttar Pradesh / Gautam Buddha Nagar | 94.0 / 0.0 | 530.0 / 0.0 | `NotificationSent` | `On Track` |
| `LA-KA-2026-007` | Bengaluru Suburban Rail Corridor – Line 4 | K-RIDE | Karnataka / Bengaluru Urban | 38.5 / 0.0 | 310.0 / 0.0 | `DraftProposal` | `On Track` |

Also includes:
- `INDIAN_STATES` (10 states) and `STATE_SAMPLE_COORDS` (realistic district, village, and latitude/longitude presets for auto-filling sample coordinates).
- `INITIAL_AUDIT_LOGS` (`AUD-1001` through `AUD-1005`) representing historical statutory milestones and automated alerts.

---

## 9. Complete File-by-File Reference

### Root Configuration & Entry Files

| File | Purpose |
| :--- | :--- |
| `index.html` | HTML5 entry template setting page title (`NLAMS — National Land Acquisition & Management System (SIH26016)`), `#root` mount node, and module script `/src/main.tsx`. |
| `package.json` | Defines project metadata (`sih26016-nlams`), npm scripts (`dev`, `build`, `preview`), runtime dependencies (`react`, `react-dom`, `leaflet`, `lucide-react`, `recharts`), and dev dependencies (`vite`, `typescript`, `tailwindcss`, `postcss`, `autoprefixer`, `@types/*`). |
| `package-lock.json` | Exact locked dependency tree generated by `npm install` for reproducible builds. |
| `vite.config.ts` | Vite bundler configuration registering `@vitejs/plugin-react`. |
| `tsconfig.json` | Root TypeScript project references config pointing to `tsconfig.app.json`. |
| `tsconfig.app.json` | Strict TypeScript compiler options (`ES2020`, `react-jsx`, `strict: true`, `noUnusedLocals`, `noUnusedParameters`) covering `src/`. |
| `tailwind.config.js` | Tailwind CSS content scan paths, Inter font stack, and custom `gov` e-governance color tokens (`navy`, `blue`, `accent`, `surface`, `border`). |
| `postcss.config.js` | PostCSS plugin pipeline enabling `tailwindcss` and `autoprefixer`. |
| `.gitignore` | Excludes `node_modules/`, `dist/`, `dist-ssr/`, `.vite/`, `*.tsbuildinfo`, logs, `.env*`, and editor/OS artifacts from git tracking. |

### Application Source Files (`src/`)

| File | Purpose |
| :--- | :--- |
| `src/main.tsx` | React 18 `createRoot` bootstrap mounting `<App />` in `<StrictMode>` and importing `src/index.css`. |
| `src/index.css` | Loads Tailwind base/components/utilities, configures Inter typography + `.tabular-nums`, and applies custom Leaflet container/popup styles. |
| `src/types.ts` | Defines all TypeScript domain interfaces (`AcquisitionProposal`, `LandParcel`, `DocumentVersion`, `AuditLogEntry`, `ProposalFilters`) and union types (`WorkflowStage`, `RRStatus`, `ProposalPossessionStatus`, `ParcelPossessionStatus`, `DelayRisk`, `UserRole`, `ActiveView`). |
| `src/data/mockData.ts` | Exports `INDIAN_STATES`, `STATE_SAMPLE_COORDS`, `INITIAL_PROPOSALS` (7 seeded projects across all 7 stages), and `INITIAL_AUDIT_LOGS` (5 baseline audit events). |
| `src/utils/workflow.ts` | Pure domain logic: `WORKFLOW_STAGES`, `STAGE_INDEX`, `getStageMeta`, `getNextStage`, `validateStageTransition`, `deriveProposalFromParcels`, `getParcelMapCategory`, `MAP_CATEGORY_META`, `canPerformAction`, `getProjectedTimelineInfo`, `formatCurrencyCr`, `getRiskBadgeClasses`, and `getStageBadgeClasses`. |
| `src/App.tsx` | Root application controller managing `proposals`, `auditLogs`, `role`, `activeView`, `selectedProposalId`, `filters`, `toast`, `localStorage` sync, `handleResetDemoData`, `handleAdvanceStage`, parcel verification/possession handlers, compensation/R&R updates, versioned document uploads (`incrementSemver`), and proposal submission. |
| `src/components/Header.tsx` | Top e-governance navigation header with `SIH26016` badge, live delay alert count, RBAC role switcher dropdown, and **Reset Demo Data** button. |
| `src/components/Sidebar.tsx` | Left navigation menu for the 5 views with live proposal/parcel/alert count badges and active role capability summary. |
| `src/components/DashboardView.tsx` | View 1: Filter bar, 8 national KPI cards, Recharts State-wise grouped BarChart, clickable 7-stage Pipeline list, and Active Proposals summary table. |
| `src/components/GisMapView.tsx` | View 2: Interactive Leaflet India GIS map with OSM/Cadastral Grid toggle, parcel polygon footprints, color-coded markers, filter pills, parcel chips, and Telemetry Inspector side panel. |
| `src/components/ProposalsView.tsx` | View 3: Searchable/filterable proposal table and 4-tab slide-over drawer (Workflow Stepper, Parcels & Verification, Compensation & R&R, Document Repository & Audit Trail). |
| `src/components/SubmitProposalView.tsx` | View 4: RBAC-protected proposal intake form with dynamic land parcel rows, sample coordinate auto-fill, and automatic `DraftProposal` + `v1.0` document creation. |
| `src/components/MisReportsView.tsx` | View 5: Automated Delay Alerts panel with root-cause & action cards, Predictive Timeline Adherence table, Global Audit Feed, and one-click CSV MIS report download. |

---

## 10. Demo & Report Walkthrough Guide

To demonstrate the complete end-to-end OOM workflow during a live showcase or viva:

1. **National Overview (Decision Maker):** Start on **National Dashboard** to inspect the 8 KPIs, filter by State (e.g., *Karnataka*), and highlight the State-wise BarChart.
2. **GIS Inspection:** Open **GIS Parcel Map**, click a **Red (Delayed)** marker (e.g., `SUR-88/2` in Bhadla, Rajasthan), inspect its pending Cadastral/Field flags, and click **View Proposal**.
3. **State Machine Validation Gate (Field Officer):** In the opened drawer (`LA-RJ-2026-004`), note that **Advance to Notification Sent** is blocked until cadastral and GPS verifications pass. Switch role to **Acquiring Authority / Field Officer**, go to Tab 2 (**Parcels & Verification**), click **Sync Cadastral API** and **Mark Field Verified (GPS)** on both parcels, then return to Tab 1 and advance the stage to **Notification Sent** (automatically generating a `Section 11 Preliminary Notification` document and Audit Log entry).
4. **New Proposal Intake (Requiring Body):** Switch role to **Requiring Body (Project Agency)**, open **Submit New Proposal**, fill in project details, click **Auto-Fill Sample Coordinates**, submit, and verify the new proposal immediately reflects on the Dashboard KPIs and GIS Map.
5. **Decision Support & MIS Export:** Open **Decision Support & MIS**, review the automated root-cause alerts and predictive timeline table, and click **Export MIS Report (CSV)** to download the statutory CSV report.
6. **Reset:** Click **Reset Demo Data** in the header at any time to restore the clean baseline dataset.
