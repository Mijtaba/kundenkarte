import React from 'react';
import { ActiveScreen, Store, UserRole } from '../../types';
import {
  BarChart3,
  Building2,
  Mail,
  QrCode,
  Settings,
  ShieldCheck,
  Sliders,
  Smartphone,
  Users,
  LogOut
} from 'lucide-react';

interface Props {
  activeScreen: ActiveScreen;
  onSelectScreen: (screen: ActiveScreen) => void;
  isSimulatedMobile: boolean;
  setIsSimulatedMobile: (val: boolean) => void;
  stores: Store[];
  activeStoreId: string;
  onSelectStore: (storeId: string) => void;
  role?: Extract<UserRole, 'merchant-owner' | 'merchant-staff'>;
  onLogout?: () => void;
}

export const ScreenSwitcher: React.FC<Props> = ({
  activeScreen,
  onSelectScreen,
  isSimulatedMobile,
  setIsSimulatedMobile,
  stores,
  activeStoreId,
  onSelectStore,
  role = 'merchant-owner',
  onLogout
}) => {
  const screens: { id: ActiveScreen; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'customer-pass',
      label: 'Kunden-Pass',
      icon: <Smartphone className="w-3.5 h-3.5 text-[#BC6C25]" />
    },
    {
      id: 'scanner',
      label: 'Scanner',
      icon: <QrCode className="w-3.5 h-3.5 text-[#7D8C7C]" />,
      badge: 'Kasse'
    },
    {
      id: 'merchant-overview',
      label: 'Dashboard',
      icon: <BarChart3 className="w-3.5 h-3.5 text-[#A5B3A4]" />
    },
    {
      id: 'merchant-customers',
      label: 'Kunden',
      icon: <Users className="w-3.5 h-3.5 text-[#A5B3A4]" />
    },
    {
      id: 'merchant-campaign',
      label: 'Kampagne',
      icon: <Sliders className="w-3.5 h-3.5 text-[#BC6C25]" />
    },
    {
      id: 'merchant-marketing',
      label: 'E-Mail',
      icon: <Mail className="w-3.5 h-3.5 text-[#A5B3A4]" />
    },
    {
      id: 'merchant-reports',
      label: 'Reports',
      icon: <BarChart3 className="w-3.5 h-3.5 text-[#A5B3A4]" />
    },
    {
      id: 'merchant-qr',
      label: 'QR',
      icon: <QrCode className="w-3.5 h-3.5 text-[#A5B3A4]" />
    },
    {
      id: 'merchant-staff',
      label: 'Team',
      icon: <Users className="w-3.5 h-3.5 text-[#A5B3A4]" />
    },
    {
      id: 'merchant-settings',
      label: 'Settings',
      icon: <Settings className="w-3.5 h-3.5 text-[#A5B3A4]" />
    },
    {
      id: 'platform-admin',
      label: 'Platform',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-[#F2E8CF]" />,
      badge: 'Admin'
    }
  ];
  const allowedIds = role === 'merchant-staff'
    ? new Set<ActiveScreen>(['scanner', 'merchant-overview', 'merchant-customers'])
    : new Set<ActiveScreen>(screens.filter((screen) => screen.id !== 'platform-admin').map((screen) => screen.id));
  const visibleScreens = screens.filter((screen) => allowedIds.has(screen.id));

  return (
    <div className="bg-[#2C332B] text-[#FDFBF7] border-b border-[#3D473B] px-3 py-2 text-xs sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => onSelectScreen('merchant-overview')}
          className="flex items-center gap-2 cursor-pointer"
          title="TreuePass Dashboard"
        >
          <div className="w-7 h-7 rounded-full bg-[#7D8C7C] flex items-center justify-center font-bold text-white text-xs shadow-inner">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="hidden sm:block text-left">
            <span className="font-semibold text-[#FDFBF7] tracking-tight">TreuePass</span>
            <span className="text-[#A8A49C] ml-1.5 text-[11px] uppercase tracking-widest">SaaS</span>
          </div>
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {visibleScreens.map((s) => {
            const isActive = activeScreen === s.id;
            return (
              <button
                key={s.id}
                onClick={() => onSelectScreen(s.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all text-xs font-medium cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#7D8C7C] text-white shadow-sm ring-1 ring-[#A5B3A4]/40 font-semibold'
                    : 'bg-[#3D473B]/80 text-[#D8D4CC] hover:bg-[#4E5B4B] hover:text-white'
                }`}
              >
                {s.icon}
                <span>{s.label}</span>
                {s.badge && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#F2E8CF] text-[#BC6C25] text-[10px] font-bold">
                    {s.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={activeStoreId}
            onChange={(event) => onSelectStore(event.target.value)}
            className="hidden lg:block max-w-40 rounded-full border border-[#3D473B] bg-[#3D473B] px-3 py-1.5 text-[11px] font-semibold text-[#FDFBF7] outline-none"
            title="Aktiven Store wechseln"
          >
            {stores.map((store) => (
              <option key={store.id} value={store.id}>{store.name}</option>
            ))}
          </select>
          {(activeScreen === 'customer-pass' || activeScreen === 'scanner') && (
            <button
              onClick={() => setIsSimulatedMobile(!isSimulatedMobile)}
              className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                isSimulatedMobile
                  ? 'border-[#7D8C7C] bg-[#7D8C7C]/20 text-[#D8D4CC]'
                  : 'border-[#3D473B] bg-[#3D473B] text-[#A8A49C] hover:bg-[#4E5B4B] hover:text-white'
              }`}
              title="Smartphone-Rahmen umschalten"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#BC6C25]" />
              <span>{isSimulatedMobile ? 'Phone-Frame aktiv' : 'Vollbild'}</span>
            </button>
          )}
          {onLogout && (
            <button onClick={onLogout} title="Abmelden" className="grid h-8 w-8 place-items-center rounded-full border border-[#3D473B] bg-[#3D473B] text-[#D8D4CC] hover:bg-[#4E5B4B] hover:text-white">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
