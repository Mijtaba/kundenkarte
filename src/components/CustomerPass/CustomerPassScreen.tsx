import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Customer, CampaignConfig, ActiveScreen, Store, WalletPass } from '../../types';
import confetti from 'canvas-confetti';
import { Sparkles, CheckCircle2, QrCode, ArrowRight, Share2, Info, X } from 'lucide-react';
import { StatusNotice } from '../Common/StatusNotice';
import { apiClient } from '../../lib/apiClient';

interface Props {
  customer: Customer;
  campaign: CampaignConfig;
  store?: Store;
  onUpdateCustomer: (updated: Customer) => void;
  onNavigate: (screen: ActiveScreen) => void;
  customerPortal?: boolean;
  onLogout?: () => void;
}

export const CustomerPassScreen: React.FC<Props> = ({
  customer,
  campaign,
  store,
  onUpdateCustomer,
  onNavigate,
  customerPortal = false,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<'stamps' | 'home' | 'qr' | 'settings'>('stamps');
  const [showWalletModal, setShowWalletModal] = useState<'apple' | 'google' | null>(null);
  const [isQrZoomed, setIsQrZoomed] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [stampingAnim, setStampingAnim] = useState(false);
  const [walletPasses, setWalletPasses] = useState<WalletPass[]>([]);
  const [walletStatus, setWalletStatus] = useState('');
  const [isIssuingWalletPass, setIsIssuingWalletPass] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const stampsNeeded = Math.max(0, customer.maxStamps - customer.stamps);
  const customerStoreId = customer.storeId || 'store-cafe-morgen';
  const logoUrl = store?.logoUrl || (campaign.cardImage?.startsWith('data:image/') ? campaign.cardImage : '');
  const cardBackgroundColor = store?.cardBackgroundColor || campaign.primaryColor || '#7D8C7C';
  const cardTextColor = store?.cardTextColor || campaign.secondaryColor || '#FDFBF7';

  useEffect(() => {
    apiClient.customerPass({ storeId: customerStoreId }, customer.id)
      .then((result) => {
        setWalletPasses(result.data.passes);
        setWalletStatus('');
      })
      .catch((error) => {
        setWalletStatus(error instanceof Error ? error.message : 'Wallet status konnte nicht geladen werden.');
      });
  }, [customer.id, customerStoreId]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(customer.code, { width: 360, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => { if (active) setQrDataUrl(url); })
      .catch(() => { if (active) setQrDataUrl(''); });
    return () => { active = false; };
  }, [customer.code]);

  const handleAddStampInteractive = () => {
    if (customer.stamps < customer.maxStamps) {
      const nextStamps = customer.stamps + 1;
      onUpdateCustomer({
        ...customer,
        stamps: nextStamps,
        lastVisit: 'Gerade eben'
      });
      setStampingAnim(true);
      setTimeout(() => setStampingAnim(false), 800);

      confetti({
        particleCount: 40,
        spread: 60,
        origin: { y: 0.6 }
      });
    } else {
      // Reset reward loop
      onUpdateCustomer({
        ...customer,
        stamps: 0,
        totalRedemptions: customer.totalRedemptions + 1,
        lastVisit: 'Prämie eingelöst!'
      });
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.5 }
      });
    }
  };

  const handleIssueWalletPass = async () => {
    if (!showWalletModal) return;

    setIsIssuingWalletPass(true);
    setWalletStatus('');

    try {
      const result = await apiClient.issueWalletPass({ storeId: customerStoreId }, showWalletModal, customer.id);
      setWalletPasses((passes) => {
        const others = passes.filter((pass) => pass.id !== result.data.pass.id && pass.provider !== result.data.pass.provider);
        return [result.data.pass, ...others];
      });
      setWalletStatus(result.message);
      if (result.data.pass.installUrl) {
        window.location.assign(result.data.pass.installUrl);
      }
    } catch (error) {
      setWalletStatus(error instanceof Error ? error.message : 'Wallet pass konnte nicht erstellt werden.');
    } finally {
      setIsIssuingWalletPass(false);
    }
  };

  return (
    <div className="bg-[#FDFBF7] text-[#3D3D3D] min-h-screen flex flex-col items-center justify-start w-full relative select-none font-sans">
      <div className="w-full max-w-md bg-[#FDFBF7] min-h-screen relative pb-24 shadow-sm flex flex-col border-x border-[#EBE7E0]">
        
        {/* Sticky Header */}
        <header className="px-5 pt-6 pb-4 flex justify-between items-center bg-[#FDFBF7]/95 sticky top-0 z-20 border-b border-[#EBE7E0] backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full flex items-center justify-center text-white shadow-sm overflow-hidden" style={{ backgroundColor: cardBackgroundColor }}>
              {logoUrl ? <img src={logoUrl} alt={`${store?.name || campaign.title} Logo`} className="h-full w-full object-cover" /> : <span className="material-symbols-outlined filled text-[22px]">local_cafe</span>}
            </div>
            <div>
              <h1 className="text-xl font-medium text-[#2F362F] font-serif-display leading-tight">{campaign.title}</h1>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold">TreuePass • Member</p>
            </div>
          </div>
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="w-9 h-9 rounded-full bg-[#F9F6F0] border border-[#EBE7E0] flex items-center justify-center text-[#5A6359] hover:bg-[#F2E8CF] transition-colors active:scale-95 shadow-sm"
              aria-label="Optionen"
            >
              <span className="material-symbols-outlined text-[18px]">more_vert</span>
            </button>

            {/* Dropdown menu */}
            {showMenu && (customerPortal ? (
              <div className="absolute right-0 mt-2 w-44 bg-[#FDFBF7] rounded-2xl shadow-xl border border-[#EBE7E0] py-2 z-30 text-xs">
                <button
                  onClick={() => { setShowMenu(false); onLogout?.(); }}
                  className="w-full px-4 py-2 text-left text-[#5A6359] hover:bg-[#F2F0EB] font-medium"
                >
                  Abmelden
                </button>
              </div>
            ) : (
              <div className="absolute right-0 mt-2 w-52 bg-[#FDFBF7] rounded-2xl shadow-xl border border-[#EBE7E0] py-2 z-30 text-xs animate-in fade-in zoom-in-95">
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onNavigate('scanner');
                  }}
                  className="w-full px-4 py-2 text-left text-[#5A6359] hover:bg-[#F2F0EB] flex items-center gap-2 font-medium"
                >
                  <span className="material-symbols-outlined text-[#7D8C7C] text-[18px]">qr_code_scanner</span>
                  Kassenscanner öffnen
                </button>
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onNavigate('scanner');
                  }}
                  className="w-full px-4 py-2 text-left text-[#5A6359] hover:bg-[#F2F0EB] flex items-center gap-2 font-medium"
                >
                  <span className="material-symbols-outlined text-[#BC6C25] text-[18px]">stars</span>
                  Kassenscanner offnen
                </button>
                <div className="h-[1px] bg-[#EBE7E0] my-1"></div>
                <button
                  onClick={() => {
                    setShowMenu(false);
                    onNavigate('merchant-overview');
                  }}
                  className="w-full px-4 py-2 text-left text-[#5A6359] hover:bg-[#F2F0EB] flex items-center gap-2 font-medium"
                >
                  <span className="material-symbols-outlined text-[#5A6359] text-[18px]">storefront</span>
                  Zum Händler-Portal
                </button>
              </div>
            ))}
          </div>
        </header>

        {/* Main Content */}
        <main className="p-5 flex flex-col gap-5 flex-1">
          {/* Greeting Section */}
          <section className="text-center pt-2 pb-1">
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#BC6C25] font-semibold mb-1 block">
              Guten Morgen
            </span>
            <h2 className="text-3xl font-light text-[#2F362F] font-serif-display tracking-tight">
              Hallo {customer.name.split(' ')[0]}!
            </h2>
            <p className="text-xs text-[#8E8A82] mt-1.5 font-normal leading-relaxed">
              {stampsNeeded > 0 ? (
                <>Nur noch <span className="font-semibold text-[#BC6C25]">{stampsNeeded} Stempel</span> bis zu deinem {customer.rewardName}.</>
              ) : (
                <span className="font-semibold text-[#7D8C7C]">Glückwunsch! Deine Prämie ist bereit zur Einlösung!</span>
              )}
            </p>
          </section>

          <StatusNotice
            title="Digitale Kundenkarte"
            text="Stempel werden ausschliesslich ueber den Kassen-Scanner und die geschuetzte API gebucht."
            tone="info"
          />

          {/* Stamp Card Bento */}
          <section className="bg-white p-5 rounded-[2rem] border border-[#EBE7E0] shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#E8EDEA] rounded-bl-full -z-0 pointer-events-none opacity-60"></div>
            
            <div className="flex justify-between items-center mb-4 relative z-10">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#8E8A82] font-semibold block">Treuekarte</span>
                <h3 className="text-base font-medium text-[#2F362F]">{campaign.title}</h3>
              </div>
              <span className="text-xs font-semibold text-[#5A6359] bg-[#E8EDEA] px-3 py-1 rounded-full">
                {customer.stamps} / {customer.maxStamps}
              </span>
            </div>

            {/* Stamp Grid 2x5 */}
            <div className="grid grid-cols-5 gap-2.5 relative z-10 py-2">
              {Array.from({ length: customer.maxStamps }).map((_, idx) => {
                const isStamped = idx < customer.stamps;
                const isLastStamped = idx === customer.stamps - 1;
                const isRewardSlot = idx === customer.maxStamps - 1;

                if (isStamped) {
                  return (
                    <button
                      key={idx}
                      onClick={() => undefined}
                      title={`Stempel ${idx + 1}`}
                      className="w-12 h-12 rounded-full flex items-center justify-center mx-auto shadow-sm cursor-default relative"
                      style={{ backgroundColor: cardBackgroundColor, color: cardTextColor }}
                    >
                      <span className="material-symbols-outlined text-[20px] filled">local_cafe</span>
                      {isLastStamped && (
                        <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-[#BC6C25] rounded-full border-2 border-white animate-pulse"></div>
                      )}
                    </button>
                  );
                }

                if (isRewardSlot) {
                  return (
                    <button
                      key={idx}
                      onClick={() => undefined}
                      title="Prämie: 10. Stempel"
                      className="w-12 h-12 rounded-full border border-dashed border-[#BC6C25] flex items-center justify-center mx-auto bg-[#F2E8CF] text-[#BC6C25] cursor-default"
                    >
                      <span className="material-symbols-outlined text-[20px]">redeem</span>
                    </button>
                  );
                }

                return (
                  <button
                    key={idx}
                    onClick={() => undefined}
                    title={`Slot ${idx + 1} - Klicke zum Stempeln`}
                    className="w-12 h-12 rounded-full border border-dashed border-[#EBE7E0] flex items-center justify-center mx-auto bg-[#F9F6F0] cursor-default"
                  >
                    <span className="text-[11px] font-medium text-[#A8A49C]">{idx + 1}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick interactive hint */}
            <div className="mt-3 pt-3 border-t border-[#F2F0EB] flex items-center justify-between text-[11px] text-[#8E8A82]">
              <span>Buchungen erfolgen an der Kasse</span>
              {!customerPortal && (
                <button
                  onClick={() => onNavigate('scanner')}
                  className="text-[#BC6C25] font-semibold hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  Scanner öffnen
                </button>
              )}
            </div>
          </section>

          {/* QR Code Section */}
          <section className="bg-white p-5 rounded-[2rem] border border-[#EBE7E0] shadow-sm flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#8E8A82] font-semibold">
                Mitgliedskarte scannen
              </span>
              <span className="text-[11px] font-mono text-[#8E8A82] bg-[#F9F6F0] px-2 py-0.5 rounded">ID: {customer.code}</span>
            </div>
            
            <div 
              onClick={() => setIsQrZoomed(true)}
              className="p-4 bg-[#F9F6F0] rounded-[1.5rem] border border-[#EBE7E0] shadow-inner cursor-pointer group relative hover:border-[#7D8C7C] transition-all"
              title="Klicken zum Vergrößern"
            >
              <img
                className="w-44 h-44 object-cover rounded-xl group-hover:scale-[1.02] transition-transform"
                alt="TreuePass QR Code"
                src={qrDataUrl}
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 rounded-xl transition-colors flex items-center justify-center">
                <div className="opacity-0 group-hover:opacity-100 bg-[#3D3D3D]/80 text-[#FDFBF7] text-[10px] px-2.5 py-1 rounded-full backdrop-blur-sm transition-opacity flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">zoom_in</span> Vergrößern
                </div>
              </div>
            </div>

            <p className="text-xs text-[#8E8A82] mt-3 text-center">
              Zeige diesen Code beim Bezahlen an der Kasse vor.
            </p>
          </section>

          {/* Wallet Buttons */}
          <section className="flex flex-col gap-2.5">
            <button
              onClick={() => setShowWalletModal('apple')}
              className="w-full h-12 bg-[#2C332B] text-white rounded-full flex items-center justify-center gap-2 text-xs font-semibold hover:bg-[#3D473B] transition-all active:scale-[0.98] shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">account_balance_wallet</span>
              Apple Wallet {walletPasses.find((pass) => pass.provider === 'apple') ? 'verwalten' : 'hinzufuegen'}
            </button>
            <button
              onClick={() => setShowWalletModal('google')}
              className="w-full h-12 bg-white border border-[#EBE7E0] text-[#3D3D3D] rounded-full flex items-center justify-center gap-2 text-xs font-semibold hover:bg-[#F9F6F0] transition-all active:scale-[0.98] shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-[#7D8C7C]">account_balance_wallet</span>
              Google Wallet {walletPasses.find((pass) => pass.provider === 'google') ? 'verwalten' : 'hinzufuegen'}
            </button>
            {walletStatus && (
              <StatusNotice title="Wallet API" text={walletStatus} tone={walletStatus.includes('required') || walletStatus.includes('nicht') ? 'blocked' : 'ready'} />
            )}
            {walletPasses.length > 0 && (
              <div className="rounded-2xl bg-white border border-[#EBE7E0] p-3 text-[11px] text-[#5A6359]">
                {walletPasses.map((pass) => (
                  <div key={pass.id} className="flex items-center justify-between gap-2 py-1">
                    <span className="font-semibold text-[#2F362F]">{pass.provider === 'apple' ? 'Apple' : 'Google'}</span>
                    <span>{pass.status} - {pass.serialNumber}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent History */}
          <section className="bg-white p-5 rounded-[2rem] border border-[#EBE7E0] shadow-sm">
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#8E8A82] font-semibold block mb-3">
              Letzte Aktivität
            </span>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#E8EDEA] flex items-center justify-center text-[#5A6359]">
                <span className="material-symbols-outlined text-[20px]">receipt_long</span>
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-[#2F362F]">{customer.lastVisit}</p>
                <p className="text-xs text-[#8E8A82]">Cappuccino Grande</p>
              </div>
              <div className="text-sm font-bold text-[#BC6C25] bg-[#F2E8CF] px-2.5 py-1 rounded-full">+1 Stempel</div>
            </div>
          </section>
        </main>

        {/* BottomNavBar */}
        {!customerPortal && <nav className="fixed bottom-0 left-0 w-full flex justify-around items-center h-16 px-4 bg-[#FDFBF7] border-t border-[#EBE7E0] shadow-md z-30 md:max-w-md md:left-1/2 md:-translate-x-1/2">
          {/* Home */}
          <button
            onClick={() => onNavigate('merchant-overview')}
            className="flex flex-col items-center justify-center text-[#8E8A82] hover:text-[#3D3D3D] w-16 h-full transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">home</span>
            <span className="text-[10px] mt-0.5 font-medium">Home</span>
          </button>

          {/* Stamps (Active) */}
          <button
            onClick={() => setActiveTab('stamps')}
            className="flex flex-col items-center justify-center bg-[#7D8C7C] text-white rounded-full px-4 py-1 active:scale-95 duration-200 cursor-pointer shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px] filled">stars</span>
            <span className="text-[10px] mt-0.5 font-bold">Stamps</span>
          </button>

          {/* QR Scan */}
          <button
            onClick={() => onNavigate('scanner')}
            className="flex flex-col items-center justify-center text-[#8E8A82] hover:text-[#3D3D3D] w-16 h-full transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
            <span className="text-[10px] mt-0.5 font-medium">Scan</span>
          </button>

          {/* Settings */}
          <button
            onClick={() => onNavigate('merchant-campaign')}
            className="flex flex-col items-center justify-center text-[#8E8A82] hover:text-[#3D3D3D] w-16 h-full transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">settings</span>
            <span className="text-[10px] mt-0.5 font-medium">Settings</span>
          </button>
        </nav>}

        {/* QR Code Zoom Modal */}
        {isQrZoomed && (
          <div 
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsQrZoomed(false)}
          >
            <div 
              className="bg-[#FDFBF7] p-6 rounded-[2.5rem] max-w-xs w-full flex flex-col items-center text-center shadow-2xl relative border border-[#EBE7E0] animate-in zoom-in-90 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setIsQrZoomed(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F2F0EB] flex items-center justify-center text-[#5A6359] hover:bg-[#EBE7E0]"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="w-11 h-11 rounded-full flex items-center justify-center text-white mb-2 shadow-sm overflow-hidden" style={{ backgroundColor: cardBackgroundColor }}>
                {logoUrl ? <img src={logoUrl} alt={`${store?.name || campaign.title} Logo`} className="h-full w-full object-cover" /> : <span className="material-symbols-outlined filled">local_cafe</span>}
              </div>
              <h3 className="font-serif-display text-xl text-[#2F362F]">{campaign.title}</h3>
              <p className="text-xs text-[#8E8A82] mb-4">{customer.name} • {customer.code}</p>
              
              <img
                src={qrDataUrl}
                alt="QR Code"
                className="w-52 h-52 object-cover rounded-2xl border border-[#EBE7E0] shadow-inner bg-white p-2"
              />
              
              <p className="text-xs text-[#8E8A82] mt-4">
                Bildschirmhelligkeit wird für den Scanner automatisch optimiert.
              </p>
              <button
                onClick={() => setIsQrZoomed(false)}
                className="mt-4 w-full py-3 bg-[#5A6359] text-white rounded-full text-xs font-semibold hover:bg-[#4E564D] transition-colors"
              >
                Fertig
              </button>
            </div>
          </div>
        )}

        {/* Wallet Download Preview Modal */}
        {showWalletModal && (
          <div 
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowWalletModal(null)}
          >
            <div 
              className="bg-[#2C332B] text-white p-6 rounded-[2.5rem] max-w-sm w-full shadow-2xl relative border border-[#3D473B] animate-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#3D473B] mb-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#A5B3A4]">
                    {showWalletModal === 'apple' ? 'account_balance_wallet' : 'credit_card'}
                  </span>
                  <span className="font-semibold text-sm">
                    {showWalletModal === 'apple' ? 'Apple Wallet Pass (.pkpass)' : 'Google Wallet Karte'}
                  </span>
                </div>
                <button onClick={() => setShowWalletModal(null)} className="text-[#A8A49C] hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Pass Card Preview */}
              <div className="p-5 rounded-[2rem] shadow-lg mb-4" style={{ backgroundColor: cardBackgroundColor, color: cardTextColor }}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-white/80">TREUEKARTE</span>
                    <h4 className="text-xl font-medium font-serif-display">{campaign.title}</h4>
                  </div>
                  <div className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-white/20">
                    {logoUrl ? <img src={logoUrl} alt={`${store?.name || campaign.title} Logo`} className="h-full w-full object-cover" /> : <span className="material-symbols-outlined filled text-2xl">local_cafe</span>}
                  </div>
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-[10px] text-white/80 uppercase">Inhaber</div>
                    <div className="font-semibold text-sm">{customer.name}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-white/80 uppercase">Aktuelle Stempel</div>
                    <div className="text-lg font-bold">{customer.stamps} / {customer.maxStamps}</div>
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#D8D4CC] mb-4 text-center">
                Wallet-Ausgaben werden erst nach erfolgreicher serverseitiger Signierung bereitgestellt.
              </p>

              <button
                onClick={handleIssueWalletPass}
                disabled={isIssuingWalletPass}
                className="w-full py-3 bg-[#FDFBF7] text-[#2C332B] rounded-full font-bold text-xs hover:bg-[#EBE7E0] transition-colors cursor-pointer"
              >
                {isIssuingWalletPass ? 'Pass wird vorbereitet...' : `${showWalletModal === 'apple' ? 'Apple' : 'Google'} Pass ausstellen`}
              </button>
              {walletStatus && (
                <p className="text-xs text-[#D8D4CC] mt-3 text-center">{walletStatus}</p>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
