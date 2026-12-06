import { readFileSync } from 'fs';
import { describe, it, expect } from 'vitest';
import { generateHtmlReport } from './htmlReport.js';
import type { PerformanceReport } from './output.js';
import type { LighthouseSummary } from './reportEvidence.js';
import type { Finding } from '../ai/schema.js';

const finding = (overrides: Partial<Finding> = {}): Finding => ({
  file: 'src/App.tsx',
  startLine: 10,
  endLine: 12,
  severity: 'critical',
  title: 'Hero image is lazy-loaded',
  description: 'The hero.jpg image has loading="lazy".',
  impact: 'Delays LCP.',
  solution: 'Load it eagerly.',
  ...overrides,
});

const summary = (overrides: Partial<LighthouseSummary> = {}): LighthouseSummary => ({
  url: 'http://localhost:4173/',
  fetchTime: '2026-07-03T00:00:00.000Z',
  lighthouseVersion: '13.4.0',
  device: { formFactor: 'mobile', width: 412, height: 823, throttlingMethod: 'simulate' },
  score: 44,
  metrics: [
    {
      id: 'largest-contentful-paint',
      label: 'Largest Contentful Paint',
      displayValue: '6.1 s',
      numericValue: 6100,
      score: 0.1,
    },
  ],
  audits: [
    {
      id: 'image-delivery-insight',
      title: 'Improve image delivery',
      score: 0,
      metricSavings: { LCP: 4300 },
      resources: [
        { name: 'hero.jpg', wastedBytes: 400_000 },
        { name: 'promo.jpg', wastedBytes: 10_000 },
      ],
    },
  ],
  ...overrides,
});

const report = (
  findings: Finding[] | undefined,
  lighthouse: Partial<PerformanceReport['lighthouse']> = {}
): PerformanceReport => ({
  lighthouse: {
    metrics: 'Performance Score: 87%\nFirst Contentful Paint: 0.9 s',
    report: '# Performance Score: 87%',
    analysis: { coreWebVitals: '', performanceOpportunities: '', diagnostics: '' },
    ...lighthouse,
  },
  codeAnalysis: {
    critical: findings ? findings.filter(f => f.severity === 'critical').map(f => f.title) : [],
    warnings: [],
    suggestions: [],
    findings,
  },
  metadata: { timestamp: '2026-07-03T00:00:00Z', duration: 5000, config: {} },
});

describe('generateHtmlReport', () => {
  it('escapes model-generated finding text', () => {
    const html = generateHtmlReport(
      report([
        finding({
          file: 'src/"x".tsx',
          title: '<script>alert(1)</script>',
          description: 'desc & "stuff"',
          codeExample: '<img onerror=hack>',
        }),
      ])
    );
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img onerror=hack&gt;');
    expect(html).toContain('data-file="src/&quot;x&quot;.tsx"');
  });

  it('links a finding to the Lighthouse audit that names its resource', () => {
    const html = generateHtmlReport(report([finding()], { summary: summary() }));
    expect(html).toContain('Lighthouse evidence');
    expect(html).toContain('Improve image delivery');
    expect(html).toContain('Linked by <code>hero.jpg</code>');
    expect(html).toContain('audit total LCP 4,300 ms');
    expect(html).toContain('391 KiB wasted by hero.jpg');
    expect(html).toContain('Lighthouse est. up to 4.3 s');
    expect(html).toContain('1 of 1 findings link to a failing Lighthouse audit');
  });

  it('does not rank by audit savings when the finding names a smaller resource', () => {
    const html = generateHtmlReport(
      report([finding({ description: 'promo.jpg has no size.' })], { summary: summary() })
    );
    expect(html).toContain('audit total LCP 4,300 ms');
    expect(html).toContain('wasted by promo.jpg');
    expect(html).not.toContain('Lighthouse est. up to');
  });

  it('says so when the network is not throttled', () => {
    const s = summary();
    s.device = { ...s.device, rttMs: 0, throughputKbps: 0 };
    const html = generateHtmlReport(report([], { summary: s }));
    expect(html).toContain('simulated throttling (no network throttling)');
    expect(html).not.toContain('0 ms RTT');
  });

  it('labels a finding with no matching audit as source-only', () => {
    const html = generateHtmlReport(
      report([finding({ description: 'A slow loop.' })], { summary: summary() })
    );
    expect(html).toContain('Source-only');
    expect(html).not.toContain('Lighthouse evidence');
    expect(html).toContain('0 of 1 findings link');
  });

  it('shows the empty state when there are no findings', () => {
    const html = generateHtmlReport(report([], { summary: summary() }));
    expect(html).toContain('No code findings on this run.');
    expect(html).not.toContain('class="finding"');
  });

  it('shows n/a when Lighthouse returned no score', () => {
    const html = generateHtmlReport(report([], { summary: summary({ score: null }) }));
    expect(html).toContain('n/a');
    expect(html).toContain('Lighthouse returned no performance score for this run.');
  });

  it('falls back to the metrics text and string findings without a summary', () => {
    const data = report(undefined);
    data.codeAnalysis.critical = ['**Slow** <b>thing</b>'];
    const html = generateHtmlReport(data);
    expect(html).toContain('87');
    expect(html).toContain('First Contentful Paint');
    expect(html).not.toContain('<b>thing</b>');
  });

  it('loads nothing from the network, even from hostile Markdown', () => {
    const hostile =
      'See ![chart](https://tracker.example/p.png) and [docs](javascript:alert(document.domain)).\n' +
      '[data](data:text/html,x) [ok](https://web.dev/lcp/) <img src="https://x.example/a.png">';
    const html = generateHtmlReport(
      report([finding()], {
        summary: summary(),
        report: hostile,
        analysis: { coreWebVitals: hostile, performanceOpportunities: '', diagnostics: '' },
      })
    );
    expect(html).not.toMatch(
      /<(img|script|link|iframe|video|audio|source|object|embed)\b[^>]*\b(src|href|data)=/i
    );
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('href="data:');
    expect(html).toContain('<a href="https://web.dev/lcp/" rel="noopener noreferrer">ok</a>');
    expect(html).toContain('See chart and docs.');
    expect(html).toContain(
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';'
    );
  });

  it('renders the sample fixture with its sample note', () => {
    const sample = JSON.parse(
      readFileSync(new URL('./__fixtures__/sample-report.json', import.meta.url), 'utf8')
    ) as PerformanceReport;
    const html = generateHtmlReport(sample);
    expect(html).toContain('Sample report.');
    expect(html).toContain('not model output');
    expect(html.match(/class="finding"/g)).toHaveLength(7);
  });
});
