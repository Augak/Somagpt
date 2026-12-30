import { useState } from 'react';
import { Activity, ArrowUpRight, BookOpenCheck, ClipboardCheck, Download, UsersRound } from 'lucide-react';
import './analytics.css';

type Period = 'term' | 'month';
type ClassRow = { name: string; learners: number; attendance: number; completion: number };
type Report = {
  attendance: string;
  attendanceChange: string;
  learners: string;
  completion: string;
  followUps: string;
  trendAttendance: number[];
  trendCompletion: number[];
  labels: string[];
  classes: ClassRow[];
};

const reports: Record<Period, Report> = {
  term: {
    attendance: '94.2%', attendanceChange: '+2.1 percentage points', learners: '1,248', completion: '81%', followUps: '64',
    trendAttendance: [84, 86, 88, 87, 90, 93, 94],
    trendCompletion: [58, 62, 64, 66, 70, 77, 81],
    labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7'],
    classes: [
      { name: 'Senior 1', learners: 312, attendance: 95, completion: 84 },
      { name: 'Senior 2', learners: 307, attendance: 92, completion: 79 },
      { name: 'Senior 3', learners: 318, attendance: 91, completion: 77 },
      { name: 'Senior 4', learners: 311, attendance: 93, completion: 83 },
    ],
  },
  month: {
    attendance: '92.8%', attendanceChange: '+0.7 percentage points', learners: '1,248', completion: '78%', followUps: '71',
    trendAttendance: [90, 91, 89, 92, 91, 93, 93],
    trendCompletion: [70, 72, 73, 74, 76, 77, 78],
    labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7'],
    classes: [
      { name: 'Senior 1', learners: 312, attendance: 94, completion: 81 },
      { name: 'Senior 2', learners: 307, attendance: 91, completion: 76 },
      { name: 'Senior 3', learners: 318, attendance: 90, completion: 75 },
      { name: 'Senior 4', learners: 311, attendance: 92, completion: 80 },
    ],
  },
};

const plot = { left: 48, right: 690, top: 20, bottom: 224 };
const pointString = (values: number[]) => values.map((value, index) => {
  const x = plot.left + index * (plot.right - plot.left) / (values.length - 1);
  const y = plot.bottom - (value - 50) / 50 * (plot.bottom - plot.top);
  return `${x},${y}`;
}).join(' ');

function downloadSample(report: Report, period: Period) {
  const rows: Array<Array<string | number>> = [
    ['Soma Analytics sample report'],
    ['Data status', 'Illustrative sample only; not connected to school records'],
    ['Reporting period', period === 'term' ? 'Term view' : 'Last 30 days'],
    ['Attendance', report.attendance],
    ['Learners', report.learners],
    ['Assessment completion', report.completion],
    ['Open follow-ups', report.followUps],
    [],
    ['Class', 'Learners', 'Attendance', 'Assessment completion'],
    ...report.classes.map(item => [item.name, item.learners, `${item.attendance}%`, `${item.completion}%`]),
  ];
  const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `soma-analytics-sample-${period}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export default function AnalyticsWorkspace() {
  const [period, setPeriod] = useState<Period>('term');
  const report = reports[period];
  const attendanceStart = report.trendAttendance[0];
  const attendanceEnd = report.trendAttendance[report.trendAttendance.length - 1];
  const rise = attendanceEnd - attendanceStart;

  return <div className="analytics-view">
    <div className="analytics-brandline">
      <img src="/soma-analytics-logo.svg" alt="Soma Analytics" />
      <span className="analytics-preview-label">Product preview</span>
    </div>

    <header className="analytics-heading">
      <div className="analytics-heading-copy">
        <p className="analytics-eyebrow">SCHOOL OVERVIEW</p>
        <h1>See the whole school clearly.</h1>
        <p>Bring attendance, learning progress and follow-up into one calm, useful view.</p>
      </div>
      <div className="analytics-controls">
        <label htmlFor="analytics-period">Reporting period
          <select id="analytics-period" value={period} onChange={event => setPeriod(event.target.value as Period)}>
            <option value="term">Term view</option>
            <option value="month">Last 30 days</option>
          </select>
        </label>
        <button className="analytics-export" onClick={() => downloadSample(report, period)}><Download size={17} aria-hidden="true"/>Download sample report</button>
      </div>
    </header>

    <section className="analytics-intro" aria-label="Soma Analytics overview">
      <img src="/school-analytics.jpg" alt="School administrator reviewing attendance and learning information at a desk" />
      <div className="analytics-intro-copy">
        <p className="analytics-eyebrow">A CLEARER SCHOOL DAY</p>
        <h2>From classroom patterns to the next helpful conversation.</h2>
        <p>Start with the signal, then use the class view to decide where a closer look may help.</p>
      </div>
    </section>

    <aside className="analytics-demo-note" role="note">
      <strong>Illustrative data</strong>
      <span>Every figure below is sample data. This preview is not connected to real school or learner records.</span>
    </aside>

    <section className="analytics-metrics" aria-label="Sample school metrics">
      <article className="analytics-metric">
        <div className="analytics-metric-label"><Activity size={18} aria-hidden="true"/><span>Attendance</span></div>
        <strong>{report.attendance}</strong>
        <small className="metric-positive"><ArrowUpRight size={15} aria-hidden="true"/>{report.attendanceChange} in sample data</small>
      </article>
      <article className="analytics-metric">
        <div className="analytics-metric-label"><UsersRound size={18} aria-hidden="true"/><span>Active learners</span></div>
        <strong>{report.learners}</strong>
        <small>Across four example year groups</small>
      </article>
      <article className="analytics-metric">
        <div className="analytics-metric-label"><BookOpenCheck size={18} aria-hidden="true"/><span>Assessment completion</span></div>
        <strong>{report.completion}</strong>
        <small>Illustrative submissions recorded</small>
      </article>
      <article className="analytics-metric">
        <div className="analytics-metric-label"><ClipboardCheck size={18} aria-hidden="true"/><span>Open follow-ups</span></div>
        <strong>{report.followUps}</strong>
        <small>Example check-ins to review</small>
      </article>
    </section>

    <div className="analytics-grid">
      <section className="analytics-panel analytics-trend-panel" aria-labelledby="trend-title">
        <div className="analytics-panel-heading">
          <div><p className="analytics-eyebrow">WEEKLY MOVEMENT</p><h2 id="trend-title">Attendance and assessment completion</h2></div>
          <span className="analytics-period-tag">{period === 'term' ? 'Term view' : 'Last 30 days'}</span>
        </div>
        <div className="analytics-legend" aria-hidden="true"><span><i className="legend-attendance"/>Attendance</span><span><i className="legend-completion"/>Assessment completion</span></div>
        <div className="analytics-chart-wrap">
          <svg className="analytics-chart" viewBox="0 0 720 270" role="img" aria-labelledby="chart-title chart-desc">
            <title id="chart-title">Sample attendance and assessment completion trend</title>
            <desc id="chart-desc">Two sample percentage lines across seven weeks. Attendance ranges from {Math.min(...report.trendAttendance)} to {Math.max(...report.trendAttendance)} percent; completion ranges from {Math.min(...report.trendCompletion)} to {Math.max(...report.trendCompletion)} percent.</desc>
            {[50, 60, 70, 80, 90, 100].map(value => {
              const y = plot.bottom - (value - 50) / 50 * (plot.bottom - plot.top);
              return <g key={value}>
                <line className="chart-gridline" x1={plot.left} x2={plot.right} y1={y} y2={y}/>
                <text className="chart-axis-label" x="3" y={y + 5}>{value}%</text>
              </g>;
            })}
            <polyline className="chart-line chart-attendance" points={pointString(report.trendAttendance)}/>
            <polyline className="chart-line chart-completion" points={pointString(report.trendCompletion)}/>
            {report.trendAttendance.map((value, index) => {
              const x = plot.left + index * (plot.right - plot.left) / (report.trendAttendance.length - 1);
              const y = plot.bottom - (value - 50) / 50 * (plot.bottom - plot.top);
              return <circle key={`a-${index}`} className="chart-point chart-point-attendance" cx={x} cy={y} r="4"/>;
            })}
            {report.labels.map((label, index) => {
              const x = plot.left + index * (plot.right - plot.left) / (report.labels.length - 1);
              return <text key={label} className="chart-axis-label chart-week-label" x={x} y="256" textAnchor="middle">{label.replace('Week ', 'W')}</text>;
            })}
          </svg>
        </div>
        <p className="analytics-chart-caption">In this illustrative {period === 'term' ? 'term' : '30-day'} view, attendance moves {rise >= 0 ? 'up' : 'down'} {Math.abs(rise)} percentage points from week one to week seven.</p>
      </section>

      <aside className="analytics-panel analytics-reading-panel" aria-labelledby="reading-title">
        <p className="analytics-eyebrow">A SAMPLE READOUT</p>
        <h2 id="reading-title">What this view helps you notice</h2>
        <div className="analytics-signal">
          <span className="signal-number">01</span>
          <p><strong>Follow the trend.</strong> Weekly movement can be more useful than a single school-wide number.</p>
        </div>
        <div className="analytics-signal">
          <span className="signal-number">02</span>
          <p><strong>Find the next conversation.</strong> Compare year groups before planning staff or learner check-ins.</p>
        </div>
        <div className="analytics-reading-foot"><span className="reading-rule"/>Built to support people, not replace their judgement.</div>
      </aside>
    </div>

    <section className="analytics-panel analytics-classes-panel" aria-labelledby="classes-title">
      <div className="analytics-panel-heading">
        <div><p className="analytics-eyebrow">EXAMPLE BREAKDOWN</p><h2 id="classes-title">Class performance</h2></div>
        <span className="analytics-muted-note">Sample values only</span>
      </div>
      <div className="analytics-table-wrap">
        <table className="analytics-table">
          <caption className="visually-hidden">Illustrative learner, attendance and assessment metrics by year group</caption>
          <thead><tr><th scope="col">Year group</th><th scope="col">Learners</th><th scope="col">Attendance</th><th scope="col">Assessment completion</th></tr></thead>
          <tbody>{report.classes.map(item => <tr key={item.name}><th scope="row">{item.name}</th><td>{item.learners}</td><td>{item.attendance}%</td><td>{item.completion}%</td></tr>)}</tbody>
        </table>
      </div>
    </section>
    <footer className="analytics-footer"><span>Soma Analytics · School management preview</span><span>Sample data only · No learner records connected</span></footer>
  </div>;
}
