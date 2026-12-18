"use client";

import React from "react";
import {
  STRATA_MAP,
  type SelectedFeature,
  type ViewMode,
} from "@/data/geologicalData";

interface InspectorPanelProps {
  mode: Extract<ViewMode, "2d" | "3d">;
  selected: SelectedFeature;
}

export default function InspectorPanel({
  mode,
  selected,
}: InspectorPanelProps) {
  const isBorehole = selected.kind === "borehole";

  return (
    <aside className="flex h-full w-[276px] shrink-0 flex-col border-l border-[#d5dde8] bg-white shadow-[-1px_0_4px_rgba(15,23,42,0.04)] z-20">
      {/* Clean single header tab — concise demo view */}
      <div className="flex border-b border-[#e2e8f0] bg-[#fafbfd] px-3.5">
        <div className="relative py-2.5 text-[12.5px] font-semibold text-[#1d64e8]">
          {mode === "2d" ? "Info" : "Pile Info"}
          <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t bg-[#1d64e8]" />
        </div>
      </div>

      {/* Panel Scrollable Body */}
      <div className="geo-scroll flex-1 overflow-y-auto px-3.5 py-3">
        {/* Object Title */}
        <div className="flex items-center gap-2 pb-2.5 mb-2.5 border-b border-[#edf2f7]">
          {isBorehole ? (
            <span className="h-2.5 w-2.5 rounded-full bg-[#1d64e8] ring-2 ring-blue-100 shrink-0" />
          ) : (
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              className="shrink-0"
            >
              <polygon points="6,1 11,10.5 1,10.5" fill="#dc2626" />
            </svg>
          )}
          <h2 className="text-[14px] font-bold text-[#1e293b] tracking-[-0.01em]">
            {isBorehole ? `LK: ${selected.id}` : `Pile: ${selected.id}`}
          </h2>
        </div>

        {/* Concise Relevant Metadata Only */}
        <div className="space-y-[7px] text-[12px]">
          {mode === "2d" ? (
            <>
              <MetaRow
                label="Longitude"
                value={`${selected.lng.toFixed(4)}° E`}
              />
              <MetaRow
                label="Latitude"
                value={`${selected.lat.toFixed(4)}° N`}
              />
              <MetaRow
                label="Ground Elevation"
                value={`+${selected.groundElevation.toFixed(2)} m`}
              />
              <MetaRow
                label={isBorehole ? "Total Depth" : "Embedment Length"}
                value={`${selected.totalDepth.toFixed(2)} m`}
              />
            </>
          ) : (
            <>
              <MetaRow
                label="X (local)"
                value={`${selected.xLocal.toLocaleString("en-US", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })} m`}
              />
              <MetaRow
                label="Y (local)"
                value={`${selected.yLocal.toLocaleString("en-US", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })} m`}
              />
              <MetaRow
                label="Ground Elevation"
                value={`+${selected.groundElevation.toFixed(2)} m`}
              />
              <MetaRow
                label="Pile Length"
                value={`${selected.totalDepth.toFixed(2)} m`}
              />
              {!isBorehole && (
                <>
                  <MetaRow
                    label="Diameter"
                    value={`${selected.diameterMm} mm`}
                  />
                  <MetaRow
                    label="Bearing Stratum"
                    value={selected.bearingStratum}
                  />
                </>
              )}
            </>
          )}
        </div>

        {/* Stratigraphic Log Table */}
        <div className="mt-4 pt-3 border-t border-[#e2e8f0]">
          <h3 className="text-[12.5px] font-bold text-[#1e293b] mb-2">
            Stratigraphic Log
          </h3>

          <div className="overflow-hidden rounded-[5px] border border-[#dce3ec]">
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-[#f3f6fa] border-b border-[#dce3ec] text-[#334155]">
                  <th className="py-1.5 pl-2 pr-1 text-left font-semibold">
                    Layer
                  </th>
                  <th className="py-1.5 px-1 text-right font-semibold">
                    Top (m)
                  </th>
                  <th className="py-1.5 px-1 text-right font-semibold">
                    Bot (m)
                  </th>
                  <th className="py-1.5 pl-1 pr-2 text-right font-semibold">
                    Thick (m)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2f7]">
                {selected.log.map((row) => {
                  const meta = STRATA_MAP[row.stratumId];
                  return (
                    <tr
                      key={row.stratumId}
                      className="hover:bg-[#f8fafc] transition-colors"
                    >
                      <td className="py-1.5 pl-2 pr-1 text-[#1e293b] font-medium">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-3 w-3 rounded-[2px] border border-black/15 shrink-0"
                            style={{ backgroundColor: meta.color }}
                          />
                          <span className="leading-tight">
                            {mode === "3d" ? meta.shortName : meta.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-1.5 px-1 text-right tabular-nums text-[#334155]">
                        {row.top === 0 ? "0.00" : row.top.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-1 text-right tabular-nums text-[#334155]">
                        {row.bottom.toFixed(2)}
                      </td>
                      <td className="py-1.5 pl-1 pr-2 text-right tabular-nums font-medium text-[#1e293b]">
                        {row.thickness.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </aside>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[#475569]">{label}</span>
      <span className="font-semibold text-[#1e293b] tabular-nums text-right">
        {value}
      </span>
    </div>
  );
}
