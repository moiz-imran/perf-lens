// Renders the sample report data to HTML, to preview the report design without a scan.
//   npm run report:sample [-- out.html]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateHtmlReport } from '../src/utils/htmlReport.js';

const sample = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/utils/__fixtures__/sample-report.json'
);
const out = path.resolve(process.argv[2] ?? 'performance-report-sample.html');
fs.writeFileSync(out, generateHtmlReport(JSON.parse(fs.readFileSync(sample, 'utf8'))));
console.log(`Wrote ${out}`);
