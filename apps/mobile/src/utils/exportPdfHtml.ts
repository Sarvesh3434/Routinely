import type {
  Activity,
  ActivityLog,
  Resolution,
  ResolutionStep,
} from '@routinely/shared';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PdfReportInput {
  displayName: string;
  generatedDate: string;
  currentStreak: number;
  longestStreak: number;
  totalCompleted: number;
  overallCompletionPct: number;
  activities: Activity[];
  resolutions: Resolution[];
  resolutionSteps: ResolutionStep[];
  logs: ActivityLog[];
}

export function buildReportHtml(input: PdfReportInput): string {
  const activityTitleById = new Map(input.activities.map((a) => [a.id, a.title]));
  const activeActivities = input.activities.filter((a) => !a.deletedAt);
  const activeResolutions = input.resolutions.filter((r) => !r.deletedAt);
  const activeSteps = input.resolutionSteps.filter((s) => !s.deletedAt);

  const stepsByResolution = new Map<string, ResolutionStep[]>();
  for (const s of activeSteps) {
    const list = stepsByResolution.get(s.resolutionId) ?? [];
    list.push(s);
    stepsByResolution.set(s.resolutionId, list);
  }

  const recentLogs = [...input.logs]
    .filter((l) => !l.deletedAt)
    .sort((a, b) => b.logDate.localeCompare(a.logDate))
    .slice(0, 100);

  const activityRows =
    activeActivities.length === 0
      ? '<tr><td colspan="4" class="empty">No activities recorded yet.</td></tr>'
      : activeActivities
          .map(
            (a) => `
        <tr>
          <td><strong>${escapeHtml(a.title)}</strong></td>
          <td class="cap">${escapeHtml(a.frequency)}</td>
          <td>${a.trackingType === 'checkbox' ? 'Checkbox' : `${a.targetValue} ${escapeHtml(a.targetUnit)}`}</td>
          <td><span class="pill ${a.status === 'active' ? 'pill-ok' : 'pill-muted'}">${escapeHtml(a.status)}</span></td>
        </tr>`
          )
          .join('');

  const resolutionRows =
    activeResolutions.length === 0
      ? '<tr><td colspan="4" class="empty">No long-term resolutions yet.</td></tr>'
      : activeResolutions
          .map((r) => {
            const steps = stepsByResolution.get(r.id) ?? [];
            const done = steps.filter((s) => s.isCompleted).length;
            const pct =
              steps.length > 0
                ? Math.round((done / steps.length) * 100)
                : r.targetValue > 0
                  ? Math.min(100, Math.round((r.currentValue / r.targetValue) * 100))
                  : 0;
            const nextStep = steps.find((s) => !s.isCompleted);
            return `
        <tr>
          <td><strong>${escapeHtml(r.title)}</strong>${nextStep ? `<div class="sub">Next: ${escapeHtml(nextStep.title)}</div>` : ''}</td>
          <td>${r.targetDate ? escapeHtml(r.targetDate) : '—'}</td>
          <td>${steps.length > 0 ? `${done}/${steps.length} steps` : `${r.currentValue}/${r.targetValue} ${escapeHtml(r.targetUnit)}`}</td>
          <td><strong>${pct}%</strong></td>
        </tr>`;
          })
          .join('');

  const logRows =
    recentLogs.length === 0
      ? '<tr><td colspan="4" class="empty">No activity logs recorded yet.</td></tr>'
      : recentLogs
          .map((l) => {
            const title = activityTitleById.get(l.activityId) ?? 'Activity';
            return `
        <tr>
          <td>${escapeHtml(l.logDate)}</td>
          <td>${escapeHtml(title)}${l.note ? `<div class="sub">${escapeHtml(l.note)}</div>` : ''}</td>
          <td>${l.value} / ${l.targetValueSnapshot} ${escapeHtml(l.targetUnitSnapshot)}</td>
          <td><span class="pill ${l.isCompleted ? 'pill-ok' : 'pill-warn'}">${l.isCompleted ? 'Done' : 'Partial'}</span></td>
        </tr>`;
          })
          .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Routinely Progress Report</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      color: #0F172A;
      margin: 0;
      padding: 28px;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 18px 22px;
      border-radius: 14px;
      background: #0E0A20;
      color: #F8FAFC;
      margin-bottom: 20px;
    }
    .brand { font-size: 22px; font-weight: 800; letter-spacing: -0.3px; }
    .brand span { color: #A78BFA; }
    .meta { text-align: right; color: #CBD5E1; font-size: 11px; }
    .kpis {
      display: flex;
      gap: 12px;
      margin-bottom: 22px;
    }
    .kpi {
      flex: 1;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      padding: 12px 14px;
      background: #F8FAFC;
    }
    .kpi-value { font-size: 20px; font-weight: 800; color: #0E0A20; }
    .kpi-label { font-size: 10px; color: #64748B; text-transform: uppercase; letter-spacing: 0.4px; margin-top: 2px; }
    h2 {
      font-size: 14px;
      font-weight: 700;
      color: #1E293B;
      margin: 20px 0 8px;
      padding-bottom: 4px;
      border-bottom: 2px solid #7C5CFF;
      display: inline-block;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
    }
    th {
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #475569;
      background: #F1F5F9;
      padding: 8px 10px;
      border-bottom: 1px solid #CBD5E1;
    }
    td {
      padding: 8px 10px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: top;
    }
    .cap { text-transform: capitalize; }
    .sub { font-size: 10px; color: #64748B; margin-top: 2px; }
    .empty { color: #64748B; font-style: italic; text-align: center; padding: 14px; }
    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
      text-transform: capitalize;
    }
    .pill-ok { background: #DCFCE7; color: #166534; }
    .pill-warn { background: #FEF3C7; color: #92400E; }
    .pill-muted { background: #E2E8F0; color: #475569; }
    .footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #E2E8F0;
      color: #94A3B8;
      font-size: 10px;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Routinely<span>.</span></div>
      <div style="color:#CBD5E1;font-size:11px;">Personal Habits &amp; Resolutions Report</div>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(input.displayName || 'Routinely User')}</strong></div>
      <div>Generated ${escapeHtml(input.generatedDate)}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-value">${input.currentStreak}d</div>
      <div class="kpi-label">Current Streak</div>
    </div>
    <div class="kpi">
      <div class="kpi-value">${input.longestStreak}d</div>
      <div class="kpi-label">Longest Streak</div>
    </div>
    <div class="kpi">
      <div class="kpi-value">${input.totalCompleted}</div>
      <div class="kpi-label">Tasks Completed</div>
    </div>
    <div class="kpi">
      <div class="kpi-value">${input.overallCompletionPct}%</div>
      <div class="kpi-label">Completion Rate</div>
    </div>
  </div>

  <h2>Activities (${activeActivities.length})</h2>
  <table>
    <thead>
      <tr><th>Title</th><th>Frequency</th><th>Target</th><th>Status</th></tr>
    </thead>
    <tbody>${activityRows}</tbody>
  </table>

  <h2>Resolutions &amp; Roadmaps (${activeResolutions.length})</h2>
  <table>
    <thead>
      <tr><th>Resolution</th><th>Target Date</th><th>Progress</th><th>%</th></tr>
    </thead>
    <tbody>${resolutionRows}</tbody>
  </table>

  <h2>Recent Activity Logs (Latest ${recentLogs.length})</h2>
  <table>
    <thead>
      <tr><th>Date</th><th>Activity</th><th>Recorded</th><th>Status</th></tr>
    </thead>
    <tbody>${logRows}</tbody>
  </table>

  <div class="footer">Generated offline by Routinely · Plan • Track • Achieve</div>
</body>
</html>`;
}
