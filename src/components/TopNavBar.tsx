"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ChevronDown,
  RotateCcw,
  Layers,
  HelpCircle,
  User,
  Check,
} from "lucide-react";
import type { ViewMode } from "@/data/geologicalData";

interface TopNavBarProps {
  activeView: ViewMode;
  onChangeView: (view: ViewMode) => void;
  onResetView: () => void;
  explodedView: boolean;
  onToggleExplodedView: () => void;
}

const PROJECTS = [
  "Da Nang Urban Geological Pilot",
  "Han River Tunnel Geotechnical Corridor",
  "Son Tra Coastal Slope Assessment",
];

export default function TopNavBar({
  activeView,
  onChangeView,
  onResetView,
  explodedView,
  onToggleExplodedView,
}: TopNavBarProps) {
  const [selectedProject, setSelectedProject] = useState(PROJECTS[0]);
  const [openMenu, setOpenMenu] = useState<"project" | "help" | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header
      ref={navRef}
      className="relative z-[1200] flex h-[48px] w-full shrink-0 items-center justify-between border-b border-[#16202e] px-3 text-white select-none shadow-sm"
      style={{
        background: "linear-gradient(180deg, #2c3b50 0%, #202c3d 100%)",
      }}
    >
      {/* Left: Logo + Project Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => onChangeView("2d")}
          className="flex items-center gap-2 text-left focus:outline-none group cursor-pointer"
          title="Geological 3D Platform"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#1d4ed8] shadow-inner ring-1 ring-white/20">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M12 2.5L21 7.5L12 12.5L3 7.5L12 2.5Z"
                fill="#e0f2fe"
                fillOpacity="0.95"
              />
              <path
                d="M3 12L12 17L21 12"
                stroke="#93c5fd"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M3 16.5L12 21.5L21 16.5"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="text-[14.5px] font-semibold tracking-[-0.01em] text-white whitespace-nowrap">
            Geological 3D Platform{" "}
            <span className="font-normal text-slate-300">(Demo)</span>
          </span>
        </button>

        <div className="relative hidden md:block">
          <button
            onClick={() =>
              setOpenMenu(openMenu === "project" ? null : "project")
            }
            className="flex items-center gap-2 rounded-[5px] border border-[#46576e] bg-[#2a384c]/90 px-2.5 py-1 text-[12px] text-slate-100 hover:bg-[#34455d] transition-colors cursor-pointer"
          >
            <span className="text-slate-300">Project:</span>
            <span className="font-medium text-white truncate max-w-[210px]">
              {selectedProject}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-300" />
          </button>

          {openMenu === "project" && (
            <div className="absolute left-0 top-full mt-1.5 w-[290px] rounded-md border border-slate-700 bg-[#1e293b] py-1 shadow-xl z-50">
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Geological Projects
              </div>
              {PROJECTS.map((proj) => (
                <button
                  key={proj}
                  onClick={() => {
                    setSelectedProject(proj);
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] text-slate-200 hover:bg-[#2c3c54] cursor-pointer"
                >
                  <span className="truncate">{proj}</span>
                  {selectedProject === proj && (
                    <Check className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Center: Mode Switcher (2D Map | 3D Model | Cross Section) */}
      <nav
        aria-label="View mode selector"
        className="flex items-center rounded-[6px] border border-[#3d4d63] bg-[#192333] p-[2px] shadow-inner"
      >
        {(
          [
            { id: "2d", label: "2D Map" },
            { id: "3d", label: "3D Model" },
            { id: "cross", label: "Cross Section" },
          ] as { id: ViewMode; label: string }[]
        ).map((tab) => {
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeView(tab.id)}
              className={`rounded-[4px] px-3.5 py-1 text-[12.5px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? "text-white shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
                  : "text-slate-300 hover:text-white hover:bg-[#273549]"
              }`}
              style={
                isActive
                  ? {
                      background:
                        "linear-gradient(180deg, #2b88f8 0%, #1968d8 100%)",
                    }
                  : undefined
              }
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Right: Action Buttons */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onResetView}
          className="flex items-center gap-1.5 rounded-[5px] border border-[#44546a] bg-[#2c3b50] px-2.5 py-1 text-[12px] font-medium text-slate-100 hover:bg-[#384a63] active:scale-[0.98] transition-all cursor-pointer"
          title="Reset camera / map extent"
        >
          <RotateCcw className="h-3.5 w-3.5 text-slate-200" />
          <span className="hidden lg:inline">Reset View</span>
        </button>

        <button
          onClick={onToggleExplodedView}
          className={`flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[12px] font-medium transition-all cursor-pointer ${
            explodedView
              ? "border-sky-400 bg-[#1e64c8] text-white shadow-sm"
              : "border-[#44546a] bg-[#2c3b50] text-slate-100 hover:bg-[#384a63]"
          }`}
          title="Toggle 3D stratigraphic Exploded View"
        >
          <Layers className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Exploded View</span>
        </button>

        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === "help" ? null : "help")}
            className="flex items-center gap-1 rounded-[5px] border border-[#44546a] bg-[#2c3b50] px-2.5 py-1 text-[12px] font-medium text-slate-100 hover:bg-[#384a63] transition-colors cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5 text-slate-200" />
            <span className="hidden xl:inline">Help</span>
            <ChevronDown className="h-3 w-3 text-slate-300" />
          </button>

          {openMenu === "help" && (
            <div className="absolute right-0 top-full mt-1.5 w-[285px] rounded-md border border-slate-700 bg-[#1e293b] p-3 shadow-xl z-50 text-[12px] text-slate-200">
              <div className="font-semibold text-white mb-1.5">
                Quick Navigation Guide
              </div>
              <ul className="space-y-1.5 text-[11.5px] text-slate-300 leading-relaxed">
                <li>
                  <strong className="text-sky-300">2D Map:</strong> Scroll to
                  zoom OpenStreetMap, click any LK or Pile (P) to inspect its
                  stratigraphic log.
                </li>
                <li>
                  <strong className="text-sky-300">3D Model:</strong> Left-drag
                  to orbit, right-drag to pan, scroll to zoom. Click any pile to
                  inspect, or toggle <em>Exploded View</em>.
                </li>
                <li>
                  <strong className="text-sky-300">Cross Section:</strong> Hover
                  anywhere on profile A–A&apos; to probe elevation &amp; strata.
                </li>
              </ul>
            </div>
          )}
        </div>

        <button
          className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-full border border-[#4a5c74] bg-[#2d3d53] text-slate-200 hover:bg-[#3b4e68] transition-colors cursor-pointer"
          title="Geotechnical Engineer Profile"
        >
          <User className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
