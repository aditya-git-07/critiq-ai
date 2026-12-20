import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LANDING_DEMO_STAGES } from '../../data/sampleReports.ts';

export function IdeaDissectionVisual() {
  const [stageIndex, setStageIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % LANDING_DEMO_STAGES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const stage = LANDING_DEMO_STAGES[stageIndex];

  const getBarColor = (label: string, value: number) => {
    if (label === 'Risk Exposure') {
      if (value >= 65) return '#FF2E4C';
      if (value >= 45) return '#F59E0B';
      return '#3B82F6';
    }
    if (value >= 75) return '#3B82F6';
    if (value >= 60) return '#7C6AF6';
    return '#FF2E4C';
  };

  return (
    <div
      className="relative w-full border border-white/10 bg-[#0C0E14]/90 backdrop-blur-md p-6 md:p-7"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Interactive idea analysis preview using sample data"
    >
      {/* Top quiet meta line */}
      <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <p className="font-display text-sm font-semibold text-[#F4F6FA]">
            PulseRent Pricing Engine
          </p>
          <p className="text-xs text-[#8A92A6] mt-0.5">
            Sample data · Investor Mode
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-[#A1A8B8] whitespace-nowrap shrink-0">
          {stageIndex === 0 ? 'V1 Baseline' : stageIndex === 1 ? 'Pressure Pass' : 'V2 Refined'}
        </span>
      </div>

      {/* Stage selector */}
      <div
        role="tablist"
        aria-label="Analysis stage"
        className="grid grid-cols-3 gap-1 p-1 my-5 bg-[#08090D] border border-white/[0.06]"
      >
        {LANDING_DEMO_STAGES.map((item, idx) => {
          const active = idx === stageIndex;
          const shortLabels = ['01. Parse', '02. Stress', '03. Refine'];
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStageIndex(idx);
                setPaused(true);
              }}
              className={`px-1.5 sm:px-2 py-2 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#161923] text-white'
                  : 'text-[#8A92A6] hover:text-[#F4F6FA]'
              }`}
            >
              <span className="sm:hidden">{shortLabels[idx]}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive geometric dissection SVG */}
      <div className="relative h-40 mb-6 bg-[#08090D] border border-white/[0.06] overflow-hidden flex items-center justify-center">
        <svg
          viewBox="0 0 420 156"
          className="w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="critiq-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,46,76,0.05)" />
              <stop offset="50%" stopColor="rgba(255,46,76,0.65)" />
              <stop offset="100%" stopColor="rgba(124,106,246,0.45)" />
            </linearGradient>
          </defs>
          {/* Baseline hairline grid */}
          <line x1="20" y1="68" x2="400" y2="68" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 5" />
          <line x1="210" y1="12" x2="210" y2="128" stroke="rgba(255,255,255,0.06)" />

          {/* Left block: Raw concept planes */}
          <motion.g
            animate={{
              x: stageIndex === 0 ? 0 : stageIndex === 1 ? -14 : 6,
              opacity: stageIndex === 2 ? 0.55 : 1,
            }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <rect
              x="44"
              y="32"
              width="74"
              height="72"
              fill="rgba(255,255,255,0.03)"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1"
            />
            <line x1="56" y1="52" x2="106" y2="52" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
            <line x1="56" y1="66" x2="96" y2="66" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
            <line x1="56" y1="80" x2="86" y2="80" stroke={stageIndex >= 1 ? '#FF2E4C' : 'rgba(255,255,255,0.18)'} strokeWidth="1.5" />
          </motion.g>

          {/* Center prism: Critique dissection nodes */}
          <motion.g
            animate={{
              scale: stageIndex === 1 ? 1.06 : 1,
              rotate: stageIndex === 1 ? 45 : 0,
            }}
            style={{ transformOrigin: '210px 68px' }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            <polygon
              points="210,26 248,68 210,110 172,68"
              fill={stageIndex === 1 ? 'rgba(255,46,76,0.12)' : stageIndex === 2 ? 'rgba(59,130,246,0.12)' : 'rgba(255,255,255,0.04)'}
              stroke={stageIndex === 1 ? '#FF2E4C' : stageIndex === 2 ? '#3B82F6' : 'rgba(255,255,255,0.35)'}
              strokeWidth="1.2"
            />
          </motion.g>
          <text
            x="210"
            y="72"
            textAnchor="middle"
            fill="#F4F6FA"
            className="font-mono-tabular"
            fontSize="13"
            fontWeight="600"
          >
            {stage.metrics[0].value}
          </text>

          {/* Fracture / Connector paths */}
          <motion.path
            d="M 118 68 L 172 68 M 248 68 L 302 68"
            stroke="url(#critiq-line-grad)"
            strokeWidth="1.5"
            animate={{ opacity: stageIndex === 0 ? 0.5 : 1 }}
          />

          {/* Right block: Refined structural output */}
          <motion.g
            animate={{
              x: stageIndex === 2 ? 0 : 8,
              opacity: stageIndex === 2 ? 1 : 0.45,
            }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <rect
              x="302"
              y="32"
              width="74"
              height="72"
              fill={stageIndex === 2 ? 'rgba(59,130,246,0.08)' : 'rgba(255,255,255,0.02)'}
              stroke={stageIndex === 2 ? '#3B82F6' : 'rgba(255,255,255,0.15)'}
              strokeWidth="1"
            />
            <line x1="314" y1="52" x2="364" y2="52" stroke="#F4F6FA" strokeWidth="1.5" />
            <line x1="314" y1="66" x2="358" y2="66" stroke="#7C6AF6" strokeWidth="1.5" />
            <line x1="314" y1="80" x2="362" y2="80" stroke="#3B82F6" strokeWidth="1.5" />
          </motion.g>

          {/* Quiet node labels */}
          <text x="81" y="138" textAnchor="middle" fill="#6C7385" fontSize="10" className="font-mono-tabular">
            Raw Thesis
          </text>
          <text x="210" y="138" textAnchor="middle" fill="#A1A8B8" fontSize="10" className="font-mono-tabular">
            Stress Lens
          </text>
          <text x="339" y="138" textAnchor="middle" fill="#6C7385" fontSize="10" className="font-mono-tabular">
            Refined Plan
          </text>
        </svg>
      </div>

      {/* Live metrics readout */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        {stage.metrics.map((m) => {
          const color = getBarColor(m.label, m.value);
          return (
            <div key={m.label}>
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-xs text-[#A1A8B8]">{m.label}</span>
                <div className="flex items-baseline gap-1.5 font-mono-tabular">
                  {m.delta && (
                    <span
                      className={`text-[11px] ${
                        m.delta.startsWith('+') || m.delta === 'Managed'
                          ? 'text-[#60A5FA]'
                          : 'text-[#FF2E4C]'
                      }`}
                    >
                      {m.delta}
                    </span>
                  )}
                  <span className="text-sm font-semibold text-[#F4F6FA]">{m.value}</span>
                </div>
              </div>
              <div className="h-1 w-full bg-white/[0.06] overflow-hidden">
                <motion.div
                  className="h-full"
                  initial={false}
                  animate={{
                    scaleX: m.value / 100,
                    backgroundColor: color,
                  }}
                  style={{ transformOrigin: 'left center' }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Stage narrative highlight */}
      <div className="mt-6 pt-5 border-t border-white/[0.08] min-h-[70px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={stage.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
          >
            <p className="text-sm text-[#F4F6FA] leading-snug">{stage.highlight}</p>
            <p className="text-xs text-[#8A92A6] mt-1.5 leading-relaxed">{stage.caption}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
