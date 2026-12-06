import { describe, it, expect } from 'vitest';
import { formatMarkdownToHtml, generateJsonReport } from './output.js';

describe('formatMarkdownToHtml', () => {
  it('renders basic markdown', () => {
    const html = formatMarkdownToHtml('## Title\n\n- one\n- two\n\ntext with **bold**');
    expect(html).toContain('<h3>Title</h3>');
    expect(html).toContain('<li>one</li>');
    expect(html).toContain('<strong>bold</strong>');
  });

  it('shifts headings down one level to match the report CSS (# → h2)', () => {
    expect(formatMarkdownToHtml('# Top')).toContain('<h2>Top</h2>');
  });

  it('escapes raw HTML in the source instead of rendering it (no XSS)', () => {
    const html = formatMarkdownToHtml('before <script>alert(1)</script> after');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('encodes & in link hrefs exactly once, from &amp; or a bare &', () => {
    for (const src of ['https://x.test/?a=1&amp;b=2', 'https://x.test/?a=1&b=2']) {
      expect(formatMarkdownToHtml(`[docs](${src})`)).toContain(
        '<a href="https://x.test/?a=1&amp;b=2" rel="noopener noreferrer">docs</a>'
      );
    }
  });

  it('keeps only http(s) and # links, also after decoding character references', () => {
    expect(formatMarkdownToHtml('[x](javascript:alert(1))')).not.toContain('<a');
    expect(formatMarkdownToHtml('[x](&#106;avascript:alert(1))')).not.toContain('<a');
    expect(formatMarkdownToHtml('[x](#top)')).toContain('<a href="#top"');
  });

  it('escapes HTML inside fenced code blocks', () => {
    const html = formatMarkdownToHtml('```js\nconst x = a < b && c > d;\n```');
    expect(html).toContain('<pre>');
    expect(html).not.toContain('a < b');
    expect(html).toContain('a &lt; b');
  });
});

describe('generateJsonReport', () => {
  it('writes findings and run metadata, without the config', () => {
    const finding = {
      file: 'src/App.tsx',
      startLine: 3,
      endLine: 4,
      severity: 'warning' as const,
      title: 't',
      description: 'd',
      impact: 'i',
      solution: 's',
    };
    const json = JSON.parse(
      generateJsonReport({
        lighthouse: {
          metrics: '',
          report: '',
          analysis: { coreWebVitals: '', performanceOpportunities: '', diagnostics: '' },
        },
        codeAnalysis: { critical: [], warnings: [], suggestions: [], findings: [finding] },
        metadata: {
          timestamp: 'ts',
          duration: 1,
          config: { ai: { apiKey: 'sk-secret' } },
          mode: 'agent',
          model: 'claude-opus-5-5',
        },
      })
    );
    expect(json.findings).toEqual([finding]);
    expect(json.mode).toBe('agent');
    expect(json.model).toBe('claude-opus-5-5');
    expect(JSON.stringify(json)).not.toContain('sk-secret');
  });
});
