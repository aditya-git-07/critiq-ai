import { jsPDF } from 'jspdf';
import type { CriticMode, CritiqueReport } from '../types/critiq.ts';
import { CRITIC_PROFILES } from '../data/sampleReports.ts';

export function exportCritiquePdf(params: {
  title: string;
  category: string;
  versionNumber: number;
  criticMode: CriticMode;
  savageMode: boolean;
  report: CritiqueReport;
  createdAt?: string;
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addWrapped = (
    text: string,
    fontSize: number,
    color: [number, number, number],
    fontStyle: 'normal' | 'bold' = 'normal',
    lineHeight = 1.38,
  ) => {
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth);
    const step = fontSize * lineHeight;
    for (const line of lines) {
      ensureSpace(step + 2);
      doc.text(line, margin, y);
      y += step;
    }
  };

  const addHeading = (label: string) => {
    ensureSpace(34);
    y += 10;
    doc.setDrawColor(220, 224, 232);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
    addWrapped(label, 11, [20, 22, 30], 'bold', 1.2);
    y += 4;
  };

  // Header band
  doc.setFillColor(10, 12, 18);
  doc.rect(0, 0, pageWidth, 92, 'F');
  doc.setFillColor(255, 46, 76);
  doc.rect(0, 90, pageWidth, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('CRITIQ.AI', margin, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(170, 178, 194);
  const profile = CRITIC_PROFILES[params.criticMode];
  doc.text(
    `STRESS-TEST DOSSIER  ·  ${profile.name.toUpperCase()}${params.savageMode ? '  ·  SAVAGE MODE' : ''}  ·  v${params.versionNumber}`,
    margin,
    54,
  );
  doc.text(
    `${params.category}  ·  ${params.createdAt ? new Date(params.createdAt).toLocaleDateString() : new Date().toLocaleDateString()}`,
    margin,
    70,
  );

  // Overall score right side
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(255, 46, 76);
  doc.text(`${params.report.overallScore}`, pageWidth - margin, 48, { align: 'right' });
  doc.setFontSize(8.5);
  doc.setTextColor(200, 206, 218);
  doc.text('STRENGTH / 100', pageWidth - margin, 64, { align: 'right' });

  y = 118;
  addWrapped(params.title, 18, [12, 14, 20], 'bold', 1.25);
  y += 2;
  addWrapped(`Verdict: ${params.report.verdictTag}`, 10, [195, 26, 52], 'bold');
  y += 8;
  addWrapped(params.report.executiveVerdict, 10, [48, 54, 68], 'normal', 1.45);

  // Biggest failure reason callout
  ensureSpace(90);
  y += 10;
  doc.setFillColor(253, 242, 244);
  doc.setDrawColor(235, 190, 198);
  const bfLines = doc.splitTextToSize(params.report.biggestFailureReason.analysis, maxWidth - 28);
  const boxHeight = 44 + bfLines.length * 13.5;
  ensureSpace(boxHeight + 10);
  doc.rect(margin, y, maxWidth, boxHeight, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(195, 26, 52);
  doc.text('THE BIGGEST REASON THIS IDEA COULD FAIL', margin + 14, y + 18);
  doc.setFontSize(11);
  doc.setTextColor(24, 20, 24);
  doc.text(params.report.biggestFailureReason.headline, margin + 14, y + 34, {
    maxWidth: maxWidth - 28,
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(60, 50, 54);
  doc.text(bfLines, margin + 14, y + 50);
  y += boxHeight + 10;

  // Dimensions table
  addHeading('1. Seven-Dimension Breakdown');
  for (const dim of params.report.dimensions) {
    ensureSpace(34);
    addWrapped(
      `${dim.label}: ${dim.score}/100  [${dim.epistemicType.toUpperCase()}]`,
      9.5,
      [20, 24, 34],
      'bold',
      1.25,
    );
    addWrapped(dim.reasoning, 8.8, [70, 76, 92], 'normal', 1.35);
    y += 4;
  }

  // Strengths
  addHeading('2. Strengths Worth Preserving');
  for (const s of params.report.strengths) {
    addWrapped(`• ${s.title} (${s.epistemicType})`, 9.5, [20, 24, 34], 'bold', 1.25);
    addWrapped(s.explanation, 8.8, [70, 76, 92], 'normal', 1.35);
    y += 4;
  }

  // Weaknesses
  addHeading('3. Critical Weaknesses (Ranked by Severity)');
  for (const w of params.report.weaknesses) {
    addWrapped(
      `• [${w.severity.toUpperCase()}] ${w.title} (${w.epistemicType})`,
      9.5,
      [165, 22, 44],
      'bold',
      1.25,
    );
    addWrapped(`${w.explanation} Impact: ${w.impact} Fix: ${w.fixHint}`, 8.8, [64, 70, 84], 'normal', 1.35);
    y += 4;
  }

  // Hidden assumptions
  addHeading('4. Hidden Assumptions');
  for (const a of params.report.hiddenAssumptions) {
    addWrapped(`• ${a.assumption}`, 9.5, [20, 24, 34], 'bold', 1.25);
    addWrapped(`Risk: ${a.whyDangerous} Test: ${a.howToTest}`, 8.8, [70, 76, 92], 'normal', 1.35);
    y += 4;
  }

  // Immediate Improvements
  addHeading('5. Immediate Improvements');
  for (const imp of params.report.immediateImprovements) {
    addWrapped(
      `${imp.priority}. ${imp.action} (Effort: ${imp.effort})`,
      9.5,
      [20, 24, 34],
      'bold',
      1.25,
    );
    addWrapped(imp.expectedImpact, 8.8, [70, 76, 92], 'normal', 1.35);
    y += 4;
  }

  // Final verdict & disclaimer
  addHeading('6. Final Verdict');
  addWrapped(params.report.finalVerdict, 9.8, [20, 24, 34], 'normal', 1.45);
  y += 12;
  addWrapped(params.report.aiAssessmentDisclaimer, 8, [110, 118, 134], 'normal', 1.35);

  const safeSlug = params.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48);
  doc.save(`critiq-${safeSlug || 'report'}-v${params.versionNumber}.pdf`);
}
