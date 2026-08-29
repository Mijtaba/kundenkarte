import React, { useState } from 'react';
import { Customer, Transaction, MetricStats, ActiveScreen } from '../../types';
import { INITIAL_ASSETS, WEEKLY_CHART_DATA } from '../../data/initialData';
import { 
  QrCode, 
  Download, 
  Share2, 
  ArrowUpRight, 
  CheckCircle2, 
  TrendingUp, 
  ExternalLink,
  Search,
  Filter,
  Plus,
  X
} from 'lucide-react';
import { StatusNotice } from '../Common/StatusNotice';

interface Props {
  stats: MetricStats;
  transactions: Transaction[];
  customers: Customer[];
  activeScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
}

export const MerchantOverviewScreen: React.FC<Props> = ({
  stats,
  transactions,
  customers,
  activeScreen,
  onNavigate
}) => {
  const [timeframe, setTimeframe] = useState<'7days' | 'month'>('7days');
  const [showQrModal, setShowQrModal] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);

  return (
    <div className="bg-[#FDFBF7] text-[#3D3D3D] min-h-screen flex selection:bg-[#E8EDEA] selection:text-[#2F362F] w-full font-sans">
      {/* SideNavBar (Desktop) */}
      <nav className="hidden md:flex flex-col h-screen sticky top-0 left-0 border-r border-[#EBE7E0] bg-[#F9F6F0] w-[260px] py-6 z-40 shrink-0">
        <div className="px-6 mb-6">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-full bg-[#7D8C7C] flex items-center justify-center text-white shadow-sm">
              <span className="material-symbols-outlined text-[20px] filled">storefront</span>
            </div>
            <h1 className="text-xl font-medium text-[#2F362F] font-serif-display">TreuePass</h1>
          </div>
          <p className="text-[10px] font-semibold text-[#8E8A82] uppercase tracking-[0.2em] ml-10">
            Händler-Portal
          </p>
        </div>

        {/* Navigation items */}
        <div className="flex-1 overflow-y-auto mt-2 px-3">
          <ul className="flex flex-col gap-1">
            {/* Active: Übersicht */}
            <li>
              <button
                onClick={() => onNavigate('merchant-overview')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-all cursor-pointer ${
                  activeScreen === 'merchant-overview'
                    ? 'bg-[#7D8C7C] text-white shadow-sm font-semibold'
                    : 'text-[#5A6359] hover:bg-[#F2F0EB]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px] filled">dashboard</span>
                <span>Übersicht</span>
              </button>
            </li>

            {/* Karte scannen */}
            <li>
              <button
                onClick={() => onNavigate('scanner')}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] transition-colors rounded-2xl text-sm font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
                <span>Karte scannen</span>
                <span className="ml-auto text-[10px] bg-[#F2E8CF] text-[#BC6C25] px-2 py-0.5 rounded-full font-bold">Kasse</span>
              </button>
            </li>

            {/* Kunden */}
            <li>
              <button
                onClick={() => onNavigate('merchant-customers')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-colors cursor-pointer ${
                  activeScreen === 'merchant-customers'
                    ? 'bg-[#7D8C7C] text-white shadow-sm font-semibold'
                    : 'text-[#5A6359] hover:bg-[#F2F0EB]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">groups</span>
                <span>Kunden</span>
              </button>
            </li>

            {/* Treuekampagne */}
            <li>
              <button
                onClick={() => onNavigate('merchant-campaign')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-colors cursor-pointer ${
                  activeScreen === 'merchant-campaign'
                    ? 'bg-[#7D8C7C] text-white shadow-sm font-semibold'
                    : 'text-[#5A6359] hover:bg-[#F2F0EB]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">military_tech</span>
                <span>Treuekampagne</span>
              </button>
            </li>

            {/* Transaktionen */}
            <li>
              <button
                onClick={() => onNavigate('merchant-transactions')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-colors cursor-pointer ${
                  activeScreen === 'merchant-transactions'
                    ? 'bg-[#7D8C7C] text-white shadow-sm font-semibold'
                    : 'text-[#5A6359] hover:bg-[#F2F0EB]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">receipt_long</span>
                <span>Transaktionen</span>
              </button>
            </li>

            {/* Kunden-Pass Vorschau */}
            <li>
              <button
                onClick={() => onNavigate('customer-pass')}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] transition-colors rounded-2xl text-sm font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">smartphone</span>
                <span>Kunden-App</span>
              </button>
            </li>

            <li>
              <button
                onClick={() => onNavigate('merchant-marketing')}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] transition-colors rounded-2xl text-sm font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">mail</span>
                <span>E-Mail-Marketing</span>
              </button>
            </li>

            <li>
              <button
                onClick={() => onNavigate('merchant-reports')}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] transition-colors rounded-2xl text-sm font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">analytics</span>
                <span>Auswertungen</span>
              </button>
            </li>

            {/* QR-Code */}
            <li>
              <button
                onClick={() => onNavigate('merchant-qr')}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] transition-colors rounded-2xl text-sm font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">qr_code</span>
                <span>QR-Code Aufsteller</span>
              </button>
            </li>
          </ul>
        </div>

        {/* User profile & Settings */}
        <div className="px-4 mt-auto pt-4 border-t border-[#EBE7E0]">
          <button
            onClick={() => onNavigate('merchant-settings')}
            className="w-full flex items-center gap-3 px-3 py-2 text-[#5A6359] hover:bg-[#F2F0EB] transition-colors rounded-2xl text-sm font-medium cursor-pointer mb-2"
          >
            <span className="material-symbols-outlined text-[20px]">settings</span>
            <span>Einstellungen</span>
          </button>

          <div className="px-3.5 py-2.5 flex items-center gap-3 bg-white rounded-2xl border border-[#EBE7E0]">
            <img
              src={INITIAL_ASSETS.annaWeberAvatar}
              alt="Profil"
              className="w-9 h-9 rounded-full object-cover border border-[#EBE7E0]"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-[#2F362F] truncate">TreuePass</span>
              <span className="text-[11px] text-[#8E8A82] truncate">Store-Verwaltung</span>
            </div>
          </div>
        </div>
      </nav>

      {/* TopAppBar (Mobile Only) */}
      <header className="md:hidden flex justify-between items-center px-5 h-16 w-full bg-[#FDFBF7] fixed top-0 z-30 border-b border-[#EBE7E0] shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#7D8C7C] flex items-center justify-center text-white shadow-sm">
            <span className="material-symbols-outlined filled text-[16px]">storefront</span>
          </div>
          <span className="text-lg font-medium text-[#2F362F] font-serif-display">TreuePass</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('scanner')}
            className="px-3.5 py-1.5 rounded-full bg-[#7D8C7C] text-white text-xs font-semibold flex items-center gap-1 shadow-sm"
          >
            <span className="material-symbols-outlined text-[16px]">qr_code_scanner</span>
            Scan
          </button>
          <img
            src={INITIAL_ASSETS.annaWeberAvatar}
            alt="User"
            className="w-8 h-8 rounded-full object-cover border border-[#EBE7E0]"
          />
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 w-full flex flex-col pt-16 md:pt-0 pb-20 md:pb-8 overflow-x-hidden">
        <div className="px-5 md:px-10 py-6 md:py-8 max-w-7xl mx-auto w-full">
          
          {/* Header Section */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#BC6C25] font-semibold mb-1 block">
                Tagesübersicht
              </span>
              <h2 className="text-3xl md:text-4xl font-light text-[#2F362F] font-serif-display tracking-tight mb-1">
                Tagesuebersicht
              </h2>
              <p className="text-xs md:text-sm text-[#8E8A82]">
                Hier ist die aktuelle Aktivitaet fuer deinen Store.
              </p>
            </div>
            
            <button
              onClick={() => onNavigate('scanner')}
              className="flex items-center justify-center gap-2 bg-[#7D8C7C] hover:bg-[#6C7B6B] text-white font-semibold text-xs px-5 py-3 rounded-full active:scale-95 transition-all shadow-md cursor-pointer self-start md:self-auto"
            >
              <span className="material-symbols-outlined text-[18px]">qr_code_scanner</span>
              <span>Karte scannen</span>
            </button>
          </div>

          <div className="mb-8">
            <StatusNotice
              title="Live-Dashboard"
              text="Kennzahlen und Buchungen werden tenant-sicher aus der API geladen."
              tone="info"
            />
          </div>

          {/* Bento Grid Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {/* Stat Card 1: Verifizierte Mitglieder */}
            <div className="bg-white p-5 rounded-[2rem] border border-[#EBE7E0] shadow-sm flex flex-col justify-between hover:border-[#7D8C7C]/50 transition-colors">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-[#E8EDEA] flex items-center justify-center text-[#5A6359]">
                  <span className="material-symbols-outlined text-[22px]">verified_user</span>
                </div>
                <span className="text-[11px] font-bold text-[#5A6359] flex items-center gap-0.5 bg-[#E8EDEA] px-2.5 py-0.5 rounded-full">
                  <span className="material-symbols-outlined text-[14px]">arrow_upward</span> {stats.verifiedGrowth}%
                </span>
              </div>
              <div>
                <h3 className="text-2xl md:text-3xl font-light text-[#2F362F] font-serif-display">{stats.verifiedMembers}</h3>
                <p className="text-xs text-[#8E8A82] font-medium mt-1">Verifizierte Mitglieder</p>
              </div>
            </div>

            {/* Stat Card 2: Aktive Kunden */}
            <div className="bg-white p-5 rounded-[2rem] border border-[#EBE7E0] shadow-sm flex flex-col justify-between hover:border-[#7D8C7C]/50 transition-colors">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-[#E8EDEA] flex items-center justify-center text-[#7D8C7C]">
                  <span className="material-symbols-outlined text-[22px]">groups</span>
                </div>
                <span className="text-[11px] font-bold text-[#5A6359] flex items-center gap-0.5 bg-[#E8EDEA] px-2.5 py-0.5 rounded-full">
                  <span className="material-symbols-outlined text-[14px]">arrow_upward</span> {stats.activeGrowth}%
                </span>
              </div>
              <div>
                <h3 className="text-2xl md:text-3xl font-light text-[#2F362F] font-serif-display">{stats.activeCustomers30d}</h3>
                <p className="text-xs text-[#8E8A82] font-medium mt-1">Aktive Kunden (30 Tage)</p>
              </div>
            </div>

            {/* Stat Card 3: Erfasste Käufe */}
            <div className="bg-white p-5 rounded-[2rem] border border-[#EBE7E0] shadow-sm flex flex-col justify-between hover:border-[#7D8C7C]/50 transition-colors">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-2xl bg-[#F2E8CF] flex items-center justify-center text-[#BC6C25]">
                  <span className="material-symbols-outlined text-[22px]">shopping_basket</span>
                </div>
                <span className="text-[11px] font-bold text-[#5A6359] flex items-center gap-0.5 bg-[#E8EDEA] px-2.5 py-0.5 rounded-full">
                  <span className="material-symbols-outlined text-[14px]">arrow_upward</span> {stats.purchasesGrowth}%
                </span>
              </div>
              <div>
                <h3 className="text-2xl md:text-3xl font-light text-[#2F362F] font-serif-display">{stats.trackedPurchases.toLocaleString('de-DE')}</h3>
                <p className="text-xs text-[#8E8A82] font-medium mt-1">Erfasste Käufe</p>
              </div>
            </div>

            {/* Stat Card 4 & 5 (Stacked) */}
            <div className="flex flex-col gap-3">
              {/* Wiederkehrrate */}
              <div className="bg-white p-4 rounded-2xl border border-[#EBE7E0] shadow-sm flex items-center justify-between flex-1">
                <div>
                  <p className="text-[11px] text-[#8E8A82] font-medium">Wiederkehrrate</p>
                  <h3 className="text-xl font-medium text-[#2F362F] font-serif-display">{stats.returnRate}%</h3>
                </div>
                <div className="w-9 h-9 rounded-full border-4 border-[#7D8C7C] border-t-[#EBE7E0] flex items-center justify-center transform -rotate-45"></div>
              </div>

              {/* Eingelöste Prämien */}
              <div className="bg-white p-4 rounded-2xl border border-[#EBE7E0] shadow-sm flex items-center justify-between flex-1">
                <div>
                  <p className="text-[11px] text-[#8E8A82] font-medium">Eingelöste Prämien</p>
                  <h3 className="text-xl font-medium text-[#2F362F] font-serif-display">{stats.redeemedRewards}</h3>
                </div>
                <div className="w-8 h-8 rounded-full bg-[#F2E8CF] flex items-center justify-center text-[#BC6C25]">
                  <span className="material-symbols-outlined text-[18px]">redeem</span>
                </div>
              </div>
            </div>
          </div>

          {/* Charts & Store QR Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {/* Left: Bar Chart */}
            <div className="lg:col-span-2 bg-white p-6 md:p-7 rounded-[2.5rem] border border-[#EBE7E0] shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Erfasste Käufe über Zeit</h3>
                  <p className="text-xs text-[#8E8A82]">Tägliche Stempelvorgänge an der Kasse</p>
                </div>
                <select
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value as any)}
                  className="bg-[#F9F6F0] border border-[#EBE7E0] text-[#5A6359] text-xs font-semibold rounded-full py-1.5 px-4 outline-none focus:ring-2 focus:ring-[#7D8C7C] cursor-pointer"
                >
                  <option value="7days">Letzte 7 Tage</option>
                  <option value="month">Dieser Monat</option>
                </select>
              </div>

              {/* Dynamic Bar Chart representation */}
              <div className="h-64 w-full flex items-end gap-3 justify-between pt-6 px-2">
                {WEEKLY_CHART_DATA.map((item, idx) => {
                  const isPeak = item.heightPercent === 100;
                  const isHigh = item.heightPercent >= 80;
                  const isHovered = hoveredBar === idx;

                  return (
                    <div
                      key={item.day}
                      className="flex-1 flex flex-col items-center gap-2 group relative cursor-pointer"
                      onMouseEnter={() => setHoveredBar(idx)}
                      onMouseLeave={() => setHoveredBar(null)}
                    >
                      {/* Tooltip on hover */}
                      {isHovered && (
                        <div className="absolute -top-10 bg-[#2C332B] text-white text-[11px] py-1 px-2.5 rounded-full shadow-lg whitespace-nowrap z-10 pointer-events-none animate-in fade-in">
                          {item.label}: {item.purchases} Scans
                        </div>
                      )}

                      {/* Bar Pillar */}
                      <div className="w-full bg-[#F9F6F0] h-48 rounded-t-xl flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-xl transition-all duration-500 group-hover:brightness-110 ${
                            isPeak
                              ? 'bg-[#7D8C7C]'
                              : isHigh
                              ? 'bg-[#A5B3A4]'
                              : item.heightPercent >= 60
                              ? 'bg-[#A5B3A4]/80'
                              : 'bg-[#C8D1C7]'
                          }`}
                          style={{ height: `${item.heightPercent}%` }}
                        ></div>
                      </div>

                      {/* Label */}
                      <span className={`text-xs font-medium ${isPeak ? 'text-[#7D8C7C] font-bold' : 'text-[#8E8A82]'}`}>
                        {item.day}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-[#F2F0EB] flex items-center justify-between text-xs text-[#8E8A82]">
                <span>Aktualisierung nach jeder Buchung</span>
                <span className="text-[#5A6359] font-semibold flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-[#7D8C7C]" /> Live-Status
                </span>
              </div>
            </div>

            {/* Right: Store QR Code Card */}
            <div className="bg-white p-6 md:p-7 rounded-[2.5rem] border border-[#EBE7E0] shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display mb-1">Store QR Code</h3>
                <p className="text-xs text-[#8E8A82] leading-relaxed mb-4">
                  Kunden scannen den Store-Code an der Theke, um dem Treueprogramm beizutreten.
                </p>
              </div>

              {/* QR Code Container */}
              <div 
                onClick={() => setShowQrModal(true)}
                className="bg-[#F9F6F0] p-4 rounded-2xl border border-[#EBE7E0] flex flex-col items-center justify-center mx-auto w-48 h-48 mb-4 relative cursor-pointer hover:border-[#7D8C7C] group transition-all"
                title="Klicken zum Vergrößern"
              >
                <img
                  src={INITIAL_ASSETS.customerQr}
                  alt="Store QR Code"
                  className="w-36 h-36 object-cover rounded-xl group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 rounded-2xl transition-colors"></div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => alert('Die Druckansicht wird direkt im Browser geoeffnet.')}
                  className="flex-1 flex items-center justify-center gap-1.5 border border-[#EBE7E0] hover:bg-[#F9F6F0] text-[#2F362F] font-semibold text-xs py-2.5 rounded-full transition-all active:scale-95 cursor-pointer shadow-sm"
                >
                  <Download className="w-4 h-4 text-[#7D8C7C]" />
                  <span>PDF</span>
                </button>
                <button
                  onClick={() => setShowQrModal(true)}
                  className="flex-1 flex items-center justify-center gap-1.5 border border-[#EBE7E0] hover:bg-[#F9F6F0] text-[#2F362F] font-semibold text-xs py-2.5 rounded-full transition-all active:scale-95 cursor-pointer shadow-sm"
                >
                  <Share2 className="w-4 h-4 text-[#7D8C7C]" />
                  <span>Teilen</span>
                </button>
              </div>
            </div>
          </div>

          {/* Recent Transactions Table */}
          <div className="bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden mb-6">
            <div className="p-6 border-b border-[#EBE7E0] flex justify-between items-center bg-[#F9F6F0]/60">
              <div>
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Letzte Transaktionen</h3>
                <p className="text-xs text-[#8E8A82]">Aktuelle Buchungen aus dem Live-Datenspeicher</p>
              </div>
              <button
                onClick={() => onNavigate('merchant-transactions')}
                className="text-[#7D8C7C] font-semibold text-xs hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Alle ansehen</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EBE7E0] bg-[#FDFBF7] text-[10px] font-semibold text-[#8E8A82] uppercase tracking-[0.18em]">
                    <th className="py-3.5 px-6">Kunde</th>
                    <th className="py-3.5 px-6">Aktion</th>
                    <th className="py-3.5 px-6">Wert</th>
                    <th className="py-3.5 px-6">Datum & Zeit</th>
                    <th className="py-3.5 px-6 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-[#F2F0EB]">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#F9F6F0]/60 transition-colors">
                      {/* Kunde */}
                      <td className="py-4 px-6 flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                            tx.type === 'reward'
                              ? 'bg-[#F2E8CF] text-[#BC6C25]'
                              : tx.type === 'register'
                              ? 'bg-[#E8EDEA] text-[#5A6359]'
                              : 'bg-[#7D8C7C] text-white'
                          }`}
                        >
                          {tx.customerInitials}
                        </div>
                        <span className="font-semibold text-[#2F362F]">{tx.customerName}</span>
                      </td>

                      {/* Aktion */}
                      <td className="py-4 px-6 text-[#5A6359]">{tx.action}</td>

                      {/* Wert */}
                      <td className="py-4 px-6 font-bold text-[#2F362F]">
                        <span
                          className={
                            tx.value.startsWith('+')
                              ? 'text-[#5A6359]'
                              : tx.value.startsWith('-')
                              ? 'text-[#BC6C25]'
                              : 'text-[#7D8C7C]'
                          }
                        >
                          {tx.value}
                        </span>
                      </td>

                      {/* Datum & Zeit */}
                      <td className="py-4 px-6 text-[#8E8A82]">
                        {tx.date}, {tx.time}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-6 text-right">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EDEA] text-[#5A6359] font-semibold text-[11px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#5A6359]"></span>
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </main>

      {/* Mobile Bottom Navigation for Merchant */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full flex justify-around items-center h-16 px-4 bg-[#FDFBF7] z-40 border-t border-[#EBE7E0] shadow-lg">
        <button
          onClick={() => onNavigate('merchant-overview')}
          className="flex flex-col items-center justify-center bg-[#7D8C7C] text-white rounded-full px-4 py-1 active:scale-95 duration-200 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px] filled">dashboard</span>
          <span className="text-[10px] mt-0.5 font-bold">Übersicht</span>
        </button>

        <button
          onClick={() => onNavigate('scanner')}
          className="flex flex-col items-center justify-center text-[#8E8A82] hover:bg-[#F2F0EB] px-4 py-1 rounded-full active:scale-95 duration-200 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
          <span className="text-[10px] mt-0.5">Scannen</span>
        </button>

        <button
          onClick={() => onNavigate('merchant-campaign')}
          className="flex flex-col items-center justify-center text-[#8E8A82] hover:bg-[#F2F0EB] px-4 py-1 rounded-full active:scale-95 duration-200 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">military_tech</span>
          <span className="text-[10px] mt-0.5">Kampagne</span>
        </button>

        <button
          onClick={() => onNavigate('customer-pass')}
          className="flex flex-col items-center justify-center text-[#8E8A82] hover:bg-[#F2F0EB] px-4 py-1 rounded-full active:scale-95 duration-200 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">smartphone</span>
          <span className="text-[10px] mt-0.5">Kunden-App</span>
        </button>
      </nav>

      {/* QR Code Modal */}
      {showQrModal && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div 
            className="bg-[#FDFBF7] p-6 rounded-[2.5rem] max-w-sm w-full shadow-2xl relative border border-[#EBE7E0] animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F2F0EB] flex items-center justify-center text-[#5A6359] hover:bg-[#EBE7E0] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-xl font-light text-[#2F362F] font-serif-display mb-1">TreuePass Theken-Aufsteller</h3>
            <p className="text-xs text-[#8E8A82] mb-4">
              Scannen für Wallet-Treuepass & Stempelsammeln.
            </p>

            <div className="bg-white p-4 rounded-2xl border border-[#EBE7E0] flex justify-center mb-4">
              <img
                src={INITIAL_ASSETS.customerQr}
                alt="Store QR Code"
                className="w-52 h-52 object-cover rounded-xl shadow-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  window.print();
                  setShowQrModal(false);
                }}
                className="flex-1 py-3 bg-[#7D8C7C] text-white rounded-full font-semibold text-xs hover:bg-[#6C7B6B] transition-colors cursor-pointer"
              >
                PDF Druckvorlage herunterladen
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
