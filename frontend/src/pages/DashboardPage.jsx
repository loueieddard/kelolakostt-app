import React from 'react';
import {
  AlertTriangle,
  TrendingUp,
  Wallet,
  Home,
  Wrench,
  ShieldCheck,
  Info,
  ArrowUpRight,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import { formatRp } from '../utils/formatters';

export default function DashboardPage({ onNavigate }) {
  const { dashboard, isInitialLoading } = useKost();

  if (isInitialLoading || !dashboard) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-md border border-hairline bg-white p-5"
          />
        ))}
      </div>
    );
  }

  const { kostIndex, kpis, decisionAlerts } = dashboard;
  const components = kostIndex.components;

  const bars = [
    {
      label: 'Okupansi Kamar',
      weight: '30%',
      raw: components.occupancy.rawScore,
      weighted: components.occupancy.weightedScore,
      detail: components.occupancy.detail,
      warn: components.occupancy.rawScore < 70,
    },
    {
      label: 'Ketepatan Bayar',
      weight: '25%',
      raw: components.paymentTimeliness.rawScore,
      weighted: components.paymentTimeliness.weightedScore,
      detail: components.paymentTimeliness.detail,
      warn: components.paymentTimeliness.rawScore < 85,
    },
    {
      label: 'Efisiensi Operasional',
      weight: '25%',
      raw: components.operationalEfficiency.rawScore,
      weighted: components.operationalEfficiency.weightedScore,
      detail: components.operationalEfficiency.detail,
      warn: components.operationalEfficiency.rawScore < 65,
    },
    {
      label: 'Rasio Maintenance',
      weight: '20%',
      raw: components.maintenanceRatio.rawScore,
      weighted: components.maintenanceRatio.weightedScore,
      detail: components.maintenanceRatio.detail,
      warn: components.maintenanceRatio.rawScore < 75,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-hairline bg-white p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
              Tingkat Okupansi
            </span>
            <Home className="h-4 w-4 text-emerald-forest" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink tabular-nums">
            {kpis.occupancyRatePercent}%
          </p>
          <p className="mt-1 font-mono text-xs text-ink-secondary tabular-nums">
            {kpis.occupiedRooms} terisi • {kpis.availableRooms} kosong ({kpis.totalRooms} unit)
          </p>
        </div>

        <div className="rounded-md border border-hairline bg-white p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
              Saldo Kas Aktual (101)
            </span>
            <Wallet className="h-4 w-4 text-emerald-forest" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-ink tabular-nums">
            {formatRp(kpis.cashBalance)}
          </p>
          <p className="mt-1 font-mono text-xs text-ink-secondary tabular-nums">
            Liabilitas 201+202: {formatRp(kpis.depositLiabilityBalance + kpis.deferredRevenueBalance)}
          </p>
        </div>

        <div className="rounded-md border border-hairline bg-white p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
              Laba Bersih Berjalan
            </span>
            <TrendingUp
              className={`h-4 w-4 ${
                kpis.netIncome >= 0 ? 'text-emerald-forest' : 'text-terracotta'
              }`}
            />
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              kpis.netIncome >= 0 ? 'text-emerald-forest' : 'text-terracotta'
            }`}
          >
            {formatRp(kpis.netIncome, true)}
          </p>
          <p className="mt-1 font-mono text-xs text-ink-secondary tabular-nums">
            Rev {formatRp(kpis.totalRevenue)} • Ops {formatRp(kpis.operatingExpenses)}
          </p>
        </div>

        <div className="rounded-md border border-hairline bg-white p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
              Maintenance Tertinggi
            </span>
            <Wrench className="h-4 w-4 text-terracotta" />
          </div>
          {kpis.highestMaintenanceRoom ? (
            <>
              <p className="mt-2 font-mono text-2xl font-bold text-terracotta tabular-nums">
                {kpis.highestMaintenanceRoom.roomNumber}{' '}
                <span className="text-base">
                  ({kpis.highestMaintenanceRoom.maintenanceToRatePercent}%)
                </span>
              </p>
              <p className="mt-1 font-mono text-xs text-ink-secondary tabular-nums">
                Beban 502: {formatRp(kpis.highestMaintenanceRoom.totalMaintenanceCost)} / tarif{' '}
                {formatRp(kpis.highestMaintenanceRoom.monthlyRate)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 font-mono text-xl font-bold text-emerald-forest">Rp 0</p>
              <p className="mt-1 text-xs text-ink-secondary">Belum ada beban perbaikan kamar.</p>
            </>
          )}
        </div>
      </section>

      {/* Main Asymmetric Split: KOST-Index (7 cols) + Owner Decision Center (5 cols) */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* KOST-Index Composite Card */}
        <div className="rounded-md border border-hairline bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                ALGORITMA KESEHATAN BISNIS REAL-TIME
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-ink">
                KOST-Index Composite Score
              </h2>
            </div>

            <div className="flex items-baseline gap-1.5 rounded border border-emerald-border bg-emerald-soft px-3.5 py-2">
              <span className="font-mono text-3xl font-bold text-emerald-forest tabular-nums">
                {kostIndex.score}
              </span>
              <span className="font-mono text-xs font-medium text-emerald-forest/80">/ 100</span>
            </div>
          </div>

          <div className="mt-4 rounded bg-ink px-3.5 py-2.5 font-mono text-[11.5px] text-emerald-border">
            {kostIndex.formula}
          </div>

          <div className="mt-5 space-y-4">
            {bars.map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-ink">{item.label}</span>{' '}
                    <span className="font-mono text-ink-muted">({item.weight})</span>
                  </div>
                  <div className="font-mono font-semibold tabular-nums">
                    <span className={item.warn ? 'text-terracotta' : 'text-ink'}>
                      {item.raw} / 100
                    </span>
                    <span className="text-ink-muted"> • +{item.weighted}</span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-alabaster">
                  <div
                    className={`h-full transition-all duration-300 ${
                      item.warn ? 'bg-terracotta' : 'bg-emerald-forest'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, item.raw))}%` }}
                  />
                </div>
                <p className="mt-1 font-mono text-[11px] text-ink-muted">{item.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-hairline pt-4">
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-forest" />
              <span className="font-mono font-semibold text-emerald-forest">
                STATUS: {kostIndex.grade}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-forest hover:underline"
            >
              Uji Skenario di Lab Simulator <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Owner Decision Center Alerts */}
        <div className="flex flex-col rounded-md border border-hairline bg-white p-6 lg:col-span-5">
          <div className="border-b border-hairline pb-4">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              OWNER DECISION CENTER
            </span>
            <h2 className="mt-1 font-display text-xl font-bold text-ink">
              Rekomendasi Tindakan Otomatis ({decisionAlerts.length})
            </h2>
          </div>

          <div className="mt-4 flex-1 space-y-3">
            {decisionAlerts.length === 0 ? (
              <div className="rounded border border-emerald-border bg-emerald-soft p-4 text-xs text-emerald-forest">
                Seluruh indikator operasional berada dalam ambang optimal.
              </div>
            ) : (
              decisionAlerts.map((alert) => {
                const isHigh = alert.severity === 'HIGH';
                const isOpp = alert.severity === 'OPPORTUNITY';
                const isMed = alert.severity === 'MEDIUM';

                const cardClasses = isHigh
                  ? 'border-terracotta-border border-l-4 border-l-terracotta bg-terracotta-soft'
                  : isOpp
                  ? 'border-emerald-border border-l-4 border-l-emerald-forest bg-emerald-soft'
                  : isMed
                  ? 'border-amber-300 border-l-4 border-l-amber-600 bg-amber-50'
                  : 'border-hairline border-l-4 border-l-ink bg-alabaster';

                return (
                  <article key={alert.id} className={`rounded border p-3.5 ${cardClasses}`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink">
                        [{alert.severity}] {alert.category}
                      </span>
                      {isHigh ? (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-terracotta" />
                      ) : (
                        <Info className="h-4 w-4 shrink-0 text-ink-secondary" />
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-ink">{alert.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {alert.message}
                    </p>
                    <p className="mt-2 border-t border-black/10 pt-2 text-xs font-medium text-ink">
                      Aksi: {alert.recommendedAction}
                    </p>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
