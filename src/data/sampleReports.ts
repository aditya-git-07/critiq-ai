import type { CriticMode, CritiqueReport, LeaderboardEntry } from '../types/critiq.ts';

export const CRITIC_PROFILES: Record<
  CriticMode,
  {
    id: CriticMode;
    name: string;
    role: string;
    accentColor: string;
    coreQuestion: string;
    summary: string;
    evaluates: string[];
  }
> = {
  investor: {
    id: 'investor',
    name: 'Investor Mode',
    role: 'The Capital Allocator',
    accentColor: '#FF2E4C',
    coreQuestion: 'Would I actually invest money in this?',
    summary:
      'A skeptical venture capitalist obsessed with unit economics, market ceiling, capital efficiency, and defensible moats.',
    evaluates: [
      'Market opportunity',
      'Revenue potential & business model',
      'Customer acquisition cost',
      'Scalability & capital requirements',
      'Profitability & defensibility',
    ],
  },
  competitor: {
    id: 'competitor',
    name: 'Competitor Mode',
    role: 'The Strategic Adversary',
    accentColor: '#7C6AF6',
    coreQuestion: 'If I were your competitor, how would I destroy this business?',
    summary:
      'An aggressive market incumbent mapping your weakest flank, distribution bottlenecks, and easiest copycat vectors.',
    evaluates: [
      'Competitive weaknesses',
      'Market positioning & substitutes',
      'Barriers to entry',
      'Exploitation points',
      'True differentiation',
    ],
  },
  user: {
    id: 'user',
    name: 'User Mode',
    role: 'The Reality Check',
    accentColor: '#3B82F6',
    coreQuestion: 'Would I genuinely use this, or is this just something that sounds cool?',
    summary:
      'A busy, impatient potential buyer who resists switching tools, ignores clever pitches, and hates friction.',
    evaluates: [
      'Actual user demand',
      'Usability & adoption barriers',
      'Pain-point urgency',
      'Pricing expectations',
      'Trust & retention potential',
    ],
  },
  default: {
    id: 'default',
    name: 'Analyst Mode',
    role: 'The Objective Analyst',
    accentColor: '#A1A8B8',
    coreQuestion: 'Does this idea actually hold up under scrutiny?',
    summary:
      'A disciplined first-principles evaluator testing internal logic, execution realism, hidden assumptions, and failure exposure.',
    evaluates: [
      'Logical consistency',
      'Practical feasibility',
      'Execution difficulty & resources',
      'Hidden assumptions',
      'Technical & operational risk',
    ],
  },
};

export const SAMPLE_IDEA_METADATA = {
  title: 'PulseRent — AI Dynamic Pricing for Independent Landlords',
  category: 'B2B / PropTech SaaS',
  targetAudience: 'Independent landlords owning 3–25 residential units',
  budgetConstraints: '$45k pre-seed runway, 2 technical founders',
  criticMode: 'investor' as CriticMode,
  isSample: true,
};

export const SAMPLE_CRITIQUE_REPORT: CritiqueReport = {
  ideaSummary:
    'A subscription SaaS platform that automatically adjusts rental listing prices for small independent landlords using local listing scrapes, seasonality signals, and vacancy-cost modeling.',
  executiveVerdict:
    'The problem is mathematically real—each vacant week costs a landlord roughly 2% of annual gross rent—but the distribution thesis breaks down on arrival. Independent landlords with 3–25 units turn a lease roughly once every 18 months per door, creating a painfully low-frequency engagement loop that destroys SaaS retention and balloons acquisition costs.',
  brutalOpeningLine:
    'You built a monthly SaaS subscription for a decision your customers make once every 18 months.',
  verdictTag: 'High Risk Pivot Required',
  overallScore: 54,
  dimensions: [
    {
      key: 'feasibility',
      label: 'Feasibility',
      question: 'Can it actually be built?',
      score: 74,
      reasoning:
        'Scraping public listing snapshots and building a baseline regression model is achievable within 8–10 weeks. The harder engineering constraint is legal/terms-of-service durability of MLS and portal feeds.',
      epistemicType: 'evidence',
    },
    {
      key: 'marketPotential',
      label: 'Market Potential',
      question: 'Is there genuine demand?',
      score: 52,
      reasoning:
        'Small landlords outnumber institutional operators, yet their willingness to pay for standalone pricing software is unverified because most only list units sporadically.',
      epistemicType: 'estimate',
    },
    {
      key: 'originality',
      label: 'Originality',
      question: 'What makes it different?',
      score: 41,
      reasoning:
        'Dynamic rent pricing already exists inside enterprise property suites (RealPage, Yardi) and mid-market platforms (Rentometer, Buildium). Bringing it down-market is a packaging shift, not a moat.',
      epistemicType: 'evidence',
    },
    {
      key: 'execution',
      label: 'Execution',
      question: 'Can the creator execute it?',
      score: 58,
      reasoning:
        'A two-founder technical team on $45k can ship an MVP, but lacks distribution leverage, regulatory review budget, and partnerships with local property managers.',
      epistemicType: 'estimate',
    },
    {
      key: 'scalability',
      label: 'Scalability',
      question: 'Can it grow?',
      score: 46,
      reasoning:
        'Paid acquisition against fragmented mom-and-pop landlords rarely pays back on a $39/month subscription when users cancel immediately after signing a lease.',
      epistemicType: 'estimate',
    },
    {
      key: 'risk',
      label: 'Risk',
      question: 'How exposed is it to failure?',
      score: 38,
      rawRiskExposure: 62,
      reasoning:
        'High regulatory and antitrust scrutiny around algorithmic rent-setting tools, coupled with chronic subscription churn and fragile third-party data dependencies.',
      epistemicType: 'evidence',
    },
    {
      key: 'clarity',
      label: 'Clarity',
      question: 'Is the concept well-defined?',
      score: 71,
      reasoning:
        'Target segment and core promise are clearly articulated, though the pricing model (monthly vs. per-listing) and data licensing strategy remain undefined.',
      epistemicType: 'evidence',
    },
  ],
  biggestFailureReason: {
    headline: 'Episodic Usage Will Quietly Bankrupt Your Monthly Subscription',
    analysis:
      'An independent landlord with 5 units fills maybe 2–3 vacancies a year. They have almost zero reason to keep paying a recurring monthly fee during the other 10 months. Unless you pivot to a transaction-based fee per lease, bundle pricing into an ongoing workflow (rent collection, maintenance), or sell directly to mid-size property managers with continuous vacancy flow, churn will outrun acquisition.',
    severityScore: 89,
  },
  strengths: [
    {
      title: 'Quantifiable Financial Pain',
      explanation:
        'A single mispriced month on a $2,000 apartment costs more than five years of software fees—making the ROI narrative immediately legible if trust is established.',
      epistemicType: 'evidence',
    },
    {
      title: 'Lean Technical Build Scope',
      explanation:
        'Unlike hardware or full-stack property management ERPs, a focused comp-and-pricing recommendation engine can reach an honest beta inside two months.',
      epistemicType: 'estimate',
    },
  ],
  weaknesses: [
    {
      id: 'w1',
      title: 'Structural Churn Mismatch',
      severity: 'critical',
      explanation:
        'Selling a continuous SaaS subscription for a problem that only triggers during sporadic unit turnovers guarantees spike-and-cancel behavior.',
      impact: 'LTV collapses below CAC within 4–6 months of launch.',
      epistemicType: 'estimate',
      fixHint: 'Switch to pay-per-vacancy pricing or embed inside property management software.',
    },
    {
      id: 'w2',
      title: 'Algorithmic Pricing Legal Exposure',
      severity: 'high',
      explanation:
        'Public-facing automated rent pricing tools face mounting municipal bans and antitrust litigation aimed at curbing coordinated price-setting.',
      impact: 'Forced architectural rewrites or blocked enterprise sales channels.',
      epistemicType: 'evidence',
      fixHint: 'Frame as single-landlord public comp diagnostics using exclusively public data with no pooled private lease sharing.',
    },
    {
      id: 'w3',
      title: 'Fragile Data Sourcing Strategy',
      severity: 'high',
      explanation:
        'Major rental portals actively restrict automated scraping and charge steep licensing fees for commercial resale of listing telemetry.',
      impact: 'Data pipeline outages or cease-and-desist notices right as traction begins.',
      epistemicType: 'unknown',
      fixHint: 'Budget for licensed public-record/comp APIs or verify permitted municipal datasets before scaling.',
    },
    {
      id: 'w4',
      title: 'Weak Switching & Trust Signal',
      severity: 'medium',
      explanation:
        'Landlords routinely trust a local broker’s gut or free Zillow Zestimate over a black-box startup model when a $24k annual lease is on the line.',
      impact: 'Slow onboarding and ignored recommendations even after signup.',
      epistemicType: 'estimate',
      fixHint: 'Show transparent side-by-side nearby comps and explicit confidence intervals rather than one opaque price.',
    },
  ],
  hiddenAssumptions: [
    {
      assumption: 'Small landlords lose money because they lack better asking-price math.',
      whyDangerous:
        'Many intentionally price 3–5% below market to attract lower-turnover tenants and avoid screening headaches.',
      howToTest: 'Interview 15 landlords who filled a unit in the past 60 days about how they chose their final rent.',
      epistemicType: 'unknown',
    },
    {
      assumption: 'A monthly subscription is acceptable to owners with low unit counts.',
      whyDangerous:
        'No evidence shows small landlords tolerate idle monthly charges between lease renewals.',
      howToTest: 'Run a landing-page smoke test comparing $49/month vs. $99 one-time vacancy pricing.',
      epistemicType: 'unknown',
    },
  ],
  failureScenarios: [
    {
      scenario: 'The Post-Lease Cancellation Cliff',
      trigger: 'Landlords sign up during peak summer turnover, pick a rent, and cancel 30 days later.',
      consequence: 'Monthly churn exceeds 18%, burning the $45k runway before product-market fit.',
      likelihood: 'critical',
    },
    {
      scenario: 'Incumbent Free-Feature Compression',
      trigger: 'Avail, TurboTenant, or Apartments.com bundles a free comp-pricing widget inside their listing flow.',
      consequence: 'Standalone paid pricing wedge evaporates overnight.',
      likelihood: 'high',
    },
  ],
  competitiveThreats: [
    {
      threat: 'Free Built-in Portal Rent Estimators',
      source: 'Zillow Rent Zestimate / Apartments.com',
      exploitationVector: 'Zero incremental cost and immediate placement right where landlords already publish listings.',
    },
    {
      threat: 'Mid-Market PM Suites',
      source: 'Buildium / AppFolio / Rentometer',
      exploitationVector: 'Own the recurring lease-ledger relationship, allowing pricing analytics as a low-cost add-on.',
    },
  ],
  unansweredQuestions: [
    'What is the exact legally compliant data source powering historical closing rents versus inflated asking rents?',
    'Will landlords pay per listing or accept an annual portfolio tier?',
    'How do you quantify tenant quality risk when optimizing strictly for maximum asking rent?',
  ],
  immediateImprovements: [
    {
      id: 'imp1',
      priority: 1,
      action: 'Reframe revenue model to a one-time per-turnover diagnostic ($79–$149) or annual portfolio pass.',
      expectedImpact: 'Removes the post-lease cancellation cliff and aligns price directly with a cash-flow event.',
      effort: 'low',
    },
    {
      id: 'imp2',
      priority: 2,
      action: 'Narrow ICP to independent property managers handling 50–300 doors instead of 3-unit DIY landlords.',
      expectedImpact: 'Creates weekly vacancy turnover, real recurring usage, and defensible B2B retention.',
      effort: 'medium',
    },
    {
      id: 'imp3',
      priority: 3,
      action: 'Replace opaque AI outputs with auditable comp cards showing confidence ranges and days-on-market curves.',
      expectedImpact: 'Builds immediate landlord trust without triggering “black-box collusion” pushback.',
      effort: 'medium',
    },
  ],
  realityCheckQuestions: [
    {
      id: 'rc1',
      question: 'Have you obtained written pricing or licensing terms from your primary rental data supplier?',
      whyItMatters: 'Building on unauthorized scraping creates existential business risk.',
      missingDimension: 'Feasibility & Risk',
    },
    {
      id: 'rc2',
      question: 'How many independent landlords have agreed to share their actual signed lease rents (not asking rents)?',
      whyItMatters: 'Asking prices routinely diverge from closed lease concessions.',
      missingDimension: 'Market Potential',
    },
  ],
  marketEvidence: {
    status: 'verified',
    badgeLabel: '3 sample market signals',
    summary:
      'Incumbent property suites already bundle pricing diagnostics, free rental portals anchor user expectations at $0, and antitrust litigation targets pooled private rent algorithms.',
    sources: [
      {
        title: 'Zillow Rent Zestimate',
        url: 'https://www.zillow.com/rental-manager/price-my-rental/',
        signalType: 'competitor',
      },
      {
        title: 'Rentometer Pro Pricing',
        url: 'https://www.rentometer.com/pricing',
        signalType: 'pricing',
      },
      {
        title: 'U.S. DOJ Algorithmic Rent Pricing Case',
        url: 'https://www.justice.gov/archives/opa/pr/justice-department-sues-realpage-algorithmic-pricing-scheme-harms-millions-american-renters',
        signalType: 'failure_mode',
      },
    ],
  },
  next48Hours: [
    {
      id: 'h48-1',
      stepNumber: 1,
      task: 'Cold-message 15 independent landlords on BiggerPockets or local REI forums who listed a vacant unit in the past 30 days and ask to review their final signed rent versus asking price.',
      successMetric: '5 replies sharing real asking-vs-closed gaps and how they picked the price.',
      whyNow: 'Tests whether poor comp math is actually causing lost rent or if landlords deliberately discount for lower turnover.',
    },
    {
      id: 'h48-2',
      stepNumber: 2,
      task: 'Ship a single static checkout link comparing a "$39/mo subscription" against a "$99 one-time vacancy pricing audit" sent to 20 active property managers managing 50–300 doors.',
      successMetric: 'At least 2 paid audits or 3 booked discovery calls within 48 hours.',
      whyNow: 'Immediately falsifies the monthly SaaS retention assumption before writing backend code.',
    },
    {
      id: 'h48-3',
      stepNumber: 3,
      task: 'Manually email 3 licensed property data vendors (e.g., RentCast, ATTOM, Estated) requesting commercial redistribution quotes for comp-only APIs.',
      successMetric: '1 written pricing sheet confirming legal viability under $500/month.',
      whyNow: 'Eliminates the existential risk of building on scraping terms that violate portal ToS.',
    },
  ],
  modelTier: 'deep',
  finalVerdict:
    'Do not raise or build this as a $39/month DIY landlord SaaS. The underlying opportunity becomes far stronger if you shift distribution to 50–300 door property managers, price around vacancy events, and anchor compliance on transparent public comps.',
  methodologyNote:
    'Sample report evaluated through Investor Mode (The Capital Allocator) focusing on unit economics, retention frequency, and defensibility.',
  aiAssessmentDisclaimer:
    'Sample demonstration data for illustrative purposes. Generated analyses are AI-based structured assessments, not verified market research or legal advice.',
};

export const LANDING_DEMO_STAGES = [
  {
    id: 'intake',
    label: '01. Deconstruct',
    caption: 'Separating verifiable facts from founder optimism and unstated assumptions.',
    metrics: [
      { label: 'Idea Strength', value: 54, delta: '' },
      { label: 'Risk Exposure', value: 62, delta: 'High' },
      { label: 'Feasibility', value: 74, delta: '' },
      { label: 'Market Viability', value: 52, delta: '' },
    ],
    highlight: 'Flagged: 18-month lease cycle contradicts monthly SaaS subscription model.',
  },
  {
    id: 'adversarial',
    label: '02. Stress-Test',
    caption: 'Running competitive, investor, and buyer pressure tests to expose fatal cracks.',
    metrics: [
      { label: 'Idea Strength', value: 49, delta: '-5' },
      { label: 'Risk Exposure', value: 71, delta: 'Critical' },
      { label: 'Feasibility', value: 68, delta: '-6' },
      { label: 'Market Viability', value: 46, delta: '-6' },
    ],
    highlight: 'Fatal risk: Free portal estimators undercut standalone asking-price widgets.',
  },
  {
    id: 'reconstruct',
    label: '03. Refine & Re-Test',
    caption: 'Reshaping business model and ICP while preserving the core pricing intelligence.',
    metrics: [
      { label: 'Idea Strength', value: 78, delta: '+24' },
      { label: 'Risk Exposure', value: 34, delta: 'Managed' },
      { label: 'Feasibility', value: 81, delta: '+7' },
      { label: 'Market Viability', value: 79, delta: '+27' },
    ],
    highlight: 'Upgraded: Per-turnover B2B pricing for 50–300 unit managers lifts retention.',
  },
];

export const SAMPLE_LEADERBOARD_ENTRIES: LeaderboardEntry[] = [
  {
    analysisId: -101,
    ideaTitle: 'LinkedIn for Dogs — Social Feed for Pet Playdates',
    category: 'Consumer Social',
    criticMode: 'competitor',
    savageMode: true,
    overallScore: 19,
    verdictTag: 'Do Not Build As-Is',
    brutalOpeningLine: 'Your retention strategy assumes humans will maintain a second LinkedIn profile for someone who eats socks.',
    versionNumber: 1,
    publishedAt: '2026-12-18T14:20:00.000Z',
    isSample: true,
  },
  {
    analysisId: -102,
    ideaTitle: 'Blockchain Loyalty Stamps for Local Coffee Shops',
    category: 'Web3 / Retail',
    criticMode: 'user',
    savageMode: true,
    overallScore: 27,
    verdictTag: 'Do Not Build As-Is',
    brutalOpeningLine: 'You asked a sleepy commuter in a 7am coffee line to install a crypto wallet to save 40 cents on a latte.',
    versionNumber: 1,
    publishedAt: '2026-12-17T09:10:00.000Z',
    isSample: true,
  },
  {
    analysisId: -103,
    ideaTitle: 'AI Pitch Deck Wrapper That Auto-Rewrites Any PDF',
    category: 'AI / SaaS',
    criticMode: 'investor',
    savageMode: true,
    overallScore: 34,
    verdictTag: 'Do Not Build As-Is',
    brutalOpeningLine: 'Calling a three-line prompt wrapper a venture-scale moat does not survive one product update from Gamma or Canva.',
    versionNumber: 1,
    publishedAt: '2026-12-16T18:45:00.000Z',
    isSample: true,
  },
  {
    analysisId: -104,
    ideaTitle: 'PulseRent — AI Dynamic Pricing for Independent Landlords',
    category: 'B2B / PropTech SaaS',
    criticMode: 'investor',
    savageMode: false,
    overallScore: 54,
    verdictTag: 'High Risk Pivot Required',
    brutalOpeningLine: 'You built a monthly SaaS subscription for a decision your customers make once every 18 months.',
    versionNumber: 1,
    publishedAt: '2026-12-15T11:30:00.000Z',
    isSample: true,
  },
  {
    analysisId: -105,
    ideaTitle: 'Fractional CFO Copilot for HVAC & Plumbing Fleets',
    category: 'Vertical SaaS',
    criticMode: 'default',
    savageMode: false,
    overallScore: 76,
    verdictTag: 'Viable Foundation',
    brutalOpeningLine: 'Strong willingness to pay hides inside unglamorous job-costing chaos—if you can survive QuickBooks integration hell.',
    versionNumber: 2,
    publishedAt: '2026-12-14T16:05:00.000Z',
    isSample: true,
  },
];

