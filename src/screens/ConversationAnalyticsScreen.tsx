import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useHospital } from '../context/HospitalContext';

type PeriodKey = 'Last 7 Days' | 'Last 30 Days' | 'This Quarter';

const PERIOD_DATA: Record<
  PeriodKey,
  {
    resolutionRate: string;
    resolutionDelta: string;
    bookingConversion: string;
    bookingSub: string;
    avgDuration: string;
    avgLatency: string;
    escalationRate: string;
    unresolvedSub: string;
    aiPercent: number;
    aiCount: string;
    humanCount: string;
    bars: { label: string; height: number; calls: number; highlight?: boolean }[];
  }
> = {
  'Last 7 Days': {
    resolutionRate: '82.4%',
    resolutionDelta: '+4.1% vs last week',
    bookingConversion: '76.8%',
    bookingSub: '112 booked today',
    avgDuration: '03:18',
    avgLatency: 'Avg AI response: 0.8s',
    escalationRate: '17.6%',
    unresolvedSub: '1.4% unresolved',
    aiPercent: 82.4,
    aiCount: 'AI Handled (1,540)',
    humanCount: 'Human Handover (329)',
    bars: [
      { label: 'Sat', height: 68, calls: 214 },
      { label: 'Sun', height: 45, calls: 142 },
      { label: 'Mon', height: 88, calls: 278 },
      { label: 'Tue', height: 82, calls: 261 },
      { label: 'Wed', height: 92, calls: 294 },
      { label: 'Thu', height: 79, calls: 249 },
      { label: 'Fri', height: 96, calls: 308, highlight: true },
    ],
  },
  'Last 30 Days': {
    resolutionRate: '80.9%',
    resolutionDelta: '+6.3% vs prior month',
    bookingConversion: '74.2%',
    bookingSub: '3,190 booked this month',
    avgDuration: '03:24',
    avgLatency: 'Avg AI response: 0.9s',
    escalationRate: '19.1%',
    unresolvedSub: '1.8% unresolved',
    aiPercent: 80.9,
    aiCount: 'AI Handled (6,420)',
    humanCount: 'Human Handover (1,515)',
    bars: [
      { label: 'W1', height: 72, calls: 1020 },
      { label: 'W2', height: 79, calls: 1110 },
      { label: 'W3', height: 84, calls: 1190 },
      { label: 'W4', height: 94, calls: 1325, highlight: true },
      { label: 'W5', height: 61, calls: 865 },
      { label: 'W6', height: 86, calls: 1215 },
      { label: 'W7', height: 91, calls: 1210 },
    ],
  },
  'This Quarter': {
    resolutionRate: '79.6%',
    resolutionDelta: '+8.7% QoQ',
    bookingConversion: '73.5%',
    bookingSub: '9,480 booked this quarter',
    avgDuration: '03:31',
    avgLatency: 'Avg AI response: 0.9s',
    escalationRate: '20.4%',
    unresolvedSub: '2.1% unresolved',
    aiPercent: 79.6,
    aiCount: 'AI Handled (18,910)',
    humanCount: 'Human Handover (4,846)',
    bars: [
      { label: 'Oct 1', height: 64, calls: 2810 },
      { label: 'Oct 15', height: 74, calls: 3180 },
      { label: 'Nov 1', height: 81, calls: 3420 },
      { label: 'Nov 15', height: 85, calls: 3590 },
      { label: 'Dec 1', height: 90, calls: 3740 },
      { label: 'Dec 6', height: 87, calls: 3650 },
      { label: 'Dec 11', height: 97, calls: 3966, highlight: true },
    ],
  },
};

export const ConversationAnalyticsScreen: React.FC = () => {
  const { setActiveScreen } = useHospital();
  const [period, setPeriod] = useState<PeriodKey>('Last 7 Days');

  const data = PERIOD_DATA[period];
  const humanPercent = +(100 - data.aiPercent).toFixed(1);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold tracking-[-0.3px] text-dark-navy">
            Conversation Analytics
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-1">
            Performance metrics across AI resolution, response latency, appointment conversion, and escalation rates.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Analytics time range"
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            className="rounded-lg bg-surface-card border border-outline-subtle text-[14px] font-label font-medium px-3 py-2"
          >
            <option value="Last 7 Days">Last 7 Days</option>
            <option value="Last 30 Days">Last 30 Days</option>
            <option value="This Quarter">This Quarter</option>
          </select>
          <button
            type="button"
            onClick={() => setActiveScreen('reports')}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-[14px] font-medium hover:bg-dark-navy transition-colors whitespace-nowrap"
          >
            View Reports
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm">
          <h2 className="font-title text-[14px] font-semibold text-on-surface-muted">
            AI Resolution Rate
          </h2>
          <p className="font-display text-[32px] leading-[40px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums mt-2">
            {data.resolutionRate}
          </p>
          <p className="text-[12px] text-on-success-container mt-1">{data.resolutionDelta}</p>
        </article>
        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm">
          <h2 className="font-title text-[14px] font-semibold text-on-surface-muted">
            Booking Conversion
          </h2>
          <p className="font-display text-[32px] leading-[40px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums mt-2">
            {data.bookingConversion}
          </p>
          <p className="text-[12px] text-on-surface-muted mt-1">{data.bookingSub}</p>
        </article>
        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm">
          <h2 className="font-title text-[14px] font-semibold text-on-surface-muted">
            Avg Call Duration
          </h2>
          <p className="font-display text-[32px] leading-[40px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums mt-2">
            {data.avgDuration}
          </p>
          <p className="text-[12px] text-on-surface-muted mt-1">{data.avgLatency}</p>
        </article>
        <article className="bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm">
          <h2 className="font-title text-[14px] font-semibold text-on-surface-muted">
            Human Escalation Rate
          </h2>
          <p className="font-display text-[32px] leading-[40px] font-bold tracking-[-0.5px] text-dark-navy tabular-nums mt-2">
            {data.escalationRate}
          </p>
          <p className="text-[12px] text-on-warning-container mt-1">{data.unresolvedSub}</p>
        </article>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
              Total Calls Over Time ({period})
            </h2>
            <span className="font-mono text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">
              Peak: {Math.max(...data.bars.map((b) => b.calls)).toLocaleString()} calls
            </span>
          </div>

          <div className="w-full h-60 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bars} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: '#EAF2FF' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#FFFFFF',
                    color: '#334155',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="calls" name="Calls" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {data.bars.map((entry) => (
                    <Cell key={entry.label} fill={entry.highlight ? '#0D9488' : '#2563EB'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 bg-surface-card border border-outline-subtle rounded-lg p-5 shadow-sm flex flex-col gap-4 min-w-0">
          <h2 className="font-headline text-[20px] font-semibold text-dark-navy">
            AI vs Human Handled
          </h2>
          <div className="flex flex-col gap-3">
            <div className="flex justify-between text-[14px]">
              <span>AI Autonomous Resolution</span>
              <span className="font-mono tabular-nums text-dark-navy font-semibold">
                {data.aiPercent}%
              </span>
            </div>
            <div className="w-full h-4 rounded-full bg-surface overflow-hidden flex">
              <div className="bg-secondary h-full" style={{ width: `${data.aiPercent}%` }} />
              <div className="bg-urgent h-full" style={{ width: `${humanPercent}%` }} />
            </div>
            <div className="flex justify-between text-[12px] text-on-surface-muted">
              <span>{data.aiCount}</span>
              <span>{data.humanCount}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-outline-subtle flex flex-col gap-2.5">
            <h3 className="font-title text-[14px] font-semibold text-dark-navy">
              Most Common Patient Enquiries
            </h3>
            <div className="flex justify-between text-[14px] gap-2">
              <span>Specialist Appointment Booking</span>
              <span className="font-mono tabular-nums shrink-0">41%</span>
            </div>
            <div className="flex justify-between text-[14px] gap-2">
              <span>Clinic Timings &amp; Doctor Availability</span>
              <span className="font-mono tabular-nums shrink-0">28%</span>
            </div>
            <div className="flex justify-between text-[14px] gap-2">
              <span>Lab Results &amp; Prep Instructions</span>
              <span className="font-mono tabular-nums shrink-0">19%</span>
            </div>
            <div className="flex justify-between text-[14px] gap-2">
              <span>Insurance &amp; Billing Desk</span>
              <span className="font-mono tabular-nums shrink-0">12%</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
