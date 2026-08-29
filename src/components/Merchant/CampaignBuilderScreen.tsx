import React, { useState } from 'react';
import { CampaignConfig, ActiveScreen } from '../../types';
import { INITIAL_ASSETS } from '../../data/initialData';
import { Check, Sparkles, AlertCircle, Save, Pause, Play, RefreshCw, Palette, Layers, Eye } from 'lucide-react';
import confetti from 'canvas-confetti';
import { StatusNotice } from '../Common/StatusNotice';

interface Props {
  campaign: CampaignConfig;
  activeScreen: ActiveScreen;
  onUpdateCampaign: (updated: CampaignConfig) => void;
  onNavigate: (screen: ActiveScreen) => void;
}

export const CampaignBuilderScreen: React.FC<Props> = ({
  campaign,
  activeScreen,
  onUpdateCampaign,
  onNavigate
}) => {
  const [activeTab, setActiveTab] = useState<'details' | 'rules' | 'design' | 'preview'>('details');
  const [formData, setFormData] = useState<CampaignConfig>(campaign);
  const [saveToast, setSaveToast] = useState(false);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    onUpdateCampaign(formData);
    setSaveToast(true);
    confetti({
      particleCount: 35,
      spread: 50,
      origin: { y: 0.6 }
    });
    setTimeout(() => setSaveToast(false), 3000);
  };

  const handleToggleActive = () => {
    const updated = { ...formData, active: !formData.active };
    setFormData(updated);
    onUpdateCampaign(updated);
  };

  return (
    <div className="bg-[#FDFBF7] text-[#3D3D3D] min-h-screen flex selection:bg-[#E8EDEA] selection:text-[#2F362F] w-full font-sans antialiased">
      {/* DESKTOP SIDENAV (Brand Anchor) */}
      <nav className="hidden md:flex flex-col w-[260px] h-screen sticky top-0 left-0 border-r border-[#EBE7E0] bg-[#F9F6F0] py-6 z-40 shrink-0">
        {/* Header */}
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

        {/* Navigation Links */}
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

          {/* Active: Treuekampagne */}
          <button
            onClick={() => onNavigate('merchant-campaign')}
            className="flex items-center gap-3 px-4 py-2.5 bg-[#7D8C7C] text-white rounded-2xl text-sm font-semibold text-left cursor-pointer shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px] filled">military_tech</span>
            <span>Treuekampagne</span>
          </button>

          <button
            onClick={() => onNavigate('merchant-transactions')}
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>
            <span>Transaktionen</span>
          </button>

          <button
            onClick={() => onNavigate('merchant-marketing')}
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">mail</span>
            <span>E-Mail-Marketing</span>
          </button>

          <button
            onClick={() => onNavigate('merchant-reports')}
            className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">analytics</span>
            <span>Auswertungen</span>
          </button>

          <div className="mt-auto pt-4 border-t border-[#EBE7E0] flex flex-col gap-1">
            <button
              onClick={() => onNavigate('customer-pass')}
              className="flex items-center gap-3 px-4 py-2.5 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">smartphone</span>
              <span>Kunden-App</span>
            </button>
            <button
              onClick={() => onNavigate('merchant-settings')}
              className="flex items-center gap-3 px-4 py-2 text-[#5A6359] hover:bg-[#F2F0EB] rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">settings</span>
              <span>Einstellungen</span>
            </button>
          </div>
        </div>
      </nav>

      {/* MAIN CONTENT WRAPPER */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-8">
        
        {/* TOP APP BAR (Desktop Header Area) */}
        <header className="flex justify-between items-center px-5 md:px-10 h-16 w-full border-b border-[#EBE7E0] bg-[#FDFBF7] shrink-0 sticky top-0 z-30">
          {/* Mobile Brand (hidden on desktop) */}
          <div className="md:hidden flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-[#7D8C7C] flex items-center justify-center text-white shadow-sm">
              <span className="material-symbols-outlined filled text-[16px]">storefront</span>
            </div>
            <span className="text-lg font-medium text-[#2F362F] font-serif-display">TreuePass</span>
          </div>

          {/* Contextual Title (Desktop) */}
          <div className="hidden md:flex items-center gap-2 text-[#8E8A82] text-xs font-semibold">
            <span>TreuePass</span>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            <span className="text-[#2F362F] font-bold">Kampagnen-Manager</span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button 
              onClick={() => alert('Keine neuen Benachrichtigungen.')}
              className="p-2 text-[#5A6359] hover:text-[#2F362F] transition-colors rounded-full hover:bg-[#F2F0EB] cursor-pointer"
              title="Benachrichtigungen"
            >
              <span className="material-symbols-outlined text-[20px]">notifications</span>
            </button>
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center overflow-hidden border border-[#EBE7E0] shadow-sm">
              <img
                src={INITIAL_ASSETS.merchantOwnerPhoto}
                alt="Owner Profile"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </header>

        {/* CANVAS */}
        <main className="flex-1 p-5 md:p-10 flex flex-col gap-6 max-w-[1400px] mx-auto w-full">
          
          {/* Page Header & Status */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#BC6C25] font-semibold mb-1 block">
                Programm-Konfiguration
              </span>
              <h2 className="text-3xl md:text-4xl font-light text-[#2F362F] font-serif-display tracking-tight mb-1">
                Treuekampagne
              </h2>
              <p className="text-xs md:text-sm text-[#8E8A82]">
                Konfiguriere die Bedingungen und das Design deiner Stempelkarte.
              </p>
            </div>

            {/* Status Badge */}
            <div
              onClick={handleToggleActive}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold self-start md:self-auto border cursor-pointer transition-all ${
                formData.active
                  ? 'bg-[#E8EDEA] text-[#5A6359] border-[#7D8C7C]/30 hover:bg-[#dbe3de]'
                  : 'bg-[#F2E8CF] text-[#BC6C25] border-[#BC6C25]/30'
              }`}
              title="Klicken zum Aktivieren/Pausieren"
            >
              <div
                className={`w-2 h-2 rounded-full ${formData.active ? 'bg-[#5A6359] animate-pulse' : 'bg-[#BC6C25]'}`}
              ></div>
              <span>{formData.active ? 'Aktiv' : 'Pausiert'}</span>
            </div>
          </div>

          <StatusNotice
            title="Kampagnenstatus"
            text="Aenderungen werden im Live-Datenspeicher gesichert und fuer bestehende Mitglieder aktualisiert."
            tone="info"
          />

          {/* Tab Navigation */}
          <div className="border-b border-[#EBE7E0]">
            <nav className="flex gap-6 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setActiveTab('details')}
                className={`py-3 border-b-2 font-medium text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'details'
                    ? 'border-[#7D8C7C] text-[#2F362F] font-semibold'
                    : 'border-transparent text-[#8E8A82] hover:text-[#2F362F]'
                }`}
              >
                Details
              </button>
              <button
                onClick={() => setActiveTab('rules')}
                className={`py-3 border-b-2 font-medium text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'rules'
                    ? 'border-[#7D8C7C] text-[#2F362F] font-semibold'
                    : 'border-transparent text-[#8E8A82] hover:text-[#2F362F]'
                }`}
              >
                Regeln
              </button>
              <button
                onClick={() => setActiveTab('design')}
                className={`py-3 border-b-2 font-medium text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'design'
                    ? 'border-[#7D8C7C] text-[#2F362F] font-semibold'
                    : 'border-transparent text-[#8E8A82] hover:text-[#2F362F]'
                }`}
              >
                Design
              </button>
              <button
                onClick={() => setActiveTab('preview')}
                className={`py-3 border-b-2 font-medium text-xs whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === 'preview'
                    ? 'border-[#7D8C7C] text-[#2F362F] font-semibold'
                    : 'border-transparent text-[#8E8A82] hover:text-[#2F362F]'
                }`}
              >
                Vorschau
              </button>
            </nav>
          </div>

          {/* Two-Column Layout for Form & Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Column: Settings Form (Spans 7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              
              {/* Tab 1: Details Form */}
              {activeTab === 'details' && (
                <div className="bg-white border border-[#EBE7E0] rounded-[2.5rem] p-6 md:p-8 flex flex-col gap-5 shadow-sm">
                  <div className="flex items-center gap-2 pb-3 border-b border-[#EBE7E0]">
                    <span className="material-symbols-outlined text-[#7D8C7C]">edit_document</span>
                    <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Kampagnen-Details</h3>
                  </div>

                  {/* Form Group 1: Titel */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-[#2F362F]">Titel der Kampagne</label>
                    <div className="rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 flex items-center focus-within:border-[#7D8C7C] focus-within:ring-2 focus-within:ring-[#7D8C7C]/20 transition-all">
                      <input
                        type="text"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full bg-transparent border-none p-0 text-sm text-[#2F362F] focus:ring-0 outline-none font-medium"
                      />
                    </div>
                    <p className="text-[11px] text-[#8E8A82]">Dies wird den Kunden in ihrer Wallet angezeigt.</p>
                  </div>

                  {/* Form Group 2: Regel */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-[#2F362F]">Regel (Bedingung)</label>
                    <div className="rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 flex items-center focus-within:border-[#7D8C7C] focus-within:ring-2 focus-within:ring-[#7D8C7C]/20 transition-all">
                      <input
                        type="text"
                        value={formData.rule}
                        onChange={(e) => setFormData({ ...formData, rule: e.target.value })}
                        className="w-full bg-transparent border-none p-0 text-sm text-[#2F362F] focus:ring-0 outline-none font-medium"
                      />
                    </div>
                  </div>

                  {/* Form Group 3: Prämie */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-[#2F362F]">Prämie</label>
                    <div className="rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 flex items-center focus-within:border-[#7D8C7C] focus-within:ring-2 focus-within:ring-[#7D8C7C]/20 transition-all">
                      <input
                        type="text"
                        value={formData.reward}
                        onChange={(e) => setFormData({ ...formData, reward: e.target.value })}
                        className="w-full bg-transparent border-none p-0 text-sm text-[#2F362F] focus:ring-0 outline-none font-medium"
                      />
                    </div>
                  </div>

                  {/* Auto Renewal Toggle */}
                  <div className="pt-2 flex flex-col gap-4">
                    <label className="flex items-center justify-between cursor-pointer group select-none">
                      <div>
                        <span className="text-xs font-semibold text-[#2F362F] block">Automatische Erneuerung</span>
                        <span className="text-[11px] text-[#8E8A82]">
                          Karte wird nach Einlösung der Prämie automatisch für die nächste Runde zurückgesetzt.
                        </span>
                      </div>
                      
                      {/* Toggle Button */}
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, autoRenew: !formData.autoRenew })}
                        className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ml-4 ${
                          formData.autoRenew ? 'bg-[#7D8C7C]' : 'bg-[#EBE7E0]'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                            formData.autoRenew ? 'translate-x-6' : 'translate-x-0.5'
                          } top-0.5 absolute`}
                        ></div>
                      </button>
                    </label>
                  </div>
                </div>
              )}

              {/* Tab 2: Regeln */}
              {activeTab === 'rules' && (
                <div className="bg-white border border-[#EBE7E0] rounded-[2.5rem] p-6 md:p-8 flex flex-col gap-5 shadow-sm">
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Regeln & Stempelanzahl</h3>
                  <div className="flex flex-col gap-3">
                    <label className="text-xs font-semibold text-[#2F362F]">Anzahl der Stempel für Belohnung</label>
                    <div className="grid grid-cols-4 gap-3">
                      {[6, 8, 10, 12].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setFormData({ ...formData, totalStamps: num })}
                          className={`py-3 rounded-2xl border text-sm font-semibold transition-all cursor-pointer ${
                            formData.totalStamps === num
                              ? 'border-[#7D8C7C] bg-[#E8EDEA] text-[#2F362F] shadow-sm'
                              : 'border-[#EBE7E0] bg-[#F9F6F0] text-[#5A6359] hover:bg-[#F2F0EB]'
                          }`}
                        >
                          {num} Stempel
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Design */}
              {activeTab === 'design' && (
                <div className="bg-white border border-[#EBE7E0] rounded-[2.5rem] p-6 md:p-8 flex flex-col gap-5 shadow-sm">
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Farben & Branding</h3>
                  <p className="text-xs text-[#8E8A82]">Wähle die Primärfarbe für das Wallet-Header-Design.</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { name: 'Sage Leaf', color: '#7D8C7C' },
                      { name: 'Terracotta', color: '#BC6C25' },
                      { name: 'Warm Ochre', color: '#DDA15E' },
                      { name: 'Deep Forest', color: '#2C332B' }
                    ].map((c) => (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => setFormData({ ...formData, primaryColor: c.color })}
                        className={`p-4 rounded-2xl border flex flex-col items-center gap-2 cursor-pointer transition-all ${
                          formData.primaryColor === c.color ? 'border-2 border-[#7D8C7C] bg-[#E8EDEA]' : 'border-[#EBE7E0] bg-[#F9F6F0]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-full shadow-inner" style={{ backgroundColor: c.color }}></div>
                        <span className="text-[11px] font-semibold text-[#2F362F]">{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 4: Vorschau */}
              {activeTab === 'preview' && (
                <div className="bg-white border border-[#EBE7E0] rounded-[2.5rem] p-6 md:p-8 flex flex-col gap-4 shadow-sm">
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Kundenansicht Vorschau</h3>
                  <p className="text-xs text-[#8E8A82]">
                    Überprüfe die Darstellung in Echtzeit in der rechten Mobilvorschau oder wechsle direkt zur interaktiven Kunden-App.
                  </p>
                  <button
                    onClick={() => onNavigate('customer-pass')}
                    className="py-3 px-5 bg-[#E8EDEA] text-[#2F362F] font-semibold text-xs rounded-full flex items-center justify-center gap-2 hover:bg-[#dbe3de] transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                    Interaktive Kunden-App öffnen
                  </button>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleSave()}
                  className="flex-1 bg-[#7D8C7C] hover:bg-[#6C7B6B] text-white font-semibold text-xs px-6 py-3.5 rounded-full transition-all shadow-md flex justify-center items-center gap-2 cursor-pointer active:scale-95"
                >
                  <Save className="w-4 h-4" />
                  <span>Änderungen speichern</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleActive}
                  className="flex-1 border border-[#EBE7E0] text-[#2F362F] hover:bg-[#F9F6F0] font-semibold text-xs px-6 py-3.5 rounded-full transition-all flex justify-center items-center gap-2 cursor-pointer active:scale-95 shadow-sm"
                >
                  {formData.active ? (
                    <>
                      <Pause className="w-4 h-4 text-[#BC6C25]" />
                      <span>Kampagne pausieren</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 text-[#7D8C7C]" />
                      <span>Kampagne aktivieren</span>
                    </>
                  )}
                </button>
              </div>

              {saveToast && (
                <div className="p-3.5 bg-[#E8EDEA] border border-[#7D8C7C]/40 rounded-2xl text-[#2F362F] text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                  <Check className="w-4 h-4 text-[#7D8C7C]" />
                  <span>Kampagnen-Einstellungen lokal aktualisiert.</span>
                </div>
              )}

            </div>

            {/* Right Column: Live Preview (Spans 5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-3 items-center lg:items-end">
              <div className="w-full max-w-[340px] flex flex-col gap-2">
                
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-semibold text-[#8E8A82] uppercase tracking-[0.2em]">
                    Live Vorschau
                  </span>
                  <span className="material-symbols-outlined text-[#8E8A82] text-[18px]">
                    phone_iphone
                  </span>
                </div>

                {/* Mobile device preview */}
                <div className="bg-white border-4 border-[#EBE7E0] rounded-[36px] shadow-xl overflow-hidden flex flex-col w-full aspect-[9/18] relative">
                  
                  {/* Dynamic Content Area representing the Loyalty Card */}
                  <div className="flex-1 bg-[#FDFBF7] flex flex-col">
                    
                    {/* Card Header Image / Color */}
                    <div
                      className="h-32 relative overflow-hidden bg-cover bg-center transition-all duration-300"
                      style={{
                        backgroundImage: `url('${formData.cardImage}')`,
                        backgroundColor: formData.primaryColor || '#7D8C7C'
                      }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                      <div className="absolute bottom-3 left-4 right-4 text-white">
                        <h4 className="text-xl font-light font-serif-display leading-tight drop-shadow-md">
                          {formData.title || 'TreuePass'}
                        </h4>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="flex-1 bg-[#FDFBF7] rounded-t-3xl -mt-4 relative z-10 p-5 flex flex-col justify-between shadow-sm border-t border-[#EBE7E0]">
                      <div>
                        <h5 className="text-base font-medium text-[#2F362F] font-serif-display text-center mt-1 truncate">
                          {formData.title || 'Dein Kaffee-Treuepass'}
                        </h5>
                        <p className="text-xs text-[#8E8A82] text-center mt-0.5 mb-4 truncate">
                          {formData.rule || 'Ein Heißgetränk = 1 Stempel'}
                        </p>
                      </div>

                      {/* Stamp Grid (10 slots) */}
                      <div className="grid grid-cols-5 gap-y-4 gap-x-2 justify-items-center my-auto">
                        {/* Stamped (3x) */}
                        <div className="w-[42px] h-[42px] rounded-full bg-[#7D8C7C] flex items-center justify-center text-white shadow-sm">
                          <span className="material-symbols-outlined text-[20px] filled">local_cafe</span>
                        </div>
                        <div className="w-[42px] h-[42px] rounded-full bg-[#7D8C7C] flex items-center justify-center text-white shadow-sm">
                          <span className="material-symbols-outlined text-[20px] filled">local_cafe</span>
                        </div>
                        <div className="w-[42px] h-[42px] rounded-full bg-[#7D8C7C] flex items-center justify-center text-white shadow-sm">
                          <span className="material-symbols-outlined text-[20px] filled">local_cafe</span>
                        </div>

                        {/* Unstamped (6x) */}
                        <div className="w-[42px] h-[42px] rounded-full border border-dashed border-[#EBE7E0] bg-white flex items-center justify-center"></div>
                        <div className="w-[42px] h-[42px] rounded-full border border-dashed border-[#EBE7E0] bg-white flex items-center justify-center"></div>
                        <div className="w-[42px] h-[42px] rounded-full border border-dashed border-[#EBE7E0] bg-white flex items-center justify-center"></div>
                        <div className="w-[42px] h-[42px] rounded-full border border-dashed border-[#EBE7E0] bg-white flex items-center justify-center"></div>
                        <div className="w-[42px] h-[42px] rounded-full border border-dashed border-[#EBE7E0] bg-white flex items-center justify-center"></div>
                        <div className="w-[42px] h-[42px] rounded-full border border-dashed border-[#EBE7E0] bg-white flex items-center justify-center"></div>

                        {/* Final Slot (Reward Highlight) */}
                        <div className="w-[42px] h-[42px] rounded-full border border-dashed border-[#BC6C25] bg-[#F2E8CF] flex items-center justify-center text-[#BC6C25] relative shadow-inner">
                          <span className="material-symbols-outlined text-[20px]">redeem</span>
                        </div>
                      </div>

                      {/* Reward Footer */}
                      <div className="mt-4 p-3 bg-white rounded-2xl text-center border border-[#EBE7E0] shadow-sm">
                        <span className="text-[11px] text-[#5A6359] font-medium leading-tight block truncate">
                          Prämie: {formData.reward || 'Gratis-Kaffee nach 10 Stempeln'}
                        </span>
                      </div>
                    </div>

                  </div>
                </div>

                <div className="text-center mt-1">
                  <span className="text-[11px] text-[#8E8A82] font-medium">
                    Wallet-Vorschau, noch kein echter Pass
                  </span>
                </div>

              </div>
            </div>

          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM NAV */}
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
          onClick={() => onNavigate('merchant-campaign')}
          className="flex flex-col items-center justify-center bg-[#7D8C7C] text-white rounded-full px-4 py-1 active:scale-95 duration-200 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px] filled">military_tech</span>
          <span className="text-[10px] mt-0.5 font-bold">Kampagne</span>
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
