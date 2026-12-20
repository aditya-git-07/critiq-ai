import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import {
  CRITIC_PROFILES,
  SAMPLE_CRITIQUE_REPORT,
  SAMPLE_IDEA_METADATA,
} from '../../data/sampleReports.ts';
import type { CriticMode } from '../../types/critiq.ts';
import { IdeaDissectionVisual } from './IdeaDissectionVisual.tsx';
import { CritiqueReportView } from '../CritiqueReportView.tsx';

interface LandingPageProps {
  onLaunchStudio: () => void;
  onExploreEngine: () => void;
  onOpenLeaderboard: () => void;
  isSignedIn: boolean;
}

const FAILURE_PATTERNS = [
  {
    index: '01',
    title: 'Polite Feedback Loops',
    description:
      'Friends, advisors, and generic chatbots optimize for encouragement. Weak assumptions survive months of building simply because nobody asked the uncomfortable question early.',
  },
  {
    index: '02',
    title: 'Unexamined Distribution',
    description:
      'Most products do not fail because they could not be built. They fail because customer acquisition cost, switching friction, and buyer inertia were assumed away.',
  },
  {
    index: '03',
    title: 'Confusing Novelty With Moat',
    description:
      'A clever demo invites imitation. Without structural advantages in workflow ownership, unit economics, or defensible data, incumbents absorb the idea in one quarter.',
  },
];

const WORKFLOW_STEPS = [
  {
    index: '01',
    title: 'Submit the Raw Thesis',
    description:
      'Provide your idea, constraints, target audience, and optional supporting notes. CRITIQ parses the structure before passing judgment.',
  },
  {
    index: '02',
    title: 'Select Your Adversary',
    description:
      'Deploy Investor, Competitor, User, or Objective Analyst mode—or put all four in the room simultaneously. Toggle Savage Mode to strip politeness.',
  },
  {
    index: '03',
    title: 'Dissect the Failure Points',
    description:
      'Receive a 7-dimension scorecard separating logical observations, AI estimates, and unverified unknowns—culminating in the single biggest reason it could fail.',
  },
  {
    index: '04',
    title: 'Refine, Re-Test, Repeat',
    description:
      'Accept, reject, or rewrite targeted surgical upgrades, then run Version 2 back through the exact same critics to verify real score improvement.',
  },
];

const FEATURE_LIST = [
  {
    title: 'Multi-Critic Committee',
    description:
      'Run all four analytical personalities in parallel and inspect where they converge—and where their incentives sharply collide.',
  },
  {
    title: 'Savage Mode',
    description:
      'Eliminate diplomatic cushioning without sacrificing evidentiary discipline. Direct, blunt diagnostics when real capital is on the line.',
  },
  {
    title: "Devil's Advocate Interrogation",
    description:
      'Answer five piercing questions attacking your load-bearing assumptions and receive an objective readiness grade.',
  },
  {
    title: 'Refinement & Version History',
    description:
      'Preserve your core vision while iterating from V1 to V2 to V3 with side-by-side deltas on resolved weaknesses and newly introduced risks.',
  },
  {
    title: 'Head-to-Head Comparison',
    description:
      'Pit two competing concepts against each other across feasibility, risk resilience, execution complexity, and speed to validation.',
  },
  {
    title: 'Executive PDF Dossiers',
    description:
      'Export any critique report as a structured, print-ready PDF dossier for co-founders, investment committees, or project reviews.',
  },
];

const CRITIC_ORDER: CriticMode[] = ['investor', 'competitor', 'user', 'default'];

export function LandingPage({
  onLaunchStudio,
  onExploreEngine,
  onOpenLeaderboard,
  isSignedIn,
}: LandingPageProps) {
  const [expandSample, setExpandSample] = useState(false);

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F4F6FA] flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#08090D]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto h-full px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CRITIQ<span className="text-[#FF2E4C]">.</span>AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#A1A8B8]">
            <a href="#why-fail" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Why Ideas Fail
            </a>
            <a href="#critics" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Critics
            </a>
            <a href="#workflow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#sample-report" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Sample Report
            </a>
            <a href="#capabilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="hover:text-[#FF2851] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Hall of Shame
            </button>
          </nav>

          <button
            type="button"
            onClick={onLaunchStudio}
            className="px-4 py-2 bg-[#FF2E4C] hover:bg-[#E02641] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSignedIn ? 'Open Studio' : 'Launch Studio'}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden border-b border-white/[0.08]">
          <img
            src="/src/assets/images/critiq_hero_texture_1797697535925.jpg"
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#08090D]/60 via-[#08090D]/75 to-[#08090D] pointer-events-none" />

          <div className="relative max-w-[1280px] mx-auto px-6 py-20 lg:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
              <motion.div
                className="lg:col-span-6 space-y-6"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                <p className="text-xs font-medium text-[#FF2E4C] tracking-wide">
                  Don&apos;t just validate your ideas. Put them through hell.
                </p>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold leading-[1.06] tracking-tight text-white text-balance">
                  Your ideas deserve better than blind validation.
                </h1>

                <p className="text-base md:text-lg text-[#A1A8B8] leading-relaxed max-w-xl">
                  Meet the AI that challenges your thinking, exposes your blind spots, and turns weak concepts into sharper, execution-ready plans.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-3">
                  <button
                    type="button"
                    onClick={onLaunchStudio}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#FF2E4C] hover:bg-[#E02641] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Stress Test Your Idea
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onExploreEngine}
                    className="inline-flex items-center gap-2 px-6 py-3.5 border border-white/[0.16] hover:bg-white/[0.06] text-[#F4F6FA] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Explore the Engine
                  </button>
                </div>

                <p className="text-xs text-[#6C7385] pt-2">
                  Built for founders, strategists, product teams, and researchers · Free AI assessment disclaimer included in every report
                </p>
              </motion.div>

              <motion.div
                className="lg:col-span-6"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              >
                <IdeaDissectionVisual />
              </motion.div>
            </div>
          </div>
        </section>

        {/* 1. WHY IDEAS FAIL */}
        <section id="why-fail" className="border-b border-white/[0.08] py-20 lg:py-28">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
                <div className="space-y-4">
                  <p className="text-xs font-mono-tabular text-[#8A92A6]">01. Why Ideas Fail</p>
                  <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-balance">
                    Most bad decisions sound brilliant right up until contact with reality.
                  </h2>
                  <p className="text-[#A1A8B8] leading-relaxed max-w-xl">
                    Standard AI assistants flatter you into momentum. CRITIQ.AI acts like an investment committee that only gets paid when it spots the flaw you missed.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {FAILURE_PATTERNS.map((item) => (
                    <div key={item.index} className="py-5 grid grid-cols-12 gap-4">
                      <span className="col-span-2 font-mono-tabular text-xs text-[#FF2E4C] pt-1">
                        {item.index}
                      </span>
                      <div className="col-span-10">
                        <h3 className="font-display text-base font-semibold text-white">
                          {item.title}
                        </h3>
                        <p className="text-sm text-[#A1A8B8] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 relative overflow-hidden border border-white/[0.08] bg-[#0D0F15] min-h-[360px]">
                <img
                  src="/src/assets/images/critiq_stress_glass_1797697536121.jpg"
                  alt="Macro photograph of dark tempered glass under structural stress test"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#08090D]/90 via-[#08090D]/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6">
                  <p className="font-display text-xl font-semibold text-white">
                    Find the hairline fracture on paper before it costs you a year of execution.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. MEET YOUR AI CRITICS */}
        <section id="critics" className="border-b border-white/[0.08] bg-[#0A0C12] py-20 lg:py-28">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="max-w-2xl mb-12 space-y-3">
              <p className="text-xs font-mono-tabular text-[#8A92A6]">02. Meet Your AI Critics</p>
              <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-balance">
                Four distinct adversarial minds. One objective: break the weak link.
              </h2>
              <p className="text-[#A1A8B8] leading-relaxed">
                Each critic runs an independent methodology and rubric. Choose a single lens or convene all four simultaneously in the Multi-Critic Committee.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-white/[0.08] border border-white/[0.08]">
              {CRITIC_ORDER.map((mode) => {
                const profile = CRITIC_PROFILES[mode];
                return (
                  <div
                    key={mode}
                    className="bg-[#0D0F15] p-7 md:p-8 flex flex-col justify-between gap-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="font-display text-xl font-bold text-white">
                          {profile.name}
                        </h3>
                        <span
                          className="text-xs font-medium whitespace-nowrap"
                          style={{ color: profile.accentColor }}
                        >
                          {profile.role}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#E5E9F0]">
                        &ldquo;{profile.coreQuestion}&rdquo;
                      </p>
                      <p className="text-sm text-[#A1A8B8] leading-relaxed">
                        {profile.summary}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-white/[0.06] text-xs text-[#8A92A6]">
                      Evaluates: {profile.evaluates.join(' · ')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. HOW CRITIQ WORKS & 4. CRITIQUE-TO-REFINEMENT WORKFLOW */}
        <section id="workflow" className="border-b border-white/[0.08] py-20 lg:py-28">
          <div className="max-w-[1280px] mx-auto px-6 space-y-20">
            <div>
              <div className="max-w-2xl mb-12 space-y-3">
                <p className="text-xs font-mono-tabular text-[#8A92A6]">03. How CRITIQ Works</p>
                <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-balance">
                  Built as a closed-loop refinement engine, not a one-shot prompt box.
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                {WORKFLOW_STEPS.map((step) => (
                  <div key={step.index} className="border-t border-white/[0.16] pt-5 space-y-2.5">
                    <span className="font-mono-tabular text-xs text-[#FF2E4C]">{step.index}</span>
                    <h3 className="font-display text-lg font-semibold text-white">{step.title}</h3>
                    <p className="text-sm text-[#A1A8B8] leading-relaxed">{step.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Critique-to-Refinement Loop Visual */}
            <div className="border border-white/[0.08] bg-[#0D0F15] p-6 md:p-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div className="space-y-2">
                  <p className="text-xs font-mono-tabular text-[#8A92A6]">
                    04. The Critique-to-Refinement Loop
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Track real structural progress from Version 1 to Version 4.
                  </h3>
                </div>
                <p className="text-xs text-[#8A92A6]">Sample progression data for illustration</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    version: 'Version 1',
                    label: 'Initial Thesis',
                    score: 54,
                    note: 'Monthly SaaS for 3–25 unit DIY landlords. High churn mismatch and portal competition.',
                    color: '#FF2E4C',
                  },
                  {
                    version: 'Version 2',
                    label: 'Monetization + ICP Pivot',
                    score: 71,
                    note: 'Shifted to per-turnover diagnostics for 50–300 unit property managers. Churn risk mitigated.',
                    color: '#7C6AF6',
                  },
                  {
                    version: 'Version 3',
                    label: 'Compliance & Trust Layer',
                    score: 82,
                    note: 'Anchored strictly on auditable public comps with explicit confidence intervals and PM integrations.',
                    color: '#3B82F6',
                  },
                ].map((item) => (
                  <div key={item.version} className="bg-[#08090D] border border-white/[0.08] p-6 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-baseline justify-between mb-3">
                        <span className="font-mono-tabular text-xs text-[#A1A8B8]">{item.version}</span>
                        <span className="font-mono-tabular text-2xl font-bold" style={{ color: item.color }}>
                          {item.score}
                        </span>
                      </div>
                      <h4 className="font-display text-base font-semibold text-white">{item.label}</h4>
                      <p className="text-xs text-[#A1A8B8] leading-relaxed mt-2">{item.note}</p>
                    </div>
                    <div className="h-1 bg-white/[0.06] w-full">
                      <div
                        className="h-full"
                        style={{ width: `${item.score}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 5. EXAMPLE ANALYSIS REPORT */}
        <section id="sample-report" className="border-b border-white/[0.08] bg-[#0A0C12] py-20 lg:py-28">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="space-y-3 max-w-2xl">
                <p className="text-xs font-mono-tabular text-[#8A92A6]">
                  05. Example Analysis Report · Sample Data
                </p>
                <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
                  See what a real CRITIQ dossier looks like.
                </h2>
                <p className="text-[#A1A8B8] leading-relaxed">
                  Every verdict separates evidence-backed observations from AI estimates and unverified unknowns—never dressed-up filler.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandSample((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/[0.14] hover:bg-white/[0.06] text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {expandSample ? 'Collapse Full Report' : 'Expand Full Report'}
                {expandSample ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>

            <div className={expandSample ? '' : 'max-h-[760px] overflow-hidden relative'}>
              <CritiqueReportView
                title={SAMPLE_IDEA_METADATA.title}
                category={SAMPLE_IDEA_METADATA.category}
                criticMode={SAMPLE_IDEA_METADATA.criticMode}
                report={SAMPLE_CRITIQUE_REPORT}
                isSample
              />
              {!expandSample && (
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0A0C12] via-[#0A0C12]/90 to-transparent flex items-end justify-center pb-6">
                  <button
                    type="button"
                    onClick={() => setExpandSample(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#161923] border border-white/[0.16] hover:bg-[#1E2230] text-sm font-medium text-white transition-colors cursor-pointer"
                  >
                    Read Full 10-Section Sample Report
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 6. FEATURE SHOWCASE */}
        <section id="capabilities" className="border-b border-white/[0.08] py-20 lg:py-28">
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="max-w-2xl mb-12 space-y-3">
              <p className="text-xs font-mono-tabular text-[#8A92A6]">06. Platform Capabilities</p>
              <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-balance">
                Every analytical weapon needed to stress-test conviction.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10">
              {FEATURE_LIST.map((feat) => (
                <div key={feat.title} className="border-t border-white/[0.12] pt-5 space-y-2">
                  <h3 className="font-display text-lg font-semibold text-white">{feat.title}</h3>
                  <p className="text-sm text-[#A1A8B8] leading-relaxed">{feat.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. FINAL CTA */}
        <section className="relative overflow-hidden py-24 lg:py-32">
          <img
            src="/src/assets/images/critiq_engine_monolith_1797697536918.jpg"
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08090D] via-[#08090D]/75 to-[#08090D]/80 pointer-events-none" />

          <div className="relative max-w-3xl mx-auto px-6 text-center space-y-6">
            <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight text-white text-balance">
              CRITIQ.AI doesn&apos;t exist to make your ideas feel good. It exists to make them better.
            </h2>
            <p className="text-base md:text-lg text-[#C7CDD9] max-w-xl mx-auto leading-relaxed">
              Submit your next startup, product concept, research thesis, or strategic bet and see what survives scrutiny.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onLaunchStudio}
                className="inline-flex items-center gap-2.5 px-8 py-4 bg-[#FF2E4C] hover:bg-[#E02641] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Stress Test Your Idea Now
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.08] bg-[#08090D] py-10">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6C7385]">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-[#F4F6FA]">CRITIQ.AI</span>
            <span aria-hidden="true">·</span>
            <span>AI-powered adversarial strategy & refinement engine</span>
          </div>
          <p>
            AI assessments are analytical tools, not verified market research or financial advice.
          </p>
        </div>
      </footer>
    </div>
  );
}
