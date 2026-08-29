import React, { useState } from 'react';
import { Customer, ActiveScreen } from '../../types';
import { Search, Plus, Filter, Phone, Mail, Award, CheckCircle2, UserPlus } from 'lucide-react';
import confetti from 'canvas-confetti';
import { StatusNotice } from '../Common/StatusNotice';

interface Props {
  customers: Customer[];
  activeScreen: ActiveScreen;
  onSelectCustomer: (cust: Customer) => void;
  onAddStamp: (customerId: string) => void;
  onNavigate: (screen: ActiveScreen) => void;
}

export const CustomersScreen: React.FC<Props> = ({
  customers,
  activeScreen,
  onSelectCustomer,
  onAddStamp,
  onNavigate
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-[#FDFBF7] text-[#3D3D3D] min-h-screen flex selection:bg-[#E8EDEA] selection:text-[#2F362F] w-full font-sans antialiased">
      {/* SideNav */}
      <nav className="hidden md:flex flex-col w-[260px] h-screen sticky top-0 left-0 border-r border-[#EBE7E0] bg-[#F9F6F0] py-6 z-40 shrink-0">
        <div className="px-6 mb-6">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-full bg-[#7D8C7C] text-white flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[20px] filled">storefront</span>
            </div>
            <h1 className="text-xl font-medium text-[#2F362F] font-serif-display">TreuePass</h1>
          </div>
          <p className="text-[10px] font-semibold text-[#8E8A82] uppercase tracking-[0.2em] ml-10">
            Händler-Portal
          </p>
        </div>

        <div className="flex flex-col h-full gap-1 px-3 overflow-y-auto">
          <button
            onClick={() => onNavigate('merchant-overview')}
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">dashboard</span>
            <span>Übersicht</span>
          </button>
          <button
            onClick={() => onNavigate('scanner')}
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
            <span>Karte scannen</span>
          </button>
          <button
            onClick={() => onNavigate('merchant-customers')}
            className="flex items-center gap-3 px-4 py-2.5 bg-[#7D8C7C] text-white rounded-2xl text-sm font-semibold text-left cursor-pointer shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px] filled">groups</span>
            <span>Kunden</span>
          </button>
          <button
            onClick={() => onNavigate('merchant-campaign')}
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">military_tech</span>
            <span>Treuekampagne</span>
          </button>
          <button
            onClick={() => onNavigate('merchant-transactions')}
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>
            <span>Transaktionen</span>
          </button>

          <div className="mt-auto pt-4 border-t border-[#EBE7E0] flex flex-col gap-1">
            <button
              onClick={() => onNavigate('customer-pass')}
              className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">smartphone</span>
              <span>Kunden-App</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 w-full p-5 md:p-10 max-w-7xl mx-auto pb-24 md:pb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#BC6C25] font-semibold mb-1 block">
              Stammkunden-Kartei
            </span>
            <h2 className="text-3xl md:text-4xl font-light text-[#2F362F] font-serif-display tracking-tight mb-1">
              Kundenverwaltung
            </h2>
            <p className="text-xs md:text-sm text-[#8E8A82]">Registrierte Mitglieder und Stempelkarten</p>
          </div>
          <button
            onClick={() => onNavigate('scanner')}
            className="flex items-center gap-2 bg-[#7D8C7C] hover:bg-[#6C7B6B] text-white px-5 py-3 rounded-full font-semibold text-xs shadow-md cursor-pointer self-start md:self-auto transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">qr_code_scanner</span>
            <span>Kunde an der Kasse scannen</span>
          </button>
        </div>

        <div className="mb-6">
          <StatusNotice
            title="Kundenverwaltung"
            text="E-Mail-Verifizierung, Marketing-Einwilligung und Wallet-Status werden tenant-sicher aus der API geladen."
            tone="info"
          />
        </div>

        {/* Search Bar */}
        <div className="bg-white p-3.5 px-5 rounded-2xl border border-[#EBE7E0] shadow-sm mb-6 flex items-center gap-3 focus-within:border-[#7D8C7C] focus-within:ring-2 focus-within:ring-[#7D8C7C]/20 transition-all">
          <Search className="w-4 h-4 text-[#8E8A82]" />
          <input
            type="text"
            placeholder="Kunden suchen nach Name, Code (z.B. 8X9-4B2-M) oder E-Mail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent border-none text-sm text-[#2F362F] outline-none font-medium placeholder:text-[#8E8A82]"
          />
        </div>

        {/* Customers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => {
            const isFull = c.stamps >= c.maxStamps;
            return (
              <div
                key={c.id}
                className="bg-white p-6 rounded-[2.25rem] border border-[#EBE7E0] shadow-sm flex flex-col justify-between hover:border-[#7D8C7C]/50 transition-all group"
              >
                <div>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-[#E8EDEA] text-[#5A6359] flex items-center justify-center font-bold text-sm shadow-sm border border-[#7D8C7C]/20">
                        {c.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div>
                        <h4 className="font-semibold text-[#2F362F] text-sm">{c.name}</h4>
                        <span className="text-[11px] font-mono text-[#8E8A82]">{c.code}</span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#5A6359] bg-[#E8EDEA] px-3 py-1 rounded-full border border-[#7D8C7C]/20">
                      {c.stamps} / {c.maxStamps}
                    </span>
                  </div>

                  {/* Stamp visual dots */}
                  <div className="flex items-center gap-1.5 my-4">
                    {Array.from({ length: c.maxStamps }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 flex-1 rounded-full ${
                          i < c.stamps ? 'bg-[#7D8C7C]' : 'bg-[#F2F0EB]'
                        }`}
                      ></div>
                    ))}
                  </div>

                  <div className="text-xs text-[#5A6359] space-y-1.5 mb-5 bg-[#F9F6F0] p-3.5 rounded-2xl border border-[#EBE7E0]">
                    <div className="flex justify-between">
                      <span className="text-[#8E8A82]">Beitritt:</span>
                      <span className="font-semibold text-[#2F362F]">{c.joinedAt || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8E8A82]">E-Mail:</span>
                      <span className={`font-semibold ${c.emailVerified ? 'text-[#5A6359]' : 'text-[#BC6C25]'}`}>
                        {c.emailVerified ? 'Verifiziert' : 'Offen'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8E8A82]">Marketing:</span>
                      <span className={`font-semibold ${c.marketingConsent ? 'text-[#5A6359]' : 'text-[#8E8A82]'}`}>
                        {c.marketingConsent ? 'Einwilligung' : 'Keine'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8E8A82]">Wallet:</span>
                      <span className="font-semibold text-[#2F362F]">{c.walletSyncStatus || 'pending'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8E8A82]">Letzter Besuch:</span>
                      <span className="font-semibold text-[#2F362F]">{c.lastVisit}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8E8A82]">Eingelöste Prämien:</span>
                      <span className="font-semibold text-[#BC6C25]">{c.totalRedemptions}x</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => {
                      onAddStamp(c.id);
                      confetti({ particleCount: 30, spread: 50 });
                    }}
                    className="flex-1 py-2.5 bg-[#7D8C7C] hover:bg-[#6C7B6B] text-white rounded-full text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-sm active:scale-95"
                  >
                    <span>+1 Stempel</span>
                  </button>
                  <button
                    onClick={() => {
                      onSelectCustomer(c);
                      onNavigate('customer-pass');
                    }}
                    className="px-4 py-2.5 border border-[#EBE7E0] hover:bg-[#F9F6F0] text-[#2F362F] rounded-full text-xs font-semibold cursor-pointer transition-colors"
                    title="Als Kunde anzeigen"
                  >
                    Karte öffnen
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Mobile Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full flex justify-around items-center h-16 px-4 bg-[#FDFBF7] border-t border-[#EBE7E0] z-50 shadow-lg">
        <button
          onClick={() => onNavigate('merchant-overview')}
          className="flex flex-col items-center justify-center text-[#8E8A82] hover:bg-[#F2F0EB] active:scale-95 duration-200 w-16 py-1 rounded-2xl cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">dashboard</span>
          <span className="text-[10px] mt-0.5">Übersicht</span>
        </button>

        <button
          onClick={() => onNavigate('scanner')}
          className="flex flex-col items-center justify-center text-[#8E8A82] hover:bg-[#F2F0EB] active:scale-95 duration-200 w-16 py-1 rounded-2xl cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
          <span className="text-[10px] mt-0.5">Scannen</span>
        </button>

        <button
          onClick={() => onNavigate('merchant-customers')}
          className="flex flex-col items-center justify-center bg-[#7D8C7C] text-white rounded-full px-4 py-1 active:scale-95 duration-200 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px] filled">groups</span>
          <span className="text-[10px] mt-0.5 font-bold">Kunden</span>
        </button>

        <button
          onClick={() => onNavigate('customer-pass')}
          className="flex flex-col items-center justify-center text-[#8E8A82] hover:bg-[#F2F0EB] active:scale-95 duration-200 w-16 py-1 rounded-2xl cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">smartphone</span>
          <span className="text-[10px] mt-0.5">Kunde</span>
        </button>
      </nav>
    </div>
  );
};
