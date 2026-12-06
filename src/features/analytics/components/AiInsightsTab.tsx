import { ThumbsUp, ThumbsDown } from 'lucide-react';
import type { AnalyticsData } from '../hooks/useAnalyticsData';
import { ChartCard, EmptyState, KpiCard, SectionGate } from './ChartPrimitives';
import { getAiFeedbackStats } from '../utils';

function FeedbackStat({ count, label, color, icon: Icon }: { count: number; label: string; color: string; icon: typeof ThumbsUp }) {
  return (
    // Inside a chart card: a plain row, never a tinted box (spec 0016, Banned).
    <div className="flex flex-1 items-center gap-3">
      <Icon aria-hidden="true" className="size-5 shrink-0" style={{ color }} />
      <div>
        <div className="tabular-nums text-heading font-semibold text-foreground">{count}</div>
        <div className="text-small text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

export function AiInsightsTab({ aiStats, sections, retry }: AnalyticsData) {
  const { totalFb, helpful, notHelpful, satRate, avgRating } = getAiFeedbackStats(aiStats);

  const satColor = satRate >= 80 ? 'var(--success)' : satRate >= 50 ? 'var(--warning)' : 'var(--danger)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <SectionGate state={sections.aiStats} onRetry={() => retry('aiStats')} height={300}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="grid grid-cols-1 gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total AI Diagnoses" value={aiStats?.total_interactions ?? 0} />
        <KpiCard label="Satisfaction Rate" value={`${satRate}%`} note={`Based on ${totalFb} mechanic ratings`} />
        <KpiCard label="Avg Rating" value={`${avgRating.toFixed(1)} / 5`} />
        <KpiCard label="Feedback Received" value={totalFb} />
      </div>

      <ChartCard title="Mechanic Feedback Summary">
          {totalFb === 0 ? <EmptyState label="No ratings yet" /> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 4 }}>
            <div style={{ display: 'flex', gap: 16 }}>
              <FeedbackStat count={helpful} label="Helpful Feedback" color="var(--success)" icon={ThumbsUp} />
              <FeedbackStat count={notHelpful} label="Not Helpful" color="var(--danger)" icon={ThumbsDown} />
            </div>

            <div>
              <div className="text-small" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, color: 'var(--muted-foreground)' }}>
                <span style={{ fontWeight: 600 }}>Mechanic Satisfaction</span>
                <span style={{ fontWeight: 700, color: satColor }}>{satRate}%</span>
              </div>
              <div style={{ height: 8, background: 'var(--surface-alt)', borderRadius: 4, overflow: 'hidden', border: '1px solid var(--border)' }}>
                <div style={{ height: '100%', borderRadius: 4, background: 'linear-gradient(90deg, var(--success), var(--primary))', width: `${satRate}%`, transition: 'width 0.6s ease' }} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface-alt)', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border)' }}>
              <span className="text-small" style={{ color: 'var(--muted-foreground)', fontWeight: 600 }}>Overall Quality Score</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', gap: 3 }}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <span key={star} className="text-group" style={{ color: star <= Math.round(avgRating) ? 'var(--warning)' : 'var(--border)' }}>★</span>
                  ))}
                </div>
                <span className="text-heading" style={{ fontWeight: 700, color: 'var(--text)',  }}>{avgRating.toFixed(1)} / 5</span>
              </div>
            </div>
          </div>
          )}
      </ChartCard>
      </div>
      </SectionGate>
    </div>
  );
}
