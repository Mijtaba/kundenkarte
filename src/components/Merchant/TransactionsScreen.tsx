import React, { useState } from 'react';
import { Transaction, ActiveScreen } from '../../types';
import { Search, Filter, Download, ArrowDownRight, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { StatusNotice } from '../Common/StatusNotice';

interface Props {
  transactions: Transaction[];
  onNavigate: (screen: ActiveScreen) => void;
}

export const TransactionsScreen: React.FC<Props> = ({ transactions, onNavigate }) => {
  const [filterType, setFilterType] = useState<string>('all');
  const [search, setSearch] = useState('');

  const filtered = transactions.filter(t => {
    if (filterType !== 'all' && t.type !== filterType) return false;
    if (search && !t.customerName.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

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
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">groups</span>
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
            className="flex items-center gap-3 px-4 py-2.5 bg-[#7D8C7C] text-white rounded-2xl text-sm font-semibold text-left cursor-pointer shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px] filled">receipt_long</span>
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
              Buchungs-Journal
            </span>
            <h2 className="text-3xl md:text-4xl font-light text-[#2F362F] font-serif-display tracking-tight mb-1">
              Transaktionshistorie
            </h2>
            <p className="text-xs md:text-sm text-[#8E8A82]">Alle Stempelvergaben und Prämieneinlösungen in Echtzeit</p>
          </div>
          <button
            onClick={() => onNavigate('merchant-reports')}
            className="flex items-center gap-2 border border-[#EBE7E0] bg-white hover:bg-[#F9F6F0] text-[#2F362F] px-5 py-3 rounded-full font-semibold text-xs shadow-sm cursor-pointer self-start md:self-auto transition-all active:scale-95"
          >
            <Download className="w-4 h-4 text-[#7D8C7C]" />
            <span>Exporte verwalten</span>
          </button>
        </div>

        <div className="mb-6">
          <StatusNotice
            title="Transaktionsjournal"
            text="Buchungen werden pro Store gespeichert und koennen ueber die geschuetzte API ausgewertet werden."
            tone="info"
          />
        </div>

        {/* Filter bar */}
        <div className="bg-white p-4 px-6 rounded-[2rem] border border-[#EBE7E0] shadow-sm mb-6 flex flex-wrap gap-4 items-center justify-between">
          <div className="flex items-center gap-3 flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-[#8E8A82]" />
            <input
              type="text"
              placeholder="Suche nach Kundenname..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent border-none text-sm text-[#2F362F] outline-none font-medium placeholder:text-[#8E8A82]"
            />
          </div>
          <div className="flex gap-2">
            {[
              { id: 'all', label: 'Alle' },
              { id: 'stamp', label: 'Stempel (+1)' },
              { id: 'reward', label: 'Prämien (-10)' },
              { id: 'register', label: 'Registrierungen' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setFilterType(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                  filterType === tab.id
                    ? 'bg-[#7D8C7C] text-white shadow-sm'
                    : 'bg-[#F9F6F0] text-[#5A6359] hover:bg-[#EBE7E0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EBE7E0] bg-[#F9F6F0] text-[10px] font-semibold text-[#8E8A82] uppercase tracking-[0.15em]">
                <th className="py-4 px-6">Kunde</th>
                <th className="py-4 px-6">Aktion</th>
                <th className="py-4 px-6">Wert</th>
                <th className="py-4 px-6">Datum & Zeit</th>
                <th className="py-4 px-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-[#EBE7E0]">
              {filtered.map(tx => (
                <tr key={tx.id} className="hover:bg-[#FDFBF7] transition-colors">
                  <td className="py-4 px-6 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#E8EDEA] text-[#5A6359] flex items-center justify-center font-bold text-xs border border-[#7D8C7C]/20">
                      {tx.customerInitials}
                    </div>
                    <span className="font-semibold text-[#2F362F]">{tx.customerName}</span>
                  </td>
                  <td className="py-4 px-6 text-[#5A6359]">{tx.action}</td>
                  <td className="py-4 px-6 font-bold">
                    <span className={tx.value.startsWith('+') ? 'text-[#5A6359]' : tx.value.startsWith('-') ? 'text-[#BC6C25]' : 'text-[#7D8C7C]'}>
                      {tx.value}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-[#8E8A82]">{tx.date}, {tx.time}</td>
                  <td className="py-4 px-6 text-right">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EDEA] text-[#5A6359] font-semibold text-[11px] border border-[#7D8C7C]/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#5A6359]"></span>
                      {tx.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
          className="flex flex-col items-center justify-center text-[#8E8A82] hover:bg-[#F2F0EB] active:scale-95 duration-200 w-16 py-1 rounded-2xl cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">groups</span>
          <span className="text-[10px] mt-0.5">Kunden</span>
        </button>

        <button
          onClick={() => onNavigate('merchant-transactions')}
          className="flex flex-col items-center justify-center bg-[#7D8C7C] text-white rounded-full px-4 py-1 active:scale-95 duration-200 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px] filled">receipt_long</span>
          <span className="text-[10px] mt-0.5 font-bold">Historie</span>
        </button>
      </nav>
    </div>
  );
};
