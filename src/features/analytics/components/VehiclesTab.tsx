import { formatShortDate } from '../../../lib/utils/format';
import { PlateText } from '../../../components/shared/PlateText';
import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { AnalyticsData } from '../hooks/useAnalyticsData';
import { ChartCard, EmptyState, PillToggle, SectionGate } from './ChartPrimitives';
import { IssueFrequencyChart } from './IssueFrequencyChart';
import {
  TOP_N_LABELS, TOP_N_OPTIONS, axisTick, chartTooltipProps, fmt, fmtThousands, getRisk, takeTopN,
} from '../utils';
import type { TopN } from '../utils';

const SCORECARD_HEADERS = ['Plate No.', 'Model', 'Total Repairs', 'Parts Cost', 'Avg Cost/Repair', 'Last Repair', 'Risk Level'];
const MONEY_HEADERS = ['Parts Cost', 'Avg Cost/Repair'];

export function VehiclesTab({ vehicles, issueFreq, sections, retry, costsHidden }: AnalyticsData) {
  const [vehPeriod, setVehPeriod] = useState<TopN>('top5');
  const [issuePeriod, setIssuePeriod] = useState<TopN>('top5');

  const filteredVehicles = takeTopN(vehicles, vehPeriod);
  const filteredIssues = takeTopN(issueFreq, issuePeriod);
  const headers = costsHidden ? SCORECARD_HEADERS.filter(h => !MONEY_HEADERS.includes(h)) : SCORECARD_HEADERS;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Vehicle Reliability Table */}
      <div className="premium-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <span className="text-heading" style={{ fontWeight: 700, color: 'var(--text)' }}>Vehicle Reliability Scorecard</span>
          <span className="text-caption" style={{ color: 'var(--muted-foreground)' }}>{vehicles.length} vehicles tracked</span>
        </div>
        <SectionGate state={sections.vehicles} onRetry={() => retry('vehicles')} height={240}>
        {vehicles.length === 0
          ? <EmptyState label="No vehicle data" />
          : (
            <div style={{ overflowX: 'auto' }}>
              <table className="text-body" style={{ width: '100%', borderCollapse: 'collapse',  }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {headers.map(h => (
                      <th key={h} className="text-caption" style={{ padding: '9px 12px', textAlign: 'left', color: 'var(--muted-foreground)', fontWeight: 700, whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {vehicles.map((v, i) => {
                    const risk = getRisk(v.total_repairs);
                    return (
                      <tr key={i} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.1s' }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-alt)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <td style={{ padding: '10px 12px' }}><PlateText plate={v.vehicle_plate} /></td>
                        <td style={{ padding: '10px 12px', color: 'var(--muted-foreground)' }}>{v.vehicle_model || '—'}</td>
                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 600, color: 'var(--text)' }}>{v.total_repairs}</span>
                            <div style={{ flex: 1, height: 4, background: 'var(--border)', borderRadius: 4, maxWidth: 60 }}>
                              <div style={{ height: '100%', borderRadius: 4, background: risk.color, width: `${Math.min(100, (v.total_repairs / 15) * 100)}%` }} />
                            </div>
                          </div>
                        </td>
                        {!costsHidden && <td style={{ padding: '10px 12px', color: 'var(--text)' }}><span className="font-mono">{fmt(v.total_parts_cost)}</span></td>}
                        {!costsHidden && <td style={{ padding: '10px 12px', color: 'var(--muted-foreground)' }}><span className="font-mono">{fmt(v.avg_repair_cost)}</span></td>}
                        <td className="text-small" style={{ padding: '10px 12px', color: 'var(--muted-foreground)' }}>{v.latest_repair_date ? formatShortDate(v.latest_repair_date) : '—'}</td>
                        <td style={{ padding: '10px 12px' }}>
                          <span className="text-caption" style={{ background: risk.bg, color: risk.color, padding: '3px 9px', borderRadius: 6, fontWeight: 600 }}>
                            {risk.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionGate>
      </div>

      <div className={`grid grid-cols-1 gap-4 *:min-w-0 ${costsHidden ? '' : 'lg:grid-cols-2'}`}>
        <ChartCard
          title="Top Recurring Repair Issues"
          extraRight={<PillToggle options={TOP_N_OPTIONS} value={issuePeriod} onChange={setIssuePeriod} labels={TOP_N_LABELS} />}
        >
          <SectionGate state={sections.issueFreq} onRetry={() => retry('issueFreq')} height={220}>
          {filteredIssues.length === 0
            ? <EmptyState label="No issue frequency data" />
            : <IssueFrequencyChart data={filteredIssues} gradientId="gradIssueBar" />}
          </SectionGate>
        </ChartCard>

        {!costsHidden && <ChartCard
          title="Repair Spend by Vehicle"
          extraRight={<PillToggle options={TOP_N_OPTIONS} value={vehPeriod} onChange={setVehPeriod} labels={TOP_N_LABELS} />}
        >
          <SectionGate state={sections.vehicles} onRetry={() => retry('vehicles')} height={220}>
          {filteredVehicles.length === 0
            ? <EmptyState label="No vehicle data" />
            : (
              <div style={{ maxHeight: 340, overflowY: 'auto', paddingRight: 6 }}>
                <div style={{ height: Math.max(200, filteredVehicles.length * 36), minWidth: '100%' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={filteredVehicles} layout="vertical" margin={{ top: 24, right: 60, left: 8, bottom: 8 }}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" orientation="top" tick={axisTick} tickFormatter={v => fmtThousands(v)} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="vehicle_plate" tick={axisTick} width={80} axisLine={false} tickLine={false} />
                      <Tooltip {...chartTooltipProps} formatter={(v) => [fmt(Number(v)), 'Total Spend']} labelFormatter={(l) => `Plate: ${l}`} />
                      <Bar dataKey="total_parts_cost" name="Parts Cost" fill="var(--primary)" radius={[0, 6, 6, 0]}
                        label={{ position: 'right', fill: 'var(--muted-foreground)', fontSize: 12, formatter: (v: unknown) => fmtThousands(v, 1) }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </SectionGate>
        </ChartCard>}
      </div>
    </div>
  );
}
