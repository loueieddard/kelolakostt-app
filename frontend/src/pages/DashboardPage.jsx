import React from 'react';
import {
  AlertTriangle,
  TrendingUp,
  Wallet,
  Home,
  Wrench,
  ShieldCheck,
  Info,
  Building2,
  Gauge,
  BellRing,
  Plus,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import CashAllocationPanel from '../components/CashAllocationPanel';
import IconBadge from '../components/IconBadge';
import { formatRp } from '../utils/formatters';

export default function DashboardPage({ onNavigate }) {
  const { dashboard, kostProfile, isInitialLoading } = useKost();

  if (isInitialLoading || !dashboard) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-[16px] border border-[#e5e7eb] bg-[#d3d3d3]/30 p-6"
          />
        ))}
      </div>
    );
  }

  const { kostIndex, kpis, decisionAlerts } = dashboard;
  const components = kostIndex.components;
  const isEmptyState = (kpis.totalRooms || 0) === 0;
  const hasOverdue = (kpis.overdueRoomsCount || 0) > 0;
  const hasVampireRoom = Boolean(
    kpis.highestMaintenanceRoom && kpis.highestMaintenanceRoom.maintenanceToRatePercent > 30
  );

  const kpi4Value = hasOverdue
    ? `${kpis.overdueRoomsCount} Kamar`
    : kpis.highestMaintenanceRoom
    ? `${kpis.highestMaintenanceRoom.roomNumber} (${kpis.highestMaintenanceRoom.maintenanceToRatePercent}%)`
    : 'Rp 0';

  const kpi4Label = hasOverdue ? 'Tunggakan Aktif' : 'Maintenance Tertinggi';
  const kpi4Tone = hasOverdue || hasVampireRoom ? 'danger' : 'analytics';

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
      {/* Header Ringkas Dashboard + 1 Primary Highlighter CTA */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 sm:flex-row sm:items-center">
        <div className="text-left">
          <p className="ramp-caption text-[#6d6c6b]">RINGKASAN PORTOFOLIO KOS</p>
          <h1 className="mt-0.5 text-[28px] leading-[1.14] text-[#0c0a08]">
            {kostProfile?.kostName || 'Rumah Kos Sejahtera'}
          </h1>
          <p className="mt-1.5 text-[14px] text-[#6d6c6b]">
            {kostProfile?.ownerName || 'Pemilik Kos'} · {kostProfile?.kostAddress || 'Jl. Merdeka No. 10'}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate('operations', isEmptyState ? { openAddRoom: true } : undefined)
          }
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] bg-[#e4f222] px-5 text-[14px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
        >
          {isEmptyState ? (
            <>
              <Plus strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Kamar Pertama Anda</span>
            </>
          ) : (
            <>
              <Building2 strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>Kelola Kamar &amp; Tagihan</span>
            </>
          )}
        </button>
      </section>

      {/* 4 Kartu KPI Bersih (Hierarki 1-2-3: Label 10px Uppercase, Angka 24px Tabular, 1 Ikon) */}
      <section aria-label="Ringkasan KPI Kos" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <article className="flex items-start justify-between gap-4 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="min-w-0 text-left">
            <p className="ramp-caption text-[#6d6c6b]">OKUPANSI</p>
            <p className="mt-2 text-[24px] leading-[1.17] text-[#0c0a08] tabular-nums">
              {kpis.occupancyRatePercent}%
            </p>
          </div>
          <IconBadge icon={Home} tone="property" size="md" />
        </article>

        <article className="flex items-start justify-between gap-4 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="min-w-0 text-left">
            <p className="ramp-caption text-[#6d6c6b]">SALDO KAS</p>
            <p className="mt-2 truncate text-[24px] leading-[1.17] text-[#0c0a08] tabular-nums">
              {formatRp(kpis.cashBalance)}
            </p>
          </div>
          <IconBadge icon={Wallet} tone="finance" size="md" />
        </article>

        <article className="flex items-start justify-between gap-4 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="min-w-0 text-left">
            <p className="ramp-caption text-[#6d6c6b]">LABA BERSIH</p>
            <p className="mt-2 truncate text-[24px] leading-[1.17] text-[#0c0a08] tabular-nums">
              {formatRp(kpis.netIncome, true)}
            </p>
          </div>
          <IconBadge
            icon={TrendingUp}
            tone={kpis.netIncome < 0 ? 'danger' : 'finance'}
            size="md"
          />
        </article>

        <article
          className={`flex items-start justify-between gap-4 rounded-[16px] border bg-[#ffffff] p-6 ${
            hasOverdue || hasVampireRoom ? 'border-[#0c0a08]' : 'border-[#e5e7eb]'
          }`}
        >
          <div className="min-w-0 text-left">
            <p className="ramp-caption text-[#6d6c6b]">{kpi4Label}</p>
            <p className="mt-2 truncate text-[24px] leading-[1.17] text-[#0c0a08] tabular-nums">
              {kpi4Value}
            </p>
          </div>
          <IconBadge icon={Wrench} tone={kpi4Tone} size="md" ping={hasOverdue || hasVampireRoom} />
        </article>
      </section>

      {/* Left-Aligned Editorial Empty State Saat Data 0 Kamar & Rp 0 */}
      {isEmptyState ? (
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 sm:p-8">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4 text-left">
              <IconBadge icon={Building2} tone="property" size="lg" />
              <div>
                <p className="ramp-caption text-[#6d6c6b]">STATUS BUKU BESAR BERSIH</p>
                <h2 className="mt-0.5 text-[24px] leading-[1.17] text-[#0c0a08]">
                  Belum ada kamar terdaftar
                </h2>
                <p className="mt-2 max-w-xl text-[14px] leading-[1.5] text-[#6d6c6b]">
                  Pembukuan {kostProfile?.kostName || 'kos Anda'} saat ini berada di Rp 0.
                  Tambahkan kamar pertama untuk mulai mencatat penghuni, tagihan bulanan, dan
                  alokasi 5 kantong kas.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('operations', { openAddRoom: true })}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[14px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
            >
              <Plus strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>+ Tambah Kamar Pertama Anda</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Panel 5 Kantong Kas Akrual */}
          <CashAllocationPanel />

          {/* KOST-Index + Rekomendasi Tindakan */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* KOST-Index Composite Card */}
            <div className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e5e7eb] pb-4">
                <div className="flex items-center gap-3 text-left">
                  <IconBadge icon={Gauge} tone="analytics" size="md" />
                  <div>
                    <p className="ramp-caption text-[#6d6c6b]">INDEKS KESEHATAN BISNIS</p>
                    <h2 className="text-[20px] leading-[1.3] text-[#0c0a08]">
                      Skor KOST-Index
                    </h2>
                  </div>
                </div>

                <div className="flex items-baseline gap-1 rounded-[6px] bg-[#1a1919] px-3.5 py-2 text-[#ffffff] tabular-nums">
                  <span className="text-[24px] leading-[1] text-[#e4f222]">{kostIndex.score}</span>
                  <span className="text-[12px] text-[#6d6c6b]">/ 100</span>
                </div>
              </div>

              <div className="mt-6 space-y-5">
                {bars.map((item) => (
                  <div key={item.label}>
                    <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                      <span className="text-[#0c0a08]">
                        {item.label} <span className="text-[#6d6c6b]">({item.weight})</span>
                      </span>
                      <span className="tabular-nums">
                        <span className="text-[#0c0a08]">{item.raw}/100</span>
                        <span className="text-[#6d6c6b]"> · +{item.weighted}</span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-[6px] bg-[#f4f2f0]">
                      <div
                        className={`h-full rounded-[6px] transition-all duration-300 ${
                          item.warn ? 'bg-[#6d6c6b]' : 'bg-[#1a1919]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, item.raw))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[12px] text-[#6d6c6b] tabular-nums">{item.detail}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e7eb] pt-4">
                <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#f4f2f0] px-2.5 py-1 text-[12px] text-[#0c0a08]">
                  <ShieldCheck strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                  Status: {kostIndex.grade}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('simulator')}
                  className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                >
                  Buka Lab Simulator
                </button>
              </div>
            </div>

            {/* Owner Decision Center Alerts */}
            <div className="flex flex-col rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 lg:col-span-5">
              <div className="flex items-center gap-3 border-b border-[#e5e7eb] pb-4 text-left">
                <IconBadge
                  icon={BellRing}
                  tone={hasOverdue ? 'danger' : 'property'}
                  size="md"
                />
                <div>
                  <p className="ramp-caption text-[#6d6c6b]">OWNER DECISION CENTER</p>
                  <h2 className="text-[20px] leading-[1.3] text-[#0c0a08]">
                    Rekomendasi Tindakan ({decisionAlerts.length})
                  </h2>
                </div>
              </div>

              <div className="mt-5 flex-1 space-y-4">
                {decisionAlerts.length === 0 ? (
                  <div className="rounded-[12px] bg-[#f4f2f0] p-4 text-[14px] text-[#0c0a08]">
                    Seluruh indikator operasional berada dalam batas aman.
                  </div>
                ) : (
                  decisionAlerts.map((alert) => {
                    const isHigh = alert.severity === 'HIGH';
                    return (
                      <article
                        key={alert.id}
                        className={`rounded-[12px] border p-4 text-left ${
                          isHigh
                            ? 'border-[#0c0a08] bg-[#f4f2f0]'
                            : 'border-[#e5e7eb] bg-[#f4f2f0]/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[14px] leading-snug text-[#0c0a08]">{alert.title}</h3>
                          {isHigh ? (
                            <AlertTriangle
                              strokeWidth={1.75}
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#0c0a08]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Info
                              strokeWidth={1.75}
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#6d6c6b]"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-[#6d6c6b]">
                          {alert.message}
                        </p>
                        <p className="mt-2.5 border-t border-[#e5e7eb] pt-2.5 text-[13px] text-[#0c0a08]">
                          Saran: {alert.recommendedAction}
                        </p>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
