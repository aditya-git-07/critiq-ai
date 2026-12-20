import type { CriticMode, CritiqueReport } from '../types/critiq.ts';
import { CRITIC_PROFILES } from '../data/sampleReports.ts';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current) {
    let tail = current;
    if (lines.length === maxLines - 1 && words.join(' ').length > lines.join(' ').length + current.length) {
      tail = `${tail.replace(/[.,;:\s]+$/, '')}...`;
    }
    lines.push(tail);
  }

  return lines.slice(0, maxLines);
}

/**
 * Generates and downloads a sharp 1200x630 social-ready CRITIQ.AI Roast Card PNG
 * using HTML Canvas (avoids CORS/SVG foreignObject tainting issues across browsers).
 */
export async function downloadRoastCardPng(params: {
  title: string;
  criticMode: CriticMode;
  savageMode: boolean;
  report: CritiqueReport;
}): Promise<void> {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available.');

  // Ensure loaded web fonts are ready if supported
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const score = params.report.overallScore;
  const accent = '#FF2851';
  const scoreColor = score >= 75 ? '#3B82F6' : score >= 55 ? '#8B7BFF' : accent;
  const criticName = (CRITIC_PROFILES[params.criticMode]?.name || 'Analyst Mode').toUpperCase();
  const modeLabel = params.savageMode ? `${criticName}  ·  SAVAGE` : criticName;
  const openingLine =
    params.report.brutalOpeningLine?.trim() ||
    params.report.biggestFailureReason.headline ||
    params.report.executiveVerdict.split(/(?<=[.!?])\s+/)[0];

  // Background
  ctx.fillStyle = '#0D0E12';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid texture
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Subtle radial crimson atmospheric glow in top-right corner
  const glow = ctx.createRadialGradient(width - 140, 120, 10, width - 140, 120, 420);
  glow.addColorStop(0, 'rgba(255, 40, 81, 0.18)');
  glow.addColorStop(1, 'rgba(13, 14, 18, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Top hairline & crimson bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 6);

  // Outer card frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Top-left critic mode eyebrow
  ctx.fillStyle = params.savageMode ? accent : '#A1A8B8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(modeLabel, 84, 106);

  // Top-right verdict label
  ctx.fillStyle = '#F4F6FA';
  ctx.font = '600 17px "DM Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(params.report.verdictTag.toUpperCase(), width - 84, 106);
  ctx.textAlign = 'left';

  // Idea title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapCanvasText(ctx, params.title, 700, 2);
  let titleY = 178;
  for (const line of titleLines) {
    ctx.fillText(line, 84, titleY);
    titleY += 54;
  }

  // Right-side big score display
  ctx.textAlign = 'right';
  ctx.fillStyle = scoreColor;
  ctx.font = '700 124px "JetBrains Mono", monospace';
  ctx.fillText(`${score}`, width - 84, 240);

  ctx.fillStyle = '#8A92A6';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText('/ 100 STRENGTH', width - 84, 274);
  ctx.textAlign = 'left';

  // Divider above brutal quote
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(84, 326);
  ctx.lineTo(width - 84, 326);
  ctx.stroke();

  // Accent quote mark bar
  ctx.fillStyle = accent;
  ctx.fillRect(84, 360, 4, 114);

  // Brutal opening line
  ctx.fillStyle = '#F4F6FA';
  ctx.font = '500 27px "DM Sans", system-ui, sans-serif';
  const quoteLines = wrapCanvasText(ctx, `"${openingLine}"`, width - 208, 3);
  let quoteY = 392;
  for (const line of quoteLines) {
    ctx.fillText(line, 112, quoteY);
    quoteY += 40;
  }

  // Bottom footer branding / watermark
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(84, height - 108);
  ctx.lineTo(width - 84, height - 108);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CRITIQ', 84, height - 66);
  const critiqW = ctx.measureText('CRITIQ').width;
  ctx.fillStyle = accent;
  ctx.fillText('.', 84 + critiqW, height - 66);
  const dotW = ctx.measureText('.').width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('AI', 84 + critiqW + dotW, height - 66);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8A92A6';
  ctx.font = '500 16px "DM Sans", sans-serif';
  ctx.fillText("Don't Just Validate Your Ideas. Put Them Through Hell.", width - 84, height - 68);
  ctx.textAlign = 'left';

  // Download PNG
  const safeSlug = params.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 42);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!blob) throw new Error('Failed to generate Roast Card PNG.');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `critiq-roast-${safeSlug || 'card'}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
