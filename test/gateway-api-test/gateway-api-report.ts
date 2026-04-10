/**
 * OpenClaw Gateway API Test Report Generator
 * 
 * 生成详细的HTML/JSON测试报告
 */

import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import type { TestReport, TestCaseResult } from './gateway-api-tester.js';

// ============================================================================
// Report Formatter
// ============================================================================

export interface ReportOptions {
  outputDir?: string;
  format?: 'html' | 'json' | 'markdown';
  includePayloads?: boolean;
}

export class ReportGenerator {
  private outputDir: string;
  private includePayloads: boolean;

  constructor(options: ReportOptions = {}) {
    this.outputDir = options.outputDir || './test-reports';
    this.includePayloads = options.includePayloads ?? false;
    
    if (!existsSync(this.outputDir)) {
      mkdirSync(this.outputDir, { recursive: true });
    }
  }

  generateHtmlReport(report: TestReport): string {
    const timestamp = new Date().toISOString();
    const { summary } = report;
    const passRate = ((summary.passed / summary.total) * 100).toFixed(1);
    
    // Group results by category
    const byCategory = this.groupByCategory(report.results);
    
    const categoryRows = Object.entries(byCategory).map(([category, results]) => {
      const passed = results.filter(r => r.passed).length;
      const total = results.length;
      const categoryPassRate = ((passed / total) * 100).toFixed(0);
      const statusClass = passed === total ? 'success' : passed > 0 ? 'warning' : 'danger';
      
      const methodRows = results.map(r => `
        <tr class="${r.passed ? 'table-success' : 'table-danger'}">
          <td>${r.method}</td>
          <td><span class="badge badge-${r.passed ? 'success' : 'danger'}">${r.passed ? 'PASS' : 'FAIL'}</span></td>
          <td>${r.duration}ms</td>
          <td>${r.error || '-'}</td>
        </tr>
      `).join('');
      
      return `
        <div class="card mb-3">
          <div class="card-header d-flex justify-content-between align-items-center">
            <h5 class="mb-0">
              <span class="badge badge-${statusClass}">${passed}/${total}</span>
              ${category}
            </h5>
            <span class="text-muted">${categoryPassRate}%</span>
          </div>
          <div class="card-body">
            <table class="table table-sm table-hover">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                ${methodRows}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OpenClaw Gateway API Test Report</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
  <style>
    body { padding: 20px; background: #f8f9fa; }
    .card { box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .badge { font-size: 0.9em; }
    .summary-card { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; }
    .summary-card .badge { background: rgba(255,255,255,0.2); }
    pre { max-height: 200px; overflow: auto; }
    .error-trace { font-size: 0.85em; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <h1 class="mb-4">🧪 OpenClaw Gateway API Test Report</h1>
    <p class="text-muted">Generated: ${timestamp}</p>
    
    <!-- Summary Cards -->
    <div class="row mb-4">
      <div class="col-md-3">
        <div class="card summary-card">
          <div class="card-body text-center">
            <h2 class="mb-0">${summary.total}</h2>
            <p class="mb-0">Total Tests</p>
          </div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="card bg-success text-white">
          <div class="card-body text-center">
            <h2 class="mb-0">${summary.passed}</h2>
            <p class="mb-0">Passed</p>
          </div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="card bg-danger text-white">
          <div class="card-body text-center">
            <h2 class="mb-0">${summary.failed}</h2>
            <p class="mb-0">Failed</p>
          </div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="card bg-info text-white">
          <div class="card-body text-center">
            <h2 class="mb-0">${passRate}%</h2>
            <p class="mb-0">Pass Rate</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Duration -->
    <div class="alert alert-secondary mb-4">
      <strong>Total Duration:</strong> ${summary.duration}ms (${(summary.duration / 1000).toFixed(2)}s)
    </div>
    
    <!-- Results by Category -->
    <h2 class="mb-3">📂 Results by Category</h2>
    ${categoryRows}
    
    <!-- Errors -->
    ${report.errors.length > 0 ? `
      <h2 class="mb-3 text-danger">❌ System Errors</h2>
      <div class="alert alert-danger">
        <ul class="mb-0">
          ${report.errors.map(e => `<li>${e.message}</li>`).join('')}
        </ul>
      </div>
    ` : ''}
    
    <!-- Footer -->
    <hr>
    <footer class="text-center text-muted">
      <p>OpenClaw Gateway API Tester v1.0.0</p>
      <p>Generated by gateway-api-tester</p>
    </footer>
  </div>
  
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>`;
  }

  generateMarkdownReport(report: TestReport): string {
    const timestamp = new Date().toISOString();
    const { summary } = report;
    const passRate = ((summary.passed / summary.total) * 100).toFixed(1);
    
    const byCategory = this.groupByCategory(report.results);
    
    const categorySections = Object.entries(byCategory).map(([category, results]) => {
      const passed = results.filter(r => r.passed).length;
      const total = results.length;
      const status = passed === total ? '✅' : passed > 0 ? '⚠️' : '❌';
      
      const methodRows = results.map(r => {
        const statusIcon = r.passed ? '✅' : '❌';
        const error = r.error ? ` - ${r.error}` : '';
        return `| ${r.method} | ${statusIcon} | ${r.duration}ms |${error}`;
      }).join('\n');
      
      return `## ${status} ${category} (${passed}/${total})

| Method | Status | Duration | Error |
|--------|--------|----------|-------|
${methodRows}`;
    }).join('\n\n');

    return `# OpenClaw Gateway API Test Report

**Generated:** ${timestamp}

## Summary

| Metric | Value |
|--------|-------|
| Total Tests | ${summary.total} |
| Passed | ${summary.passed} |
| Failed | ${summary.failed} |
| Pass Rate | ${passRate}% |
| Duration | ${summary.duration}ms |

## Results by Category

${categorySections}

${report.errors.length > 0 ? `## System Errors

${report.errors.map(e => `- ${e.message}`).join('\n')}` : ''}

---

*Generated by OpenClaw Gateway API Tester*`;
  }

  generateJsonReport(report: TestReport): string {
    return JSON.stringify(report, null, 2);
  }

  groupByCategory(results: TestCaseResult[]): Record<string, TestCaseResult[]> {
    const grouped: Record<string, TestCaseResult[]> = {};
    
    for (const result of results) {
      if (!grouped[result.category]) {
        grouped[result.category] = [];
      }
      grouped[result.category].push(result);
    }
    
    return grouped;
  }

  async saveReport(report: TestReport, format: 'html' | 'json' | 'markdown' = 'html'): Promise<string> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    let content: string;
    let filename: string;
    
    switch (format) {
      case 'html':
        content = this.generateHtmlReport(report);
        filename = `report-${timestamp}.html`;
        break;
      case 'markdown':
        content = this.generateMarkdownReport(report);
        filename = `report-${timestamp}.md`;
        break;
      case 'json':
        content = this.generateJsonReport(report);
        filename = `report-${timestamp}.json`;
        break;
    }
    
    const filepath = join(this.outputDir, filename);
    writeFileSync(filepath, content, 'utf-8');
    
    return filepath;
  }
}

// ============================================================================
// CLI Tool
// ============================================================================

async function main() {
  const args = process.argv.slice(2);
  const inputFile = args[0];
  const format = (args[1] as 'html' | 'json' | 'markdown') || 'html';

  if (!inputFile) {
    console.error('Usage: tsx report.ts <report-json-file> [html|json|markdown]');
    process.exit(1);
  }

  const { readFileSync } = await import('fs');
  const report: TestReport = JSON.parse(readFileSync(inputFile, 'utf-8'));
  
  const generator = new ReportGenerator();
  const filepath = await generator.saveReport(report, format);
  
  console.log(`✅ Report saved to: ${filepath}`);
}

main().catch(console.error);
