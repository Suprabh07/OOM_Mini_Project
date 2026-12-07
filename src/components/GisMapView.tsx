import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  RefreshCw,
  Satellite,
  XCircle,
} from "lucide-react";
import { AcquisitionProposal, LandParcel } from "../types";
import {
  MAP_CATEGORY_META,
  MapColorCategory,
  getParcelMapCategory,
  getStageBadgeClasses,
  getStageMeta,
} from "../utils/workflow";

interface GisMapViewProps {
  proposals: AcquisitionProposal[];
  onOpenProposal: (proposalId: string) => void;
}

interface FlattenedParcel {
  parcel: LandParcel;
  proposal: AcquisitionProposal;
  category: MapColorCategory;
}

export const GisMapView: React.FC<GisMapViewProps> = ({
  proposals,
  onOpenProposal,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<MapColorCategory | "all">(
    "all"
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string>("ALL");
  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  const [mapMode, setMapMode] = useState<"osm" | "offline">("osm");
  const [tileErrorDetected, setTileErrorDetected] = useState(false);

  const allParcels = useMemo<FlattenedParcel[]>(() => {
    const list: FlattenedParcel[] = [];
    proposals.forEach((proposal) => {
      proposal.parcels.forEach((parcel) => {
        list.push({
          parcel,
          proposal,
          category: getParcelMapCategory(proposal, parcel),
        });
      });
    });
    return list;
  }, [proposals]);

  const visibleParcels = useMemo(() => {
    return allParcels.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (
        selectedProjectId !== "ALL" &&
        item.proposal.proposalId !== selectedProjectId
      ) {
        return false;
      }
      return true;
    });
  }, [allParcels, categoryFilter, selectedProjectId]);

  const selectedItem = useMemo(() => {
    if (!selectedParcelId) return visibleParcels[0] ?? null;
    return (
      allParcels.find((p) => p.parcel.parcelId === selectedParcelId) ??
      visibleParcels[0] ??
      null
    );
  }, [allParcels, visibleParcels, selectedParcelId]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [21.1458, 79.0882],
      zoom: 5,
      zoomControl: true,
    });

    const tileLayer = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution: "&copy; OpenStreetMap contributors | NLAMS GIS",
        maxZoom: 18,
      }
    );

    tileLayer.on("tileerror", () => {
      setTileErrorDetected(true);
    });

    tileLayer.addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Toggle OSM tile layer visibility cleanly
  useEffect(() => {
    const map = mapRef.current;
    const tileLayer = tileLayerRef.current;
    if (!map || !tileLayer) return;

    if (mapMode === "offline") {
      if (map.hasLayer(tileLayer)) map.removeLayer(tileLayer);
    } else {
      if (!map.hasLayer(tileLayer)) tileLayer.addTo(map);
    }
  }, [mapMode]);

  // Render parcel polygons & markers on Leaflet
  useEffect(() => {
    const layerGroup = layerGroupRef.current;
    if (!layerGroup) return;

    layerGroup.clearLayers();

    visibleParcels.forEach(({ parcel, proposal, category }) => {
      const meta = MAP_CATEGORY_META[category];
      const isSelected = selectedItem?.parcel.parcelId === parcel.parcelId;

      // Render a geo-scaled parcel polygon footprint around centroid
      const offset = Math.max(0.015, Math.min(0.08, Math.sqrt(parcel.areaHectares) * 0.005));
      const polygonCoords: [number, number][] = [
        [parcel.lat + offset, parcel.lng - offset * 1.1],
        [parcel.lat + offset * 0.85, parcel.lng + offset * 1.15],
        [parcel.lat - offset, parcel.lng + offset * 0.95],
        [parcel.lat - offset * 0.9, parcel.lng - offset * 1.05],
      ];

      const polygon = L.polygon(polygonCoords, {
        color: meta.stroke,
        weight: isSelected ? 3 : 1.5,
        fillColor: meta.color,
        fillOpacity: isSelected ? 0.45 : 0.25,
      });

      const marker = L.circleMarker([parcel.lat, parcel.lng], {
        radius: isSelected ? 10 : 7,
        color: "#ffffff",
        weight: isSelected ? 3 : 2,
        fillColor: meta.color,
        fillOpacity: 0.95,
      });

      const tooltipHtml = `
        <div style="font-size:11px;line-height:1.4;">
          <strong>${parcel.parcelId}</strong> · ${parcel.village}<br/>
          <span style="color:#475569;">${proposal.projectName}</span><br/>
          <span>Area: <strong>${parcel.areaHectares} Ha</strong> · ${meta.label}</span>
        </div>
      `;

      marker.bindTooltip(tooltipHtml, { direction: "top", offset: [0, -6] });

      const onClick = () => {
        setSelectedParcelId(parcel.parcelId);
      };

      marker.on("click", onClick);
      polygon.on("click", onClick);

      polygon.addTo(layerGroup);
      marker.addTo(layerGroup);
    });
  }, [visibleParcels, selectedItem]);

  const focusParcel = (lat: number, lng: number, zoom = 10) => {
    mapRef.current?.flyTo([lat, lng], zoom, { duration: 0.7 });
  };

  const resetIndiaView = () => {
    mapRef.current?.flyTo([21.1458, 79.0882], 5, { duration: 0.7 });
  };

  const categoryCounts = useMemo(() => {
    return {
      all: allParcels.length,
      blue: allParcels.filter((p) => p.category === "blue").length,
      amber: allParcels.filter((p) => p.category === "amber").length,
      green: allParcels.filter((p) => p.category === "green").length,
      red: allParcels.filter((p) => p.category === "red").length,
    };
  }, [allParcels]);

  return (
    <div className="space-y-4">
      {/* Top Map Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row xl:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Interactive GIS Land Parcel Monitoring Map
          </h2>
          <p className="text-xs text-slate-500">
            Geo-tagged survey parcels synchronized with state cadastral records &amp; field GPS verification
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter map by project"
            value={selectedProjectId}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedProjectId(val);
              if (val !== "ALL") {
                const first = allParcels.find((p) => p.proposal.proposalId === val);
                if (first) {
                  setSelectedParcelId(first.parcel.parcelId);
                  focusParcel(first.parcel.lat, first.parcel.lng, 9);
                }
              } else {
                resetIndiaView();
              }
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A]"
          >
            <option value="ALL">All Projects ({allParcels.length} Parcels)</option>
            {proposals.map((pr) => (
              <option key={pr.proposalId} value={pr.proposalId}>
                {pr.proposalId} — {pr.projectName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={resetIndiaView}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Compass className="h-3.5 w-3.5 text-[#1E3A8A]" />
            Reset India View
          </button>

          <button
            type="button"
            onClick={() =>
              setMapMode((prev) => (prev === "osm" ? "offline" : "osm"))
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              mapMode === "offline"
                ? "border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {mapMode === "osm" ? "OSM Base Layer" : "Cadastral Grid Mode"}
          </button>
        </div>
      </div>

      {/* Color-Coded Status Legend & Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
            categoryFilter === "all"
              ? "border-[#0F172A] bg-[#0F172A] text-white"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          All Parcels ({categoryCounts.all})
        </button>

        {(["blue", "amber", "green", "red"] as MapColorCategory[]).map((cat) => {
          const meta = MAP_CATEGORY_META[cat];
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === cat ? "all" : cat))
              }
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              <span>
                {meta.label} ({categoryCounts[cat]})
              </span>
            </button>
          );
        })}
      </div>

      {tileErrorDetected && mapMode === "osm" && (
        <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span>
            External OpenStreetMap tiles are unavailable in this network environment. Geo-tagged parcel markers &amp; polygons remain fully interactive.
          </span>
          <button
            type="button"
            onClick={() => setMapMode("offline")}
            className="ml-3 shrink-0 rounded bg-amber-800 px-2.5 py-1 text-[11px] font-semibold text-white"
          >
            Switch to Cadastral Grid
          </button>
        </div>
      )}

      {/* Map + Side Inspector Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Leaflet Map Container */}
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm lg:col-span-2">
          {/* Subtle offline grid backdrop visible when OSM tiles are off or unavailable */}
          <div
            className="pointer-events-none absolute inset-0 z-0 opacity-30"
            style={{
              backgroundImage:
                "linear-gradient(to right, #cbd5e1 1px, transparent 1px), linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
          <div ref={mapContainerRef} className="relative z-10 h-[480px] w-full" />

          {/* Quick Parcel Strip below map for instant selection */}
          <div className="border-t border-slate-200 bg-white px-3 py-2">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>VISIBLE SURVEY PARCELS ({visibleParcels.length})</span>
              <span>Click any parcel chip to fly &amp; inspect</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {visibleParcels.map(({ parcel, category }) => {
                const meta = MAP_CATEGORY_META[category];
                const isSelected = selectedItem?.parcel.parcelId === parcel.parcelId;
                return (
                  <button
                    key={parcel.parcelId}
                    type="button"
                    onClick={() => {
                      setSelectedParcelId(parcel.parcelId);
                      focusParcel(parcel.lat, parcel.lng, 11);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      isSelected
                        ? "border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                    <span className="font-mono">{parcel.parcelId}</span>
                    <span className="text-slate-400">· {parcel.village}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Parcel Inspector Side Panel */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          {selectedItem ? (
            <>
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Parcel Telemetry
                  </span>
                  <h3 className="mt-0.5 flex items-center gap-2 font-mono text-base font-bold text-slate-900">
                    <MapPin className="h-4 w-4 text-[#1E3A8A]" />
                    {selectedItem.parcel.parcelId}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Survey No. {selectedItem.parcel.surveyNo} ·{" "}
                    {selectedItem.parcel.village}
                  </p>
                </div>
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    MAP_CATEGORY_META[selectedItem.category].badgeClass
                  }`}
                >
                  {MAP_CATEGORY_META[selectedItem.category].label}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <dt className="text-[11px] text-slate-500">District &amp; State</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {selectedItem.proposal.districtName}, {selectedItem.proposal.stateName}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <dt className="text-[11px] text-slate-500">Parcel Area</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                    {selectedItem.parcel.areaHectares.toFixed(2)} Hectares
                  </dd>
                </div>
                <div className="col-span-2 rounded-lg bg-slate-50 p-2.5">
                  <dt className="text-[11px] text-slate-500">Geo-Coordinates (WGS84)</dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-slate-800">
                    {selectedItem.parcel.lat.toFixed(4)}° N,{" "}
                    {selectedItem.parcel.lng.toFixed(4)}° E
                  </dd>
                </div>
              </dl>

              {/* Verification Badges */}
              <div className="mt-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Verification &amp; Possession Status
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                    <span className="font-medium text-slate-700">Cadastral API Sync</span>
                  </div>
                  {selectedItem.parcel.cadastralVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Synced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      <XCircle className="h-3 w-3" />
                      Pending Sync
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Satellite className="h-3.5 w-3.5 text-slate-500" />
                    <span className="font-medium text-slate-700">Field GPS Verification</span>
                  </div>
                  {selectedItem.parcel.fieldVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      Pending Survey
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                  <span className="font-medium text-slate-700">Parcel Possession</span>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      selectedItem.parcel.possessionStatus === "Acquired"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {selectedItem.parcel.possessionStatus}
                  </span>
                </div>
              </div>

              {/* Parent Proposal Box */}
              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#1E3A8A]">
                    {selectedItem.proposal.proposalId}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStageBadgeClasses(
                      selectedItem.proposal.status
                    )}`}
                  >
                    {getStageMeta(selectedItem.proposal.status).label}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-900">
                  {selectedItem.proposal.projectName}
                </p>
                <p className="text-[11px] text-slate-600">
                  Requiring Body: {selectedItem.proposal.requiringBody}
                </p>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      focusParcel(selectedItem.parcel.lat, selectedItem.parcel.lng, 12)
                    }
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Zoom to Parcel
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProposal(selectedItem.proposal.proposalId)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#1E3A8A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-900"
                  >
                    <span>View Proposal</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
              Select any parcel marker on the map to inspect its cadastral and verification details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
