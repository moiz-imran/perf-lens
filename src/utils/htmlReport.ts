import type { Finding } from '../ai/schema.js';
import { formatMarkdownToHtml, type PerformanceReport } from './output.js';
import {
  evidenceFor,
  metricThresholds,
  type FindingEvidence,
  type LighthouseSummary,
} from './reportEvidence.js';

/** Escapes model-generated text before it lands in HTML. */
function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

type Severity = Finding['severity'];
const SEVERITIES: Severity[] = ['critical', 'warning', 'suggestion'];
const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  warning: 'Warning',
  suggestion: 'Suggestion',
};

type Rating = 'good' | 'average' | 'poor' | 'none';
const RATING_LABEL: Record<Rating, string> = {
  good: 'Good',
  average: 'Needs work',
  poor: 'Poor',
  none: 'Not rated',
};

/** Lighthouse's own bands: 0.9 and up is good, 0.5 and up needs work. */
function rating(score: number | null | undefined): Rating {
  if (score === null || score === undefined) return 'none';
  return score >= 0.9 ? 'good' : score >= 0.5 ? 'average' : 'poor';
}

const num = (n: number, digits = 0) =>
  n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });

function formatMs(ms: number): string {
  return ms >= 1000 ? `${num(ms / 1000, 1)} s` : `${num(ms)} ms`;
}

function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${num(bytes / 1024 / 1024, 1)} MiB` : `${num(bytes / 1024)} KiB`;
}

function formatSaving(metric: string, value: number): string {
  return metric === 'CLS' ? `${metric} ${num(value, 3)}` : `${metric} ${num(value)} ms`;
}

function formatThreshold(id: string, value: number): string {
  return id === 'cumulative-layout-shift' ? num(value, 2) : formatMs(value);
}

/** Parses the tool's own "Label: value" metrics block, for reports without a summary. */
function parseMetrics(metrics: string): { score: number | null; rows: [string, string][] } {
  let score: number | null = null;
  const rows: [string, string][] = [];
  for (const line of metrics.split('\n')) {
    const i = line.indexOf(':');
    if (i === -1) continue;
    const label = line.slice(0, i).trim();
    const value = line.slice(i + 1).trim();
    if (!label || !value) continue;
    if (label === 'Performance Score') score = parseInt(value, 10);
    else rows.push([label, value]);
  }
  return { score: Number.isNaN(score) ? null : score, rows };
}

function formatDate(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

function deviceLine(s: LighthouseSummary): string {
  const d = s.device;
  const parts = [d.formFactor === 'desktop' ? 'Desktop' : 'Mobile'];
  if (d.width && d.height) parts.push(`${d.width}x${d.height}`);
  if (d.cpuSlowdown) parts.push(`${d.cpuSlowdown}x CPU slowdown`);
  const net =
    d.rttMs === 0 && !d.throughputKbps
      ? ['no network throttling']
      : [
          d.rttMs !== undefined ? `${d.rttMs} ms RTT` : '',
          d.throughputKbps ? `${num(d.throughputKbps / 1024, 1)} Mbps` : '',
        ].filter(Boolean);
  parts.push(
    `${d.throttlingMethod === 'simulate' ? 'simulated' : d.throttlingMethod} throttling` +
      (net.length ? ` (${net.join(', ')})` : '')
  );
  return parts.join(' · ');
}

/** Largest time saving Lighthouse estimates for any audit linked to the finding. */
function bestMsSaving(evidence: FindingEvidence[]): number {
  let best = 0;
  for (const e of evidence) {
    // Rank by an audit's savings only when the finding names its largest waste.
    if (e.shared && !e.largest) continue;
    for (const [metric, value] of Object.entries(e.metricSavings)) {
      if (metric !== 'CLS') best = Math.max(best, value);
    }
  }
  return best;
}

function savingsText(e: FindingEvidence): string[] {
  const metrics = Object.entries(e.metricSavings).map(([m, v]) => formatSaving(m, v));
  const out = e.shared && metrics.length ? [`audit total ${metrics.join(', ')}`] : metrics;
  if (e.wastedBytes) out.push(`${formatBytes(e.wastedBytes)} wasted by ${e.wastedBy}`);
  return out;
}

/** Escapes a Lighthouse title and renders its `code` spans. */
function auditTitle(title: string): string {
  return esc(title).replace(/`([^`]+)`/g, '<code>$1</code>');
}

interface Card {
  id: string;
  finding: Finding;
  evidence: FindingEvidence[];
}

function location(f: Finding): string {
  const lines = f.startLine === f.endLine ? `${f.startLine}` : `${f.startLine}-${f.endLine}`;
  return `${f.file}:${lines}`;
}

function evidenceBlock(card: Card, hasSummary: boolean): string {
  if (card.evidence.length === 0) {
    return `
          <div class="evidence source-only">
            <p class="evidence-label">Source-only</p>
            <p>${
              hasSummary
                ? 'No failing Lighthouse audit on this run names this file or a resource it mentions. The finding comes from reading the code.'
                : 'This report has no Lighthouse audit data to link to. The finding comes from reading the code.'
            }</p>
          </div>`;
  }
  return `
          <div class="evidence">
            <p class="evidence-label">Lighthouse evidence</p>
            <ul>${card.evidence
              .map(e => {
                const savings = savingsText(e);
                return `
              <li>
                <span class="audit-title">${auditTitle(e.title)}</span>
                ${savings.length ? `<span class="savings">Est. ${esc(savings.join(' · '))}</span>` : ''}
                <span class="matched">Linked by ${e.matched.map(m => `<code>${esc(m)}</code>`).join(', ')}</span>
              </li>`;
              })
              .join('')}
            </ul>
          </div>`;
}

function findingCard(card: Card, hasSummary: boolean): string {
  const f = card.finding;
  const codeId = `${card.id}-code`;
  return `
      <article class="finding" id="${card.id}" data-severity="${f.severity}" data-file="${esc(f.file)}" tabindex="-1">
        <header class="finding-head">
          <span class="sev sev-${f.severity}">${SEVERITY_LABEL[f.severity]}</span>
          <code class="loc" translate="no">${esc(location(f))}</code>
        </header>
        <h3>${esc(f.title)}</h3>
        <p class="desc">${esc(f.description)}</p>
        ${evidenceBlock(card, hasSummary)}
        <dl class="finding-meta">
          <div><dt>Impact</dt><dd>${esc(f.impact)}</dd></div>
          <div><dt>Fix</dt><dd>${esc(f.solution)}</dd></div>
        </dl>${
          f.codeExample
            ? `
        <div class="code">
          <div class="code-head"><span>Suggested code</span><button type="button" class="copy" data-copy="${codeId}">Copy</button></div>
          <pre id="${codeId}" translate="no"><code>${esc(f.codeExample)}</code></pre>
        </div>`
            : ''
        }
      </article>`;
}

/** Fallback when only preformatted string findings are available. */
function legacyCards(data: PerformanceReport): string {
  const groups: [Severity, string[]][] = [
    ['critical', data.codeAnalysis.critical],
    ['warning', data.codeAnalysis.warnings],
    ['suggestion', data.codeAnalysis.suggestions],
  ];
  return groups
    .flatMap(([sev, blocks]) =>
      blocks.map(
        block => `
      <article class="finding" data-severity="${sev}" data-file="">
        <header class="finding-head"><span class="sev sev-${sev}">${SEVERITY_LABEL[sev]}</span></header>
        <div class="prose">${formatMarkdownToHtml(block)}</div>
      </article>`
      )
    )
    .join('');
}

function detailsPanel(title: string, markdown: string): string {
  if (!markdown?.trim()) return '';
  return `
      <details class="panel">
        <summary>${title}</summary>
        <div class="prose">${formatMarkdownToHtml(markdown)}</div>
      </details>`;
}

function metricsList(data: PerformanceReport): string {
  const s = data.lighthouse.summary;
  if (s) {
    return s.metrics
      .map(m => {
        const r = rating(m.score);
        const t = metricThresholds(m.id, s.device.formFactor);
        return `
          <li class="metric">
            <span class="metric-label">${esc(m.label)}</span>
            <span class="metric-value">${esc(m.displayValue || 'n/a')}</span>
            <span class="rating rating-${r}">${RATING_LABEL[r]}</span>
            ${t ? `<span class="limits">Good up to ${formatThreshold(m.id, t[0])} · poor above ${formatThreshold(m.id, t[1])}</span>` : ''}
          </li>`;
      })
      .join('');
  }
  return parseMetrics(data.lighthouse.metrics)
    .rows.map(
      ([label, value]) => `
          <li class="metric">
            <span class="metric-label">${esc(label)}</span>
            <span class="metric-value">${esc(value)}</span>
          </li>`
    )
    .join('');
}

function footer(data: PerformanceReport, summary?: LighthouseSummary): string {
  const m = data.metadata;
  const rows: [string, string][] = [];
  rows.push(['PerfLens', m?.version ? `v${m.version}` : 'version not recorded']);
  if (m?.mode) rows.push(['Mode', m.mode === 'agent' ? 'Agent' : 'Scan']);
  if (m?.model) rows.push(['Model', m.model]);
  if (m?.usage && m.usage.calls > 0) {
    const u = m.usage;
    rows.push([
      'Tokens',
      `${num(u.inputTokens)} in · ${num(u.outputTokens)} out` +
        (u.cacheReadTokens ? ` · ${num(u.cacheReadTokens)} cache read` : ''),
    ]);
    rows.push([
      'Cost',
      u.costKnown ? `$${num(u.costUsd, 4)} (estimate)` : 'unknown for this model',
    ]);
  }
  if (m?.duration) rows.push(['Duration', `${Math.round(m.duration / 1000)} s`]);
  if (summary) rows.push(['Lighthouse', summary.lighthouseVersion]);
  return `
    <footer>
      <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <p>Savings are Lighthouse estimates for this one lab run, not measurements from real users.</p>
    </footer>`;
}

/** Generates the self-contained HTML report. No network requests: inline CSS and JS, system fonts. */
export function generateHtmlReport(data: PerformanceReport): string {
  const summary = data.lighthouse.summary;
  const score = summary ? summary.score : parseMetrics(data.lighthouse.metrics).score;
  const scoreRating = rating(score === null ? null : score / 100);
  const structured = data.codeAnalysis.findings;

  const sorted = [...(structured ?? [])].sort(
    (a, b) =>
      SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) ||
      a.file.localeCompare(b.file) ||
      a.startLine - b.startLine
  );
  const cards: Card[] = sorted.map((finding, i) => ({
    id: `finding-${i + 1}`,
    finding,
    evidence: evidenceFor(finding, summary),
  }));

  const counts = structured
    ? Object.fromEntries(
        SEVERITIES.map(s => [s, cards.filter(c => c.finding.severity === s).length])
      )
    : {
        critical: data.codeAnalysis.critical.length,
        warning: data.codeAnalysis.warnings.length,
        suggestion: data.codeAnalysis.suggestions.length,
      };
  const total = counts.critical + counts.warning + counts.suggestion;
  const linked = cards.filter(c => c.evidence.length > 0).length;

  const fixFirst = [...cards]
    .sort(
      (a, b) =>
        SEVERITIES.indexOf(a.finding.severity) - SEVERITIES.indexOf(b.finding.severity) ||
        Number(b.evidence.length > 0) - Number(a.evidence.length > 0) ||
        bestMsSaving(b.evidence) - bestMsSaving(a.evidence)
    )
    .slice(0, 5);

  const files = [...new Set(cards.map(c => c.finding.file))].sort();
  const url = summary?.url ?? '';
  const when = formatDate(summary?.fetchTime ?? data.metadata?.timestamp);

  const explain =
    total === 0
      ? ''
      : summary
        ? `The score measures one simulated load of this page. Findings come from reading the source code, so a page can score well and still have findings. ${linked} of ${cards.length} findings link to a failing Lighthouse audit on this run. The other ${cards.length - linked} are source-only.`
        : structured
          ? 'This report has no Lighthouse audit data, so every finding is source-only.'
          : '';

  const panels = [
    detailsPanel('Lighthouse audit', data.lighthouse.report),
    detailsPanel('Core Web Vitals analysis', data.lighthouse.analysis.coreWebVitals),
    detailsPanel('Performance opportunities', data.lighthouse.analysis.performanceOpportunities),
    detailsPanel('Diagnostics', data.lighthouse.analysis.diagnostics),
  ].join('');

  const findingsHtml = structured
    ? cards.map(c => findingCard(c, Boolean(summary))).join('')
    : legacyCards(data);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>PerfLens report${url ? ` · ${esc(url)}` : ''}</title>
<style>
  :root {
    color-scheme: light;
    --bg: #f6f7f9; --surface: #ffffff; --surface2: #eef0f3; --border: #dde1e6;
    --text: #15181d; --muted: #545c68; --accent: #1f55c7;
    --good: #0b7a3e; --average: #9a5b00; --poor: #c0332b; --suggestion: #1f55c7;
    --code-bg: #f1f3f6;
    --mono: ui-monospace, "SF Mono", "Cascadia Code", Menlo, Consolas, monospace;
    --sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --radius: 8px;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      color-scheme: dark;
      --bg: #0f1115; --surface: #171a20; --surface2: #20242c; --border: #2c313a;
      --text: #e7e9ec; --muted: #a2a9b4; --accent: #86a8ff;
      --good: #4fd08a; --average: #f2b84b; --poor: #ff7f76; --suggestion: #86a8ff;
      --code-bg: #12151a;
    }
  }
  :root[data-theme="dark"] {
    color-scheme: dark;
    --bg: #0f1115; --surface: #171a20; --surface2: #20242c; --border: #2c313a;
    --text: #e7e9ec; --muted: #a2a9b4; --accent: #86a8ff;
    --good: #4fd08a; --average: #f2b84b; --poor: #ff7f76; --suggestion: #86a8ff;
    --code-bg: #12151a;
  }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body {
    margin: 0; background: var(--bg); color: var(--text);
    font: 15px/1.6 var(--sans); -webkit-font-smoothing: antialiased;
  }
  a { color: var(--accent); }
  code, pre { font-family: var(--mono); }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
  .skip { position: absolute; left: -9999px; }
  .skip:focus { left: 16px; top: 8px; background: var(--surface); padding: 6px 10px; z-index: 5; }
  .wrap { max-width: 1040px; margin: 0 auto; padding: 0 24px; }

  .topbar { border-bottom: 1px solid var(--border); background: var(--surface); }
  .topbar .wrap { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; }
  .brand { font-weight: 700; letter-spacing: -0.01em; }
  .brand span { color: var(--muted); font-weight: 400; margin-left: 8px; }
  button {
    font: inherit; font-size: 13px; color: var(--text); background: var(--surface);
    border: 1px solid var(--border); border-radius: var(--radius); padding: 6px 12px;
    cursor: pointer; min-height: 32px; touch-action: manipulation;
  }
  button:hover { background: var(--surface2); }
  .sample-note {
    margin: 16px 0 0; padding: 8px 12px; border: 1px dashed var(--border);
    border-radius: var(--radius); color: var(--muted); font-size: 13px;
  }

  .intro { padding: 32px 0 8px; }
  .eyebrow { margin: 0 0 4px; color: var(--muted); font-size: 13px; }
  h1 { margin: 0; font-size: 26px; line-height: 1.25; letter-spacing: -0.02em; overflow-wrap: anywhere; text-wrap: balance; }
  .run-meta { margin: 8px 0 0; color: var(--muted); font-size: 13px; }

  .summary { display: grid; grid-template-columns: 220px 1fr; gap: 16px; margin-top: 24px; }
  .box { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px; }
  .score-box { display: flex; flex-direction: column; gap: 6px; }
  .score-num { font-size: 56px; font-weight: 700; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .score-num small { font-size: 16px; color: var(--muted); font-weight: 400; letter-spacing: 0; }
  .score-bar { height: 6px; background: var(--surface2); border-radius: 3px; overflow: hidden; margin: 6px 0 2px; }
  .score-bar i { display: block; height: 100%; }
  .scale { color: var(--muted); font-size: 12px; margin: 0; }
  .box h2, .section-title { font-size: 13px; font-weight: 600; margin: 0 0 12px; color: var(--muted); letter-spacing: 0.02em; }

  .metrics { list-style: none; margin: 0; padding: 0; }
  .metric {
    display: grid; grid-template-columns: 1fr auto 96px; align-items: baseline; column-gap: 16px;
    padding: 10px 0; border-top: 1px solid var(--border);
  }
  .metric:first-child { border-top: 0; padding-top: 0; }
  .metric-value { font-family: var(--mono); font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
  .limits { grid-column: 1 / -1; color: var(--muted); font-size: 12px; }
  .rating { font-size: 12px; font-weight: 600; text-align: right; }
  .rating::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 2px; background: currentColor; }
  .rating-good { color: var(--good); }
  .rating-average { color: var(--average); }
  .rating-poor { color: var(--poor); }
  .rating-none { color: var(--muted); }
  .rating-average::before { border-radius: 0; clip-path: polygon(50% 0, 100% 100%, 0 100%); }
  .rating-poor::before { border-radius: 0; }

  .explain { margin: 16px 0 0; max-width: 72ch; color: var(--muted); }
  .tally { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 12px 0 0; padding: 0; list-style: none; font-size: 14px; }
  .tally b { font-variant-numeric: tabular-nums; }

  section.block { margin-top: 40px; }
  .fix-first { margin: 0; padding: 0; list-style: none; counter-reset: fix; }
  .fix-first li { counter-increment: fix; display: grid; grid-template-columns: 28px 1fr; gap: 4px 8px; padding: 12px 0; border-top: 1px solid var(--border); }
  .fix-first li:first-child { border-top: 0; padding-top: 0; }
  .fix-first li::before { content: counter(fix); font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; }
  .fix-first a { font-weight: 600; text-decoration: none; color: var(--text); }
  .fix-first a:hover { text-decoration: underline; }
  .fix-meta { grid-column: 2; display: flex; flex-wrap: wrap; gap: 4px 12px; color: var(--muted); font-size: 13px; }

  .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin: 0 0 16px; }
  .toolbar[hidden] { display: none; }
  .seg { display: flex; flex-wrap: wrap; gap: 6px; }
  .seg button[aria-pressed="true"] { background: var(--text); color: var(--bg); border-color: var(--text); }
  .toolbar label { font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 8px; }
  select {
    font: inherit; font-size: 13px; color: var(--text); background: var(--surface);
    border: 1px solid var(--border); border-radius: var(--radius); padding: 5px 8px; max-width: 100%; min-height: 32px;
  }
  .shown { font-size: 13px; color: var(--muted); margin-left: auto; }

  .finding {
    background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
    padding: 20px; margin-bottom: 12px; scroll-margin-top: 16px;
  }
  .finding[hidden] { display: none; }
  .finding:target { border-color: var(--accent); }
  .finding-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-bottom: 8px; }
  .sev { font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 4px; border: 1px solid currentColor; }
  .sev-critical { color: var(--poor); }
  .sev-warning { color: var(--average); }
  .sev-suggestion { color: var(--suggestion); }
  .loc { font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
  .finding h3 { margin: 0 0 6px; font-size: 17px; line-height: 1.35; letter-spacing: -0.01em; }
  .desc { margin: 0 0 14px; }
  .finding h3, .desc, .finding-meta dd { overflow-wrap: anywhere; }
  .evidence { background: var(--surface2); border-radius: var(--radius); padding: 12px 14px; margin-bottom: 14px; font-size: 14px; }
  .evidence p { margin: 0; }
  .evidence .evidence-label { font-size: 12px; font-weight: 700; color: var(--muted); margin-bottom: 4px; }
  .evidence ul { margin: 0; padding: 0; list-style: none; }
  .evidence li { display: flex; flex-wrap: wrap; gap: 2px 12px; padding: 4px 0; }
  .audit-title { font-weight: 600; }
  .savings { font-family: var(--mono); font-size: 13px; }
  .matched { color: var(--muted); font-size: 13px; }
  .matched code { font-size: 12px; }
  .source-only { background: transparent; border: 1px dashed var(--border); color: var(--muted); }
  .finding-meta { margin: 0; display: grid; gap: 10px; }
  .finding-meta div { display: grid; grid-template-columns: 64px 1fr; gap: 12px; }
  .finding-meta dt { font-size: 12px; font-weight: 700; color: var(--muted); padding-top: 2px; }
  .finding-meta dd { margin: 0; }
  .code { margin-top: 16px; border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
  .code-head { display: flex; justify-content: space-between; align-items: center; padding: 6px 8px 6px 14px; background: var(--surface2); font-size: 12px; color: var(--muted); }
  .code-head button { min-height: 28px; padding: 3px 10px; font-size: 12px; }
  .code pre, .prose pre { margin: 0; padding: 14px; overflow-x: auto; background: var(--code-bg); font-size: 13px; line-height: 1.55; tab-size: 2; }
  .prose pre { border-radius: var(--radius); margin: 10px 0; }

  .panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 8px; }
  .panel summary { cursor: pointer; padding: 12px 16px; font-weight: 600; }
  .panel .prose { padding: 0 16px 16px; }
  .prose { font-size: 14px; overflow-wrap: anywhere; }
  .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 { font-size: 14px; margin: 16px 0 6px; }
  .prose ul, .prose ol { padding-left: 20px; }
  .prose code { background: var(--surface2); padding: 1px 4px; border-radius: 4px; font-size: 0.9em; }
  .prose pre code { background: none; padding: 0; }
  .empty { color: var(--muted); }

  footer { margin: 48px 0 0; padding: 20px 0 40px; border-top: 1px solid var(--border); color: var(--muted); font-size: 13px; }
  footer dl { display: flex; flex-wrap: wrap; gap: 8px 28px; margin: 0 0 8px; }
  footer dt { font-size: 12px; }
  footer dd { margin: 0; color: var(--text); font-variant-numeric: tabular-nums; }
  footer p { margin: 0; }

  @media (max-width: 720px) {
    .wrap { padding: 0 16px; }
    .summary { grid-template-columns: 1fr; }
    .metric { grid-template-columns: 1fr auto; }
    .rating { grid-column: 1 / -1; text-align: left; }
    .finding { padding: 16px; }
    .finding-meta div { grid-template-columns: 1fr; gap: 2px; }
    .shown { margin-left: 0; }
  }
  @media (prefers-reduced-motion: no-preference) {
    html { scroll-behavior: smooth; }
  }
  @media print {
    :root { --bg: #fff; --surface: #fff; }
    .topbar button, .toolbar, .copy, .skip { display: none !important; }
    .finding[hidden] { display: block !important; }
    .finding, .box, .panel { break-inside: avoid; }
    a { color: inherit; text-decoration: none; }
  }
</style>
</head>
<body>
  <a class="skip" href="#findings">Skip to findings</a>
  <div class="topbar">
    <div class="wrap">
      <span class="brand">PerfLens<span>Performance report</span></span>
      <button type="button" id="theme" aria-label="Switch color theme">Theme</button>
    </div>
  </div>
  <main class="wrap">
    ${
      data.metadata?.sample
        ? '<p class="sample-note">Sample report. The Lighthouse data comes from a real run on the slow-app fixture. The findings are hand-written examples, not model output.</p>'
        : ''
    }
    <section class="intro" aria-labelledby="page-title">
      <p class="eyebrow">Lighthouse audit and source review</p>
      <h1 id="page-title">${url ? esc(url) : 'Performance report'}</h1>
      <p class="run-meta">${[when, summary ? deviceLine(summary) : '']
        .filter(Boolean)
        .map(esc)
        .join(' · ')}</p>
    </section>

    <div class="summary">
      <section class="box score-box" aria-labelledby="score-title">
        <h2 id="score-title">Performance score</h2>
        ${
          score === null
            ? '<p class="score-num">n/a</p><p class="scale">Lighthouse returned no performance score for this run.</p>'
            : `<p class="score-num">${score}<small> / 100</small></p>
        <div class="score-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(score, 100))}%;background:var(--${scoreRating === 'average' ? 'average' : scoreRating})"></i></div>
        <span class="rating rating-${scoreRating}" style="text-align:left">${RATING_LABEL[scoreRating]}</span>
        <p class="scale">Lighthouse bands: 0-49 poor, 50-89 needs work, 90-100 good.</p>`
        }
      </section>
      <section class="box" aria-labelledby="metrics-title">
        <h2 id="metrics-title">Core metrics</h2>
        <ul class="metrics">${metricsList(data)}
        </ul>
      </section>
    </div>

    ${explain ? `<p class="explain">${esc(explain)}</p>` : ''}
    <ul class="tally" aria-label="Findings by severity">
      <li><span class="sev sev-critical">Critical</span> <b>${counts.critical}</b></li>
      <li><span class="sev sev-warning">Warning</span> <b>${counts.warning}</b></li>
      <li><span class="sev sev-suggestion">Suggestion</span> <b>${counts.suggestion}</b></li>
    </ul>

    ${
      fixFirst.length
        ? `
    <section class="block box" aria-labelledby="fix-title">
      <h2 id="fix-title">Fix these first</h2>
      <ol class="fix-first">${fixFirst
        .map(c => {
          const saving = bestMsSaving(c.evidence);
          return `
        <li>
          <a href="#${c.id}">${esc(c.finding.title)}</a>
          <span class="fix-meta">
            <span class="sev sev-${c.finding.severity}">${SEVERITY_LABEL[c.finding.severity]}</span>
            <code>${esc(location(c.finding))}</code>
            <span>${
              c.evidence.length === 0
                ? 'Source-only'
                : saving > 0
                  ? `Lighthouse est. up to ${formatMs(saving)}`
                  : `${c.evidence.length} Lighthouse audit${c.evidence.length > 1 ? 's' : ''}`
            }</span>
          </span>
        </li>`;
        })
        .join('')}
      </ol>
    </section>`
        : ''
    }

    <section class="block" id="findings" aria-labelledby="findings-title">
      <h2 class="section-title" id="findings-title">Findings (${total})</h2>
      ${
        total > 0
          ? `
      <div class="toolbar" hidden>
        <div class="seg" role="group" aria-label="Filter by severity">
          <button type="button" data-sev="all" aria-pressed="true">All ${total}</button>
          ${SEVERITIES.filter(s => counts[s] > 0)
            .map(
              s =>
                `<button type="button" data-sev="${s}" aria-pressed="false">${SEVERITY_LABEL[s]} ${counts[s]}</button>`
            )
            .join('\n          ')}
        </div>
        ${
          files.length > 1
            ? `<label>File <select id="file-filter">
          <option value="">All files</option>
          ${files.map(f => `<option value="${esc(f)}">${esc(f)}</option>`).join('\n          ')}
        </select></label>`
            : ''
        }
        <span class="shown" aria-live="polite"></span>
      </div>
      ${findingsHtml}`
          : '<p class="empty">No code findings on this run.</p>'
      }
    </section>

    ${
      panels
        ? `<section class="block" aria-labelledby="lh-title">
      <h2 class="section-title" id="lh-title">Lighthouse details</h2>${panels}
    </section>`
        : ''
    }
    ${footer(data, summary)}
  </main>
  <script>
  (function () {
    var root = document.documentElement;
    var themeBtn = document.getElementById('theme');
    function current() {
      return root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    }
    function label() {
      var next = current() === 'dark' ? 'light' : 'dark';
      themeBtn.textContent = next === 'dark' ? 'Dark theme' : 'Light theme';
      themeBtn.setAttribute('aria-label', 'Switch to ' + next + ' theme');
    }
    try { var saved = localStorage.getItem('perflens-theme'); if (saved) root.dataset.theme = saved; } catch (e) {}
    label();
    themeBtn.addEventListener('click', function () {
      root.dataset.theme = current() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('perflens-theme', root.dataset.theme); } catch (e) {}
      label();
    });

    var toolbar = document.querySelector('.toolbar');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.finding'));
    if (toolbar) {
      toolbar.hidden = false;
      var sev = 'all';
      var fileSelect = document.getElementById('file-filter');
      var shown = toolbar.querySelector('.shown');
      var apply = function () {
        var file = fileSelect ? fileSelect.value : '';
        var n = 0;
        cards.forEach(function (c) {
          var show = (sev === 'all' || c.dataset.severity === sev) && (!file || c.dataset.file === file);
          c.hidden = !show;
          if (show) n++;
        });
        shown.textContent = 'Showing ' + n + ' of ' + cards.length;
      };
      toolbar.querySelectorAll('[data-sev]').forEach(function (b) {
        b.addEventListener('click', function () {
          sev = b.dataset.sev;
          toolbar.querySelectorAll('[data-sev]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
          apply();
        });
      });
      if (fileSelect) fileSelect.addEventListener('change', apply);
      apply();
      // A link to a filtered-out card clears the filters first.
      document.querySelectorAll('a[href^="#finding-"]').forEach(function (a) {
        a.addEventListener('click', function () {
          var target = document.querySelector(a.getAttribute('href'));
          if (target && target.hidden) {
            sev = 'all';
            if (fileSelect) fileSelect.value = '';
            toolbar.querySelectorAll('[data-sev]').forEach(function (o) { o.setAttribute('aria-pressed', String(o.dataset.sev === 'all')); });
            apply();
          }
          if (target) setTimeout(function () { target.focus({ preventScroll: true }); }, 0);
        });
      });
    }

    document.querySelectorAll('.copy').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = document.getElementById(btn.dataset.copy).innerText;
        var done = function (ok) {
          btn.textContent = ok ? 'Copied' : 'Copy failed';
          setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
        };
        var fallback = function () {
          var ta = document.createElement('textarea');
          ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) {}
          document.body.removeChild(ta);
          done(ok);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        } else {
          fallback();
        }
      });
    });

    addEventListener('beforeprint', function () {
      document.querySelectorAll('details').forEach(function (d) { d.open = true; });
    });
  })();
  </script>
</body>
</html>`;
}
