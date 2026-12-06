import type { Result } from 'lighthouse';
import type { Finding } from '../ai/schema.js';

/** One core metric from the Lighthouse run. */
export interface MetricSummary {
  id: string;
  label: string;
  displayValue: string;
  numericValue: number | null;
  /** Lighthouse audit score, 0-1. */
  score: number | null;
}

/** A failing Lighthouse audit and the resources it names. */
export interface AuditSummary {
  id: string;
  title: string;
  score: number | null;
  displayValue?: string;
  /** Lighthouse's estimated metric savings, only the non-zero ones. */
  metricSavings: Record<string, number>;
  /** Resource names (file basenames and npm packages) with estimated wasted bytes. */
  resources: { name: string; wastedBytes?: number }[];
}

/** The structured part of a Lighthouse run that the HTML report needs. */
export interface LighthouseSummary {
  url: string;
  fetchTime: string;
  lighthouseVersion: string;
  device: {
    formFactor: string;
    width?: number;
    height?: number;
    throttlingMethod: string;
    cpuSlowdown?: number;
    rttMs?: number;
    throughputKbps?: number;
  };
  /** Performance score 0-100, or null when Lighthouse gave none. */
  score: number | null;
  metrics: MetricSummary[];
  audits: AuditSummary[];
}

export interface FindingEvidence {
  auditId: string;
  title: string;
  /** The resource names that linked the finding to this audit. */
  matched: string[];
  metricSavings: Record<string, number>;
  /** True when the audit names other resources too, so its metric savings are not this finding's alone. */
  shared: boolean;
  /** True when the finding names the audit's largest-waste resource. */
  largest: boolean;
  /** The matched resource with the most wasted bytes, and those bytes. */
  wastedBytes?: number;
  wastedBy?: string;
}

const METRIC_IDS = [
  'first-contentful-paint',
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
  'speed-index',
];

// Metric audits sit in `metrics`. The rest list every request, so they would link every finding.
const SKIPPED_AUDITS = new Set([
  ...METRIC_IDS,
  'interactive',
  'max-potential-fid',
  'total-byte-weight',
  'network-requests',
  'network-dependency-tree-insight',
  'critical-request-chains',
  'diagnostics',
  'main-thread-tasks',
]);

function basename(url: string): string | null {
  try {
    const name = new URL(url, 'http://x/').pathname.split('/').pop() ?? '';
    return name.length >= 4 ? decodeURIComponent(name) : null;
  } catch {
    return null;
  }
}

/** `…node_modules/@scope/pkg/x.js` -> `@scope/pkg`. */
function packageName(source: string): string | null {
  const m = source.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/g);
  return m ? m[m.length - 1].slice('node_modules/'.length) : null;
}

/** Walks audit details and collects every resource name with the wasted bytes on its row. */
function collectResources(details: unknown): AuditSummary['resources'] {
  const found = new Map<string, number | undefined>();
  const add = (name: string | null, bytes?: number) => {
    if (!name) return;
    const prev = found.get(name);
    found.set(name, bytes === undefined ? prev : Math.max(prev ?? 0, bytes));
  };
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== 'object') return;
    const row = value as Record<string, unknown>;
    const bytes =
      typeof row.wastedBytes === 'number'
        ? row.wastedBytes
        : typeof row.sourceWastedBytes === 'number'
          ? row.sourceWastedBytes
          : undefined;
    // Some rows use a label such as "Unattributable" in place of a URL.
    if (typeof row.url === 'string' && /^(https?:)?\//.test(row.url)) add(basename(row.url), bytes);
    if (typeof row.source === 'string') add(packageName(row.source), bytes);
    if (typeof row.snippet === 'string') {
      for (const m of row.snippet.matchAll(/\b(?:src|href)="([^"]+)"/g)) add(basename(m[1]));
    }
    Object.values(row).forEach(walk);
  };
  walk(details);
  return [...found].map(([name, wastedBytes]) =>
    wastedBytes === undefined ? { name } : { name, wastedBytes }
  );
}

/** Builds the report summary from a Lighthouse result. */
export function summarizeLighthouse(lhr: Result): LighthouseSummary {
  const settings = lhr.configSettings;
  const perf = lhr.categories.performance?.score;
  const metrics = METRIC_IDS.filter(id => lhr.audits[id]).map(id => {
    const a = lhr.audits[id];
    return {
      id,
      label: a.title,
      displayValue: a.displayValue ?? '',
      numericValue: a.numericValue ?? null,
      score: a.score,
    };
  });
  const audits = Object.values(lhr.audits)
    .filter(
      a =>
        !SKIPPED_AUDITS.has(a.id) &&
        a.score !== null &&
        a.score < 0.9 &&
        ['binary', 'numeric', 'metricSavings'].includes(a.scoreDisplayMode)
    )
    .map(a => ({
      id: a.id,
      title: a.title,
      score: a.score,
      ...(a.displayValue ? { displayValue: a.displayValue } : {}),
      metricSavings: Object.fromEntries(
        Object.entries(a.metricSavings ?? {}).filter(([, v]) => typeof v === 'number' && v > 0)
      ) as Record<string, number>,
      resources: collectResources(a.details),
    }));
  return {
    url: lhr.finalDisplayedUrl || lhr.requestedUrl || '',
    fetchTime: lhr.fetchTime,
    lighthouseVersion: lhr.lighthouseVersion,
    device: {
      formFactor: settings.formFactor,
      width: settings.screenEmulation?.width,
      height: settings.screenEmulation?.height,
      throttlingMethod: settings.throttlingMethod,
      cpuSlowdown: settings.throttling?.cpuSlowdownMultiplier,
      rttMs: settings.throttling?.rttMs,
      throughputKbps: settings.throttling?.throughputKbps,
    },
    score: typeof perf === 'number' ? Math.round(perf * 100) : null,
    metrics,
    audits,
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Links a finding to the failing audits that name one of its resources. A file name must
 * appear as a whole word in the finding. A package must appear as a quoted module specifier,
 * so a finding that only says "React" does not link to React's unused bytes.
 */
export function evidenceFor(finding: Finding, summary?: LighthouseSummary): FindingEvidence[] {
  if (!summary) return [];
  const text = [
    finding.file,
    finding.title,
    finding.description,
    finding.impact,
    finding.solution,
    finding.codeExample ?? '',
  ].join('\n');
  const evidence: FindingEvidence[] = [];
  for (const audit of summary.audits) {
    const hits = audit.resources.filter(r => {
      const name = escapeRegExp(r.name);
      const pattern = r.name.includes('.')
        ? new RegExp(`(^|[^\\w.-])${name}(?![\\w-]|\\.\\w)`, 'i')
        : new RegExp(`['"\`]${name}(/[^'"\`]*)?['"\`]`);
      return pattern.test(text);
    });
    if (hits.length === 0) continue;
    const most = hits.reduce((a, b) => ((b.wastedBytes ?? 0) > (a.wastedBytes ?? 0) ? b : a));
    const top = Math.max(0, ...audit.resources.map(r => r.wastedBytes ?? 0));
    evidence.push({
      auditId: audit.id,
      title: audit.title,
      matched: hits.map(h => h.name),
      metricSavings: audit.metricSavings,
      shared: audit.resources.length > 1,
      largest: top > 0 && most.wastedBytes === top,
      ...(most.wastedBytes ? { wastedBytes: most.wastedBytes, wastedBy: most.name } : {}),
    });
  }
  return evidence;
}

/** Lighthouse 13 scoring curve points (p10 scores 0.9, median scores 0.5), from core/audits/metrics. */
const THRESHOLDS: Record<string, { mobile: [number, number]; desktop: [number, number] }> = {
  'first-contentful-paint': { mobile: [1800, 3000], desktop: [934, 1600] },
  'largest-contentful-paint': { mobile: [2500, 4000], desktop: [1200, 2400] },
  'total-blocking-time': { mobile: [200, 600], desktop: [150, 350] },
  'cumulative-layout-shift': { mobile: [0.1, 0.25], desktop: [0.1, 0.25] },
  'speed-index': { mobile: [3387, 5800], desktop: [1311, 2300] },
};

/** The good and poor limits Lighthouse scores a metric against, or null for an unknown metric. */
export function metricThresholds(id: string, formFactor: string): [number, number] | null {
  const t = THRESHOLDS[id];
  return t ? (formFactor === 'desktop' ? t.desktop : t.mobile) : null;
}
