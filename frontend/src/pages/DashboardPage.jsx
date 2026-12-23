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
  Sparkles,
  Gauge,
  BellRing,
  Building2,
  SlidersHorizontal,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import CashAllocationPanel from '../components/CashAllocationPanel';
import IconBadge from '../components/IconBadge';
import { formatRp } from '../utils/formatters';

export default function DashboardPage({ onNavigate }) {
  const { dashboard, kostProfile, isInitialLoading } = useKost();

  if (isInitialLoading || !dashboard) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-2xl border border-slate-200/75 bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
          />
        ))}
      </div>
    );
  }

  const { kostIndex, kpis, decisionAlerts } = dashboard;
  const components = kostIndex.components;
  const hasOverdue = (kpis.overdueRoomsCount || 0) > 0;
  const hasVampireRoom = Boolean(
    kpis.highestMaintenanceRoom && kpis.highestMaintenanceRoom.maintenanceToRatePercent > 30
  );

  const bars = [
    {
      label: 'Okupansi Kamar',
      weight: '30%',
      raw: components.occupancy.rawScore,
      weighted: components.occupancy.weightedScore,
      detail: components.occupancy.detail,
      warn: components.occupancy.rawScore < 70,
      barColor: components.occupancy.rawScore < 70 ? 'bg-rose-500' : 'bg-sky-500',
    },
    {
      label: 'Ketepatan Bayar',
      weight: '25%',
      raw: components.paymentTimeliness.rawScore,
      weighted: components.paymentTimeliness.weightedScore,
      detail: components.paymentTimeliness.detail,
      warn: components.paymentTimeliness.rawScore < 85,
      barColor: components.paymentTimeliness.rawScore < 85 ? 'bg-amber-500' : 'bg-[#00AB6B]',
    },
    {
      label: 'Efisiensi Operasional',
      weight: '25%',
      raw: components.operationalEfficiency.rawScore,
      weighted: components.operationalEfficiency.weightedScore,
      detail: components.operationalEfficiency.detail,
      warn: components.operationalEfficiency.rawScore < 65,
      barColor: components.operationalEfficiency.rawScore < 65 ? 'bg-rose-500' : 'bg-[#00AB6B]',
    },
    {
      label: 'Rasio Maintenance',
      weight: '20%',
      raw: components.maintenanceRatio.rawScore,
      weighted: components.maintenanceRatio.weightedScore,
      detail: components.maintenanceRatio.detail,
      warn: components.maintenanceRatio.rawScore < 75,
      barColor: components.maintenanceRatio.rawScore < 75 ? 'bg-rose-500' : 'bg-indigo-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* ====================================================================
          BANNER SAMBUTAN DASHBOARD (Mint Tint #E8F8F2 — Gaya Bibit)
         ==================================================================== */}
      <section className="rounded-2xl border border-[#C8EFE0] bg-[#E8F8F2] p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="group flex items-start gap-4">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#00AB6B] shadow-sm transition-transform duration-200 group-hover:scale-105">
              <Sparkles strokeWidth={2.2} className="h-6 w-6" />
            </span>
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#008754]">
                RINGKASAN PORTOFOLIO KOS • KELOLAKOSTT
              </span>
              <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-800">
                Selamat Datang, {kostProfile?.ownerName || 'Pemilik Kos'} —{' '}
                <span className="text-[#008754]">
                  {kostProfile?.kostName || 'Rumah Kos Sejahtera'}
                </span>
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {kostProfile?.kostAddress || 'Jl. Merdeka No. 10'} •{' '}
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {kpis.occupiedRooms}/{kpis.totalRooms} kamar terisi ({kpis.occupancyRatePercent}%)
                </span>{' '}
                •{' '}
                {hasOverdue ? (
                  <strong className="text-rose-600">
                    {kpis.overdueRoomsCount} kamar perlu tindak lanjut penagihan hari ini.
                  </strong>
                ) : (
                  <strong className="text-[#008754]">
                    Seluruh tagihan kamar terisi dalam status sehat &amp; lunas.
                  </strong>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('operations')}
              className="group relative inline-flex items-center gap-2 rounded-xl bg-[#00AB6B] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] active:scale-95"
            >
              <Building2
                strokeWidth={2.2}
                className="h-4 w-4 text-white transition-transform duration-200 group-hover:scale-110"
              />
              <span>Kelola Kamar &amp; Tagihan</span>
              {hasOverdue && (
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-300 opacity-85" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500 ring-1 ring-white" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="group inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:border-[#00AB6B]/40 hover:text-[#008754] active:scale-95"
            >
              <SlidersHorizontal
                strokeWidth={2.2}
                className="h-4 w-4 text-amber-500 transition-transform duration-200 group-hover:scale-110"
              />
              <span>Simulasi What-If</span>
            </button>
          </div>
        </div>
      </section>

      {/* ====================================================================
          KPI CARDS STRIP (Crisp White Portfolio Cards + Soft-Filled Squircle Icons)
         ==================================================================== */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="group rounded-2xl border border-slate-200/75 bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-slate-300/80">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Tingkat Okupansi
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-800 tabular-nums">
                {kpis.occupancyRatePercent}%
              </p>
            </div>
            <IconBadge icon={Home} tone="property" size="md" />
          </div>
          <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
            {kpis.occupiedRooms} terisi • {kpis.availableRooms} kosong ({kpis.totalRooms} unit)
          </p>
        </div>

        <div className="group rounded-2xl border border-slate-200/75 bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-slate-300/80">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Saldo Kas Aktual (101)
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-800 tabular-nums">
                {formatRp(kpis.cashBalance)}
              </p>
            </div>
            <IconBadge icon={Wallet} tone="finance" size="md" />
          </div>
          <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
            Liabilitas 201+202: {formatRp(kpis.depositLiabilityBalance + kpis.deferredRevenueBalance)}
          </p>
        </div>

        <div className="group rounded-2xl border border-slate-200/75 bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-slate-300/80">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Laba Bersih Berjalan
              </span>
              <p
                className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                  kpis.netIncome >= 0 ? 'text-[#008754]' : 'text-rose-600'
                }`}
              >
                {formatRp(kpis.netIncome, true)}
              </p>
            </div>
            <IconBadge
              icon={TrendingUp}
              tone={kpis.netIncome >= 0 ? 'finance' : 'danger'}
              size="md"
            />
          </div>
          <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
            Rev {formatRp(kpis.totalRevenue)} • Ops {formatRp(kpis.operatingExpenses)}
          </p>
        </div>

        <div className="group rounded-2xl border border-slate-200/75 bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-slate-300/80">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Maintenance Tertinggi
              </span>
              {kpis.highestMaintenanceRoom ? (
                <p className="mt-2 font-mono text-2xl font-bold text-rose-600 tabular-nums">
                  {kpis.highestMaintenanceRoom.roomNumber}{' '}
                  <span className="text-base">
                    ({kpis.highestMaintenanceRoom.maintenanceToRatePercent}%)
                  </span>
                </p>
              ) : (
                <p className="mt-2 font-mono text-xl font-bold text-[#008754] tabular-nums">
                  Rp 0
                </p>
              )}
            </div>
            <IconBadge icon={Wrench} tone="danger" size="md" ping={hasVampireRoom} />
          </div>
          {kpis.highestMaintenanceRoom ? (
            <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
              Beban 502: {formatRp(kpis.highestMaintenanceRoom.totalMaintenanceCost)} / tarif{' '}
              {formatRp(kpis.highestMaintenanceRoom.monthlyRate)}
            </p>
          ) : (
            <p className="mt-2 text-xs text-slate-500">Belum ada beban perbaikan kamar.</p>
          )}
        </div>
      </section>

      {/* Panel Rekomendasi Alokasi Kas Aman (5 Kantong Kas Akrual) & Tarik Prive */}
      <CashAllocationPanel />

      {/* Main Asymmetric Split: KOST-Index Portfolio Breakdown (7 cols) + Owner Decision Center (5 cols) */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* KOST-Index Composite Card (Bibit Portfolio Breakdown Style) */}
        <div className="group rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/75 pb-4">
            <div className="flex items-center gap-3.5">
              <IconBadge icon={Gauge} tone="analytics" size="lg" />
              <div>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-600">
                  ALGORITMA KESEHATAN BISNIS REAL-TIME
                </span>
                <h2 className="mt-0.5 font-display text-xl font-bold text-slate-800">
                  KOST-Index Composite Score
                </h2>
              </div>
            </div>

            <div className="flex items-baseline gap-1.5 rounded-2xl bg-[#E8F8F2] px-4 py-2">
              <span className="font-mono text-3xl font-bold text-[#008754] tabular-nums">
                {kostIndex.score}
              </span>
              <span className="font-mono text-xs font-semibold text-[#00AB6B]">/ 100</span>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200/75 bg-[#F8FAFC] px-4 py-2.5 font-mono text-[11.5px] text-slate-600">
            {kostIndex.formula}
          </div>

          <div className="mt-5 space-y-4">
            {bars.map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-800">{item.label}</span>{' '}
                    <span className="font-mono text-slate-500">({item.weight})</span>
                  </div>
                  <div className="font-mono font-semibold tabular-nums">
                    <span className={item.warn ? 'text-rose-600' : 'text-slate-800'}>
                      {item.raw} / 100
                    </span>
                    <span className="text-slate-400"> • +{item.weighted}</span>
                  </div>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${item.barColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, item.raw))}%` }}
                  />
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">{item.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/75 pt-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E8F8F2] px-3 py-1 text-xs">
              <ShieldCheck strokeWidth={2.2} className="h-4 w-4 text-[#00AB6B]" />
              <span className="font-mono font-bold text-[#008754]">
                STATUS: {kostIndex.grade}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="group inline-flex items-center gap-1.5 rounded-xl bg-[#E8F8F2] px-3.5 py-2 font-mono text-xs font-bold text-[#008754] transition-all duration-200 hover:bg-[#00AB6B] hover:text-white active:scale-95"
            >
              <span>Uji Skenario di Lab Simulator</span>
              <ArrowUpRight
                strokeWidth={2.2}
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110"
              />
            </button>
          </div>
        </div>

        {/* Owner Decision Center Alerts */}
        <div className="group flex flex-col rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div className="flex items-center gap-3.5 border-b border-slate-200/75 pb-4">
            <IconBadge
              icon={BellRing}
              tone={hasOverdue ? 'danger' : 'property'}
              size="lg"
              ping={hasOverdue}
            />
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                OWNER DECISION CENTER
              </span>
              <h2 className="mt-0.5 font-display text-xl font-bold text-slate-800">
                Rekomendasi Tindakan ({decisionAlerts.length})
              </h2>
            </div>
          </div>

          <div className="mt-4 flex-1 space-y-3">
            {decisionAlerts.length === 0 ? (
              <div className="rounded-xl bg-[#E8F8F2] p-4 text-xs font-medium text-[#008754]">
                Seluruh indikator operasional berada dalam ambang optimal.
              </div>
            ) : (
              decisionAlerts.map((alert) => {
                const isHigh = alert.severity === 'HIGH';
                const isOpp = alert.severity === 'OPPORTUNITY';
                const isMed = alert.severity === 'MEDIUM';

                const cardClasses = isHigh
                  ? 'border-rose-200/80 border-l-4 border-l-rose-500 bg-rose-50/60'
                  : isOpp
                  ? 'border-[#C8EFE0] border-l-4 border-l-[#00AB6B] bg-[#E8F8F2]/70'
                  : isMed
                  ? 'border-amber-200/80 border-l-4 border-l-amber-500 bg-amber-50/60'
                  : 'border-slate-200/80 border-l-4 border-l-sky-500 bg-[#F8FAFC]';

                return (
                  <article
                    key={alert.id}
                    className={`rounded-xl border p-3.5 transition-all duration-200 ${cardClasses}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-700">
                        [{alert.severity}] {alert.category}
                      </span>
                      {isHigh ? (
                        <AlertTriangle strokeWidth={2.2} className="h-4 w-4 shrink-0 text-rose-500" />
                      ) : (
                        <Info strokeWidth={2.2} className="h-4 w-4 shrink-0 text-slate-500" />
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-slate-800">{alert.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {alert.message}
                    </p>
                    <p className="mt-2 border-t border-slate-200/80 pt-2 text-xs font-semibold text-slate-800">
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
