import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Image,
  KeyRound,
  LoaderCircle,
  Mail,
  QrCode,
  Rocket,
  Save,
  Settings,
  ShieldCheck,
  Smartphone,
  Store as StoreIcon,
  UserPlus,
  Users
} from 'lucide-react';
import { StatusNotice } from '../Common/StatusNotice';
import {
  ActiveScreen,
  AuditLogEntry,
  BillingPlan,
  CampaignConfig,
  Customer,
  EmailDelivery,
  ExportJob,
  GoLiveGate,
  Invoice,
  MarketingCampaign,
  MigrationDryRunResult,
  MetricStats,
  ProductionEnvironmentCheck,
  ProductionReadinessItem,
  StaffMember,
  Store,
  StoreServiceSettings,
  Transaction,
  TenantSubscription,
  WalletProvider,
  WalletSyncJob
} from '../../types';
import { apiClient } from '../../lib/apiClient';

interface Props {
  screen: ActiveScreen;
  stores: Store[];
  activeStore: Store;
  customers: Customer[];
  transactions: Transaction[];
  stats: MetricStats;
  staff: StaffMember[];
  marketingCampaigns: MarketingCampaign[];
  campaign?: CampaignConfig;
  onUpdateCampaign: (updated: CampaignConfig) => Promise<void>;
  onUpdateStore: (updated: Store) => void;
  onNavigate: (screen: ActiveScreen) => void;
  onSelectStore: (storeId: string) => void;
}

const moduleMeta: Partial<Record<ActiveScreen, { eyebrow: string; title: string; copy: string }>> = {
  'merchant-marketing': {
    eyebrow: 'Einwilligungen & Versand',
    title: 'E-Mail-Marketing',
    copy: 'Kampagnen werden nur an Mitglieder mit gueltiger Marketing-Einwilligung gesendet.'
  },
  'merchant-reports': {
    eyebrow: 'Kennzahlen mit Zeitraum',
    title: 'Auswertungen',
    copy: 'Basisberichte fuer Mitglieder, Kaeufe, Wiederkehr, Punkte, Stempel und Praemien.'
  },
  'merchant-qr': {
    eyebrow: 'Registrierung & Werbematerial',
    title: 'QR-Code & Werbematerial',
    copy: 'Jeder Store hat einen stabilen oeffentlichen Registrierungs-QR und separate Kundenkarten-QRs.'
  },
  'merchant-staff': {
    eyebrow: 'Rollen & Rechte',
    title: 'Mitarbeiter',
    copy: 'Kassenpersonal darf scannen und Kaeufe erfassen, aber keine Kampagnen oder Exporte verwalten.'
  },
  'merchant-settings': {
    eyebrow: 'Store-Profil & Sicherheit',
    title: 'Einstellungen',
    copy: 'Branding, Store-Daten, Datenschutztexte, Wallet-Konfiguration und Audit-Regeln.'
  },
  'platform-admin': {
    eyebrow: 'Plattformbetrieb',
    title: 'Admin-Konsole',
    copy: 'Getrennte Sicht fuer Betreiber: Stores, Service-Status, Support und sicherheitsrelevante Aktionen.'
  },
  'customer-registration': {
    eyebrow: 'Oeffentliche Store-Seite',
    title: 'Kundenregistrierung',
    copy: 'Kunden scannen den Store-QR, bestaetigen ihre E-Mail und erhalten danach Web- und Wallet-Karte.'
  }
};

const navItems: { id: ActiveScreen; label: string; icon: React.ReactNode }[] = [
  { id: 'merchant-overview', label: 'Uebersicht', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'scanner', label: 'Karte scannen', icon: <QrCode className="w-4 h-4" /> },
  { id: 'merchant-customers', label: 'Kunden', icon: <Users className="w-4 h-4" /> },
  { id: 'merchant-campaign', label: 'Treuekampagne', icon: <ShieldCheck className="w-4 h-4" /> },
  { id: 'merchant-transactions', label: 'Transaktionen', icon: <CheckCircle2 className="w-4 h-4" /> },
  { id: 'merchant-marketing', label: 'E-Mail-Marketing', icon: <Mail className="w-4 h-4" /> },
  { id: 'merchant-reports', label: 'Auswertungen', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'merchant-qr', label: 'QR & Material', icon: <QrCode className="w-4 h-4" /> },
  { id: 'merchant-staff', label: 'Mitarbeiter', icon: <KeyRound className="w-4 h-4" /> },
  { id: 'merchant-settings', label: 'Einstellungen', icon: <Settings className="w-4 h-4" /> }
];

const statusTone = {
  active: 'bg-[#E8EDEA] text-[#5A6359] border-[#7D8C7C]/30',
  paused: 'bg-[#F2E8CF] text-[#BC6C25] border-[#BC6C25]/30',
  suspended: 'bg-red-50 text-red-700 border-red-200'
};

export const SaasModuleScreen: React.FC<Props> = ({
  screen,
  stores,
  activeStore,
  customers,
  transactions,
  stats,
  staff,
  marketingCampaigns,
  campaign,
  onUpdateCampaign,
  onUpdateStore,
  onNavigate,
  onSelectStore
}) => {
  const [registrationForm, setRegistrationForm] = useState({
    name: '',
    email: '',
    phone: '',
    marketingConsent: false
  });
  const [registrationStatus, setRegistrationStatus] = useState<string>('');
  const [verificationUrl, setVerificationUrl] = useState<string>('');
  const [isSubmittingRegistration, setIsSubmittingRegistration] = useState(false);
  const [storeRegistrationForm, setStoreRegistrationForm] = useState({
    storeName: '',
    ownerName: '',
    ownerEmail: '',
    category: '',
    city: ''
  });
  const [storeRegistrationStatus, setStoreRegistrationStatus] = useState('');
  const [storeVerificationUrl, setStoreVerificationUrl] = useState('');
  const [emailDeliveries, setEmailDeliveries] = useState<EmailDelivery[]>([]);
  const [walletSyncJobs, setWalletSyncJobs] = useState<WalletSyncJob[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [productionReadiness, setProductionReadiness] = useState<ProductionReadinessItem[]>([]);
  const [productionReadinessMeta, setProductionReadinessMeta] = useState<null | {
    total: number;
    ready: number;
    inProgress: number;
    blocked: number;
  }>(null);
  const [productionEnvironment, setProductionEnvironment] = useState<ProductionEnvironmentCheck[]>([]);
  const [productionEnvironmentMeta, setProductionEnvironmentMeta] = useState<null | {
    total: number;
    configured: number;
    missingRequired: number;
    productionReady: boolean;
  }>(null);
  const [goLiveGates, setGoLiveGates] = useState<GoLiveGate[]>([]);
  const [goLiveMeta, setGoLiveMeta] = useState<null | {
    total: number;
    passed: number;
    warning: number;
    failed: number;
    launchAllowed: boolean;
  }>(null);
  const [migrationDryRunResult, setMigrationDryRunResult] = useState<MigrationDryRunResult | null>(null);
  const [opsStatus, setOpsStatus] = useState('');
  const [reportSummary, setReportSummary] = useState<null | {
    memberCount: number;
    verifiedMembers: number;
    marketingReach: number;
    walletOpen: number;
    trackedTransactions: number;
    redemptions: number;
    exportableRows: number;
  }>(null);
  const [exportJobs, setExportJobs] = useState<ExportJob[]>([]);
  const [reportStatus, setReportStatus] = useState('');
  const [marketingStatus, setMarketingStatus] = useState('');
  const [privacyStatus, setPrivacyStatus] = useState('');
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([]);
  const [billingPlan, setBillingPlan] = useState<BillingPlan | null>(null);
  const [billingSubscription, setBillingSubscription] = useState<TenantSubscription | undefined>();
  const [billingUsage, setBillingUsage] = useState<null | {
    membersUsed: number;
    membersLimit: number;
    staffUsed: number;
    staffLimit: number;
    monthlyMarketingEmailsUsed: number;
    monthlyMarketingEmailsLimit: number;
  }>(null);
  const [billingInvoices, setBillingInvoices] = useState<Invoice[]>([]);
  const [billingStatus, setBillingStatus] = useState('');
  const [settingsForm, setSettingsForm] = useState(() => ({
    name: activeStore.name,
    category: activeStore.category,
    city: activeStore.city,
    address: activeStore.address,
    contactEmail: activeStore.contactEmail,
    website: activeStore.website || '',
    logoUrl: activeStore.logoUrl || '',
    brandColor: activeStore.brandColor,
    cardBackgroundColor: activeStore.cardBackgroundColor || campaign?.primaryColor || activeStore.brandColor,
    cardTextColor: activeStore.cardTextColor || campaign?.secondaryColor || '#FDFBF7',
    services: {
      customerRegistration: activeStore.services?.customerRegistration ?? true,
      emailMarketing: activeStore.services?.emailMarketing ?? true,
      walletPasses: activeStore.services?.walletPasses ?? true,
      customerExports: activeStore.services?.customerExports ?? true,
      privacyRequests: activeStore.services?.privacyRequests ?? true
    } satisfies StoreServiceSettings
  }));
  const [settingsStatus, setSettingsStatus] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const meta = moduleMeta[screen] || moduleMeta['merchant-reports']!;
  const verified = customers.filter((c) => c.emailVerified).length;
  const consented = customers.filter((c) => c.marketingConsent).length;
  const pendingWallet = customers.filter((c) => c.walletSyncStatus === 'pending').length;
  const activeStaff = staff.filter((member) => member.active).length;
  const walletGate = goLiveGates.find((gate) => gate.id === 'phase10-wallet-provider');

  const moduleCards = [
    { label: 'Mandant', value: activeStore.name, helper: `${activeStore.category} in ${activeStore.city}`, icon: <StoreIcon className="w-5 h-5" /> },
    { label: 'Verifizierte Mitglieder', value: verified, helper: `${customers.length} Mitglieder insgesamt`, icon: <Users className="w-5 h-5" /> },
    { label: 'Marketing-Einwilligungen', value: consented, helper: 'Separat von E-Mail-Verifizierung', icon: <Mail className="w-5 h-5" /> },
    { label: 'Wallet-Jobs offen', value: pendingWallet, helper: 'Queue und Retry erforderlich', icon: <Smartphone className="w-5 h-5" /> }
  ];

  useEffect(() => {
    setSettingsForm({
      name: activeStore.name,
      category: activeStore.category,
      city: activeStore.city,
      address: activeStore.address,
      contactEmail: activeStore.contactEmail,
      website: activeStore.website || '',
      logoUrl: activeStore.logoUrl || '',
      brandColor: activeStore.brandColor,
      cardBackgroundColor: activeStore.cardBackgroundColor || campaign?.primaryColor || activeStore.brandColor,
      cardTextColor: activeStore.cardTextColor || campaign?.secondaryColor || '#FDFBF7',
      services: {
        customerRegistration: activeStore.services?.customerRegistration ?? true,
        emailMarketing: activeStore.services?.emailMarketing ?? true,
        walletPasses: activeStore.services?.walletPasses ?? true,
        customerExports: activeStore.services?.customerExports ?? true,
        privacyRequests: activeStore.services?.privacyRequests ?? true
      }
    });
    setSettingsStatus('');
  }, [activeStore, campaign?.primaryColor, campaign?.secondaryColor]);

  useEffect(() => {
    if (screen !== 'platform-admin') return;

    Promise.all([
      apiClient.emailDeliveries(),
      apiClient.walletSyncJobs(),
      apiClient.auditLogs(),
      apiClient.productionReadiness(),
      apiClient.productionEnvironment(),
      apiClient.goLiveGates(),
      apiClient.dataMigrationDryRun()
    ])
      .then(([emailResult, walletResult, auditResult, readinessResult, environmentResult, goLiveResult, migrationResult]) => {
        setEmailDeliveries(emailResult.data);
        setWalletSyncJobs(walletResult.data);
        setAuditLogs(auditResult.data);
        setProductionReadiness(readinessResult.data);
        setProductionReadinessMeta(readinessResult.meta);
        setProductionEnvironment(environmentResult.data);
        setProductionEnvironmentMeta(environmentResult.meta);
        setGoLiveGates(goLiveResult.data);
        setGoLiveMeta(goLiveResult.meta);
        setMigrationDryRunResult(migrationResult.data);
        setOpsStatus('');
      })
      .catch((error) => {
        setOpsStatus(error instanceof Error ? error.message : 'Operations status could not be loaded.');
      });
  }, [screen]);

  useEffect(() => {
    if (screen !== 'merchant-reports') return;

    Promise.all([
      apiClient.reportSummary({ storeId: activeStore.id }),
      apiClient.exportJobs({ storeId: activeStore.id })
    ])
      .then(([summaryResult, exportResult]) => {
        setReportSummary(summaryResult.data);
        setExportJobs(exportResult.data);
        setReportStatus('');
      })
      .catch((error) => {
        setReportStatus(error instanceof Error ? error.message : 'Reports could not be loaded.');
      });
  }, [screen, activeStore.id]);

  useEffect(() => {
    if (screen !== 'merchant-settings') return;

    Promise.all([
      apiClient.billingPlans({ storeId: activeStore.id }),
      apiClient.billingSubscription({ storeId: activeStore.id }),
      apiClient.billingInvoices({ storeId: activeStore.id })
    ])
      .then(([plansResult, subscriptionResult, invoicesResult]) => {
        setBillingPlans(plansResult.data);
        setBillingPlan(subscriptionResult.data.plan);
        setBillingSubscription(subscriptionResult.data.subscription);
        setBillingUsage(subscriptionResult.data.usage);
        setBillingInvoices(invoicesResult.data);
        setBillingStatus('');
      })
      .catch((error) => {
        setBillingStatus(error instanceof Error ? error.message : 'Billing could not be loaded.');
      });
  }, [screen, activeStore.id]);

  const handleRegistrationSubmit = async () => {
    setIsSubmittingRegistration(true);
    setRegistrationStatus('');
    setVerificationUrl('');

    try {
      const result = await apiClient.joinStore(activeStore.registrationSlug, registrationForm);
      setRegistrationStatus(result.message);
      setVerificationUrl('');
    } catch (error) {
      setRegistrationStatus(error instanceof Error ? error.message : 'Registration failed.');
    } finally {
      setIsSubmittingRegistration(false);
    }
  };

  const handleVerifyLink = async () => {
    const token = verificationUrl.split('/').pop();
    if (!token) return;

    try {
      const result = await apiClient.verifyEmail(token);
      setRegistrationStatus(result.message);
    } catch (error) {
      setRegistrationStatus(error instanceof Error ? error.message : 'Verification failed.');
    }
  };

  const handleResendVerification = async () => {
    try {
      const result = await apiClient.resendVerification(registrationForm.email, activeStore.registrationSlug);
      setRegistrationStatus(result.message);
      setVerificationUrl('');
    } catch (error) {
      setRegistrationStatus(error instanceof Error ? error.message : 'Resend failed.');
    }
  };

  const handleStoreRegistrationSubmit = async () => {
    setStoreRegistrationStatus('');
    setStoreVerificationUrl('');

    try {
      const result = await apiClient.registerStore(storeRegistrationForm);
      setStoreRegistrationStatus(result.message);
      setStoreVerificationUrl(result.data.verificationUrl);
    } catch (error) {
      setStoreRegistrationStatus(error instanceof Error ? error.message : 'Store registration failed.');
    }
  };

  const handleRetryWalletJob = async (jobId: string) => {
    try {
      const result = await apiClient.retryWalletSyncJob(jobId);
      setOpsStatus(result.message);
      setWalletSyncJobs((items) => items.map((item) => item.id === jobId ? result.data : item));
    } catch (error) {
      setOpsStatus(error instanceof Error ? error.message : 'Wallet retry failed.');
    }
  };

  const handleWalletProviderSmoke = async (provider: WalletProvider) => {
    try {
      const result = await apiClient.walletProviderSmoke(provider);
      const [readinessResult, goLiveResult] = await Promise.all([
        apiClient.productionReadiness(),
        apiClient.goLiveGates()
      ]);
      setProductionReadiness(readinessResult.data);
      setProductionReadinessMeta(readinessResult.meta);
      setGoLiveGates(goLiveResult.data);
      setGoLiveMeta(goLiveResult.meta);
      setOpsStatus(`${provider} Wallet signing verified at ${result.verifiedAt}.`);
    } catch (error) {
      setOpsStatus(error instanceof Error ? error.message : 'Wallet provider smoke check failed.');
    }
  };

  const handleRequestCustomerExport = async () => {
    try {
      const result = await apiClient.requestCustomerExport({ storeId: activeStore.id }, 'csv');
      setReportStatus(result.message);
      setExportJobs((items) => [result.data, ...items]);
    } catch (error) {
      setReportStatus(error instanceof Error ? error.message : 'Export could not be queued.');
    }
  };

  const handleSendMarketingCampaign = async (campaignId: string) => {
    try {
      const result = await apiClient.sendMarketingCampaign({ storeId: activeStore.id }, campaignId);
      setMarketingStatus(`${result.message} Recipients: ${result.data.recipientCount}`);
    } catch (error) {
      setMarketingStatus(error instanceof Error ? error.message : 'Marketing campaign could not be queued.');
    }
  };

  const handlePrivacyRequest = async (type: 'data_export' | 'delete_account' | 'marketing_opt_out') => {
    try {
      const result = await apiClient.createPrivacyRequest(activeStore.registrationSlug, registrationForm.email, type);
      setPrivacyStatus(result.message);
    } catch (error) {
      setPrivacyStatus(error instanceof Error ? error.message : 'Privacy request could not be created.');
    }
  };

  const handleChangePlan = async (planId: BillingPlan['id']) => {
    try {
      const result = await apiClient.changeSubscriptionPlan({ storeId: activeStore.id }, planId);
      setBillingPlan(result.data.plan);
      setBillingSubscription(result.data.subscription);
      setBillingStatus(result.message);
    } catch (error) {
      setBillingStatus(error instanceof Error ? error.message : 'Plan could not be changed.');
    }
  };

  const handleCreateCheckout = async () => {
    if (!billingPlan) return;

    try {
      const result = await apiClient.createCheckoutSession({ storeId: activeStore.id }, billingPlan.id);
      setBillingStatus(`${result.message} ${result.data.checkoutUrl}`);
      window.location.assign(result.data.checkoutUrl);
    } catch (error) {
      setBillingStatus(error instanceof Error ? error.message : 'Checkout could not be created.');
    }
  };

  const updateSettingsField = <Key extends keyof typeof settingsForm>(key: Key, value: typeof settingsForm[Key]) => {
    setSettingsForm((current) => ({ ...current, [key]: value }));
  };

  const updateServiceSetting = (key: keyof StoreServiceSettings) => {
    setSettingsForm((current) => ({
      ...current,
      services: {
        ...current.services,
        [key]: !current.services[key]
      }
    }));
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/') || file.size > 500_000) {
      setSettingsStatus('Logo must be an image below 500 KB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => updateSettingsField('logoUrl', String(reader.result || ''));
    reader.onerror = () => setSettingsStatus('Logo could not be read.');
    reader.readAsDataURL(file);
  };

  const handleSaveStoreSettings = async () => {
    setIsSavingSettings(true);
    setSettingsStatus('');

    try {
      const result = await apiClient.updateStoreSettings({ storeId: activeStore.id }, settingsForm);
      onUpdateStore(result.data);

      if (campaign) {
        await onUpdateCampaign({
          ...campaign,
          primaryColor: settingsForm.cardBackgroundColor,
          secondaryColor: settingsForm.cardTextColor,
          cardImage: settingsForm.logoUrl || campaign.cardImage
        });
      }

      setSettingsStatus(result.message);
    } catch (error) {
      setSettingsStatus(error instanceof Error ? error.message : 'Store settings could not be saved.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  return (
    <div className="bg-[#FDFBF7] text-[#3D3D3D] min-h-screen flex w-full font-sans antialiased">
      <nav className="hidden md:flex flex-col w-[260px] h-screen sticky top-0 left-0 border-r border-[#EBE7E0] bg-[#F9F6F0] py-6 z-40 shrink-0">
        <div className="px-6 mb-6">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-full bg-[#7D8C7C] text-white flex items-center justify-center shadow-sm">
              <Building2 className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-medium text-[#2F362F] font-serif-display">TreuePass</h1>
          </div>
          <p className="text-[10px] font-semibold text-[#8E8A82] uppercase tracking-[0.2em] ml-10">
            Multi-Store SaaS
          </p>
        </div>

        <div className="px-3 mb-4">
          <select
            value={activeStore.id}
            onChange={(event) => onSelectStore(event.target.value)}
            className="w-full rounded-2xl border border-[#EBE7E0] bg-white px-3 py-2 text-xs font-semibold text-[#2F362F] outline-none focus:ring-2 focus:ring-[#7D8C7C]/20"
          >
            {stores.map((store) => (
              <option key={store.id} value={store.id}>{store.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col h-full gap-1 px-3 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = item.id === screen;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer ${
                  isActive ? 'bg-[#7D8C7C] text-white shadow-sm font-semibold' : 'text-[#5A6359] hover:bg-[#F2F0EB]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="mt-auto pt-4 border-t border-[#EBE7E0] flex flex-col gap-1">
            <button
              onClick={() => onNavigate('platform-admin')}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium transition-colors text-left cursor-pointer ${
                screen === 'platform-admin' ? 'bg-[#2C332B] text-white' : 'text-[#5A6359] hover:bg-[#F2F0EB]'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin-Konsole</span>
            </button>
          </div>
        </div>
      </nav>

      <main className="flex-1 w-full p-5 md:p-10 max-w-7xl mx-auto pb-24 md:pb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#BC6C25] font-semibold mb-1 block">
              {meta.eyebrow}
            </span>
            <h2 className="text-3xl md:text-4xl font-light text-[#2F362F] font-serif-display tracking-tight mb-1">
              {meta.title}
            </h2>
            <p className="text-xs md:text-sm text-[#8E8A82] max-w-2xl">{meta.copy}</p>
          </div>
          <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border self-start md:self-auto ${statusTone[activeStore.status]}`}>
            <span className="w-2 h-2 rounded-full bg-current"></span>
            {activeStore.status === 'active' ? 'Store aktiv' : activeStore.status === 'paused' ? 'Pausiert' : 'Gesperrt'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {moduleCards.map((card) => (
            <div key={card.label} className="bg-white p-5 rounded-[2rem] border border-[#EBE7E0] shadow-sm">
              <div className="w-10 h-10 rounded-2xl bg-[#E8EDEA] text-[#5A6359] flex items-center justify-center mb-4">
                {card.icon}
              </div>
              <h3 className="text-xl font-light text-[#2F362F] font-serif-display truncate">{card.value}</h3>
              <p className="text-xs font-semibold text-[#2F362F] mt-1">{card.label}</p>
              <p className="text-[11px] text-[#8E8A82] mt-1">{card.helper}</p>
            </div>
          ))}
        </div>

        <div className="mb-8">
          <StatusNotice
            title="Service-Status"
            text="Aktionen zeigen den aktuellen Status der geschuetzten API, Wallet-, E-Mail- und Export-Anbindung."
            tone="info"
          />
        </div>

        {screen === 'platform-admin' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="lg:col-span-2 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Stores auf der Plattform</h3>
                <p className="text-xs text-[#8E8A82]">Mandantentrennung, Status und Support-Sicht.</p>
              </div>
              <div className="divide-y divide-[#F2F0EB]">
                {stores.map((store) => (
                  <button
                    key={store.id}
                    onClick={() => onSelectStore(store.id)}
                    className="w-full p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-left hover:bg-[#FDFBF7] transition-colors"
                  >
                    <div>
                      <h4 className="font-semibold text-[#2F362F]">{store.name}</h4>
                      <p className="text-xs text-[#8E8A82]">{store.category} - {store.address}</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${statusTone[store.status]}`}>
                      {store.status}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section className="bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm p-6">
              <h3 className="text-xl font-light text-[#2F362F] font-serif-display mb-2">Store-Onboarding</h3>
              <p className="text-xs text-[#8E8A82] leading-relaxed mb-4">
                Erst nach E-Mail-Verifizierung des Owners wird der Tenant angelegt.
              </p>
              <div className="grid grid-cols-1 gap-3">
                {[
                  ['storeName', 'Store Name'],
                  ['ownerName', 'Owner Name'],
                  ['ownerEmail', 'Owner E-Mail'],
                  ['category', 'Kategorie'],
                  ['city', 'Stadt']
                ].map(([key, placeholder]) => (
                  <input
                    key={key}
                    value={storeRegistrationForm[key as keyof typeof storeRegistrationForm]}
                    onChange={(event) => setStoreRegistrationForm({ ...storeRegistrationForm, [key]: event.target.value })}
                    placeholder={placeholder}
                    className="rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm outline-none"
                  />
                ))}
                <button
                  onClick={handleStoreRegistrationSubmit}
                  className="py-3 rounded-full bg-[#7D8C7C] text-white text-xs font-semibold"
                >
                  Verifizierung anfordern
                </button>
                {storeRegistrationStatus && (
                  <StatusNotice title="Onboarding API" text={storeRegistrationStatus} tone={storeVerificationUrl ? 'ready' : 'blocked'} />
                )}
                {storeVerificationUrl && (
                  <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-4">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold mb-1">Verifizierungslink</p>
                    <p className="text-xs font-mono text-[#2F362F] break-all">{storeVerificationUrl}</p>
                  </div>
                )}
              </div>
            </section>

            <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Operational Readiness</h3>
                <p className="text-xs text-[#8E8A82]">E-Mail-Zustellung, Wallet-Queue und Audit-Spur fuer Phase 5.</p>
              </div>
              <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                <OpsPanel
                  title="E-Mail Queue"
                  rows={emailDeliveries.slice(0, 4).map((item) => ({
                    id: item.id,
                    primary: item.template,
                    secondary: item.recipientHint,
                    status: `${item.status} - ${item.attempts} Versuche`
                  }))}
                />
                <OpsPanel
                  title="Wallet Jobs"
                  rows={walletSyncJobs.slice(0, 4).map((item) => ({
                    id: item.id,
                    primary: item.reason,
                    secondary: item.customerId,
                    status: `${item.status} - ${item.attempts} Versuche`,
                    action: item.status === 'failed' ? () => handleRetryWalletJob(item.id) : undefined
                  }))}
                />
                <OpsPanel
                  title="Audit Log"
                  rows={auditLogs.slice(0, 4).map((item) => ({
                    id: item.id,
                    primary: item.action,
                    secondary: item.actorRole,
                    status: item.targetType
                  }))}
                />
              </div>
              {opsStatus && (
                <div className="px-6 pb-6">
                  <StatusNotice title="Ops API" text={opsStatus} tone="ready" />
                </div>
              )}
            </section>

            <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Phase 9 Production Readiness</h3>
                  <p className="text-xs text-[#8E8A82]">Laravel, Provider, Security und Deployment bis zum Live-Betrieb.</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#E8EDEA] text-[#5A6359] flex items-center justify-center">
                  <Rocket className="w-6 h-6" />
                </div>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                <StatusRow label="Gesamt" value={`${productionReadinessMeta?.total ?? productionReadiness.length} Workstreams`} />
                <StatusRow label="Ready" value={`${productionReadinessMeta?.ready ?? 0}`} />
                <StatusRow label="In Progress" value={`${productionReadinessMeta?.inProgress ?? 0}`} />
                <StatusRow label="Blocked" value={`${productionReadinessMeta?.blocked ?? 0}`} />
              </div>
              <div className="px-6 pb-6">
                <OpsPanel
                  title="Phase 9 Workstreams"
                  rows={productionReadiness.map((item) => ({
                    id: item.id,
                    primary: item.title,
                    secondary: `${item.area} - ${item.owner}`,
                    status: `${item.status}: ${item.nextStep}`
                  }))}
                />
              </div>
            </section>

            <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Production Environment</h3>
                <p className="text-xs text-[#8E8A82]">Pflichtkonfiguration fuer Laravel, Provider und Live-Betrieb.</p>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                <StatusRow label="Checks" value={`${productionEnvironmentMeta?.total ?? productionEnvironment.length}`} />
                <StatusRow label="Configured" value={`${productionEnvironmentMeta?.configured ?? 0}`} />
                <StatusRow label="Missing Required" value={`${productionEnvironmentMeta?.missingRequired ?? 0}`} />
                <StatusRow label="Production Ready" value={productionEnvironmentMeta?.productionReady ? 'Ja' : 'Nein'} />
              </div>
              <div className="px-6 pb-6">
                <OpsPanel
                  title="Environment Checks"
                  rows={productionEnvironment.map((item) => ({
                    id: item.id,
                    primary: item.label,
                    secondary: item.envKey,
                    status: `${item.status}: ${item.details}`
                  }))}
                />
              </div>
            </section>

            <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Wallet Provider Verification</h3>
                <p className="text-xs text-[#8E8A82]">Erstellt eine signierte Apple-Datei und einen signierten Google Save-Link, ohne Geheimnisse auszugeben.</p>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatusRow label="Gate" value={walletGate?.status || 'unknown'} />
                <StatusRow label="Apple" value={walletGate?.status === 'passed' ? 'verified' : 'pending'} />
                <StatusRow label="Google" value={walletGate?.status === 'passed' ? 'verified' : 'pending'} />
              </div>
              <div className="px-6 pb-6">
                <OpsPanel
                  title="Provider Smoke Checks"
                  rows={[
                    {
                      id: 'wallet-smoke-apple',
                      primary: 'Apple Wallet',
                      secondary: 'Signed pkpass artifact',
                      status: walletGate?.evidence || 'No verification evidence yet.',
                      action: () => handleWalletProviderSmoke('apple'),
                      actionLabel: 'Pruefen'
                    },
                    {
                      id: 'wallet-smoke-google',
                      primary: 'Google Wallet',
                      secondary: 'RS256 Save to Wallet JWT',
                      status: walletGate?.evidence || 'No verification evidence yet.',
                      action: () => handleWalletProviderSmoke('google'),
                      actionLabel: 'Pruefen'
                    }
                  ]}
                />
              </div>
            </section>

            <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Laravel Migration Dry Run</h3>
                <p className="text-xs text-[#8E8A82]">Nur ein validierter Laravel-Staging-Report kann diesen Release-Gate freigeben.</p>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                <StatusRow label="Source" value={migrationDryRunResult?.evidenceSource || 'loading'} />
                <StatusRow label="Passed" value={`${migrationDryRunResult?.passed ?? 0}`} />
                <StatusRow label="Warnings" value={`${migrationDryRunResult?.warning ?? 0}`} />
                <StatusRow label="Failed" value={`${migrationDryRunResult?.failed ?? 0}`} />
              </div>
              <div className="px-6 pb-6">
                <OpsPanel
                  title="Migration Checks"
                  rows={(migrationDryRunResult?.checks || []).map((check) => ({
                    id: check.id,
                    primary: check.label,
                    secondary: check.sourceCount === undefined ? 'staging evidence' : `${check.sourceCount} source / ${check.targetCount ?? '-'} staging`,
                    status: `${check.status}: ${check.details}`
                  }))}
                />
              </div>
            </section>

            <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Phase 10 Go-Live Control</h3>
                  <p className="text-xs text-[#8E8A82]">Release Gates, Smoke Checks und Launch-Entscheidung.</p>
                </div>
                <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${
                  goLiveMeta?.launchAllowed ? 'bg-[#E8EDEA] text-[#5A6359] border-[#7D8C7C]/30' : 'bg-red-50 text-red-700 border-red-200'
                }`}>
                  {goLiveMeta?.launchAllowed ? 'Launch erlaubt' : 'Launch blockiert'}
                </span>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                <StatusRow label="Gates" value={`${goLiveMeta?.total ?? goLiveGates.length}`} />
                <StatusRow label="Passed" value={`${goLiveMeta?.passed ?? 0}`} />
                <StatusRow label="Warnings" value={`${goLiveMeta?.warning ?? 0}`} />
                <StatusRow label="Failed" value={`${goLiveMeta?.failed ?? 0}`} />
              </div>
              <div className="px-6 pb-6">
                <OpsPanel
                  title="Go-Live Gates"
                  rows={goLiveGates.map((gate) => ({
                    id: gate.id,
                    primary: gate.title,
                    secondary: `${gate.area} - ${gate.evidence}`,
                    status: `${gate.status}: ${gate.action}`
                  }))}
                />
              </div>
            </section>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="lg:col-span-2 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
              <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Operativer Status</h3>
                <p className="text-xs text-[#8E8A82]">Aktueller Status der API-, Queue- und Audit-Anbindung.</p>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <StatusRow label="Tenant-Scope" value={`store_id = ${activeStore.id}`} />
                <StatusRow label="Registrierungslink" value={`/join/${activeStore.registrationSlug}`} />
                <StatusRow label="Transaktionen heute" value={`${transactions.length} Eintraege`} />
                <StatusRow label="Aktive Mitarbeiter" value={`${activeStaff} von ${staff.length}`} />
                <StatusRow label="Erfasste Kaeufe" value={stats.trackedPurchases.toLocaleString('de-DE')} />
                <StatusRow label="Praemien eingeloest" value={`${stats.redeemedRewards}`} />
              </div>
            </section>

            <section className="bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm p-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F2E8CF] text-[#BC6C25] flex items-center justify-center mb-4">
                {screen === 'customer-registration' ? <UserPlus className="w-6 h-6" /> : <QrCode className="w-6 h-6" />}
              </div>
              <h3 className="text-xl font-light text-[#2F362F] font-serif-display mb-2">Naechster Umsetzungsschritt</h3>
              <p className="text-xs text-[#8E8A82] leading-relaxed mb-4">
                Backend-Endpunkte muessen jede Anfrage serverseitig auf Store, Rolle und Berechtigung pruefen. Die UI ist nur die Bedienoberflaeche.
              </p>
              <button
                onClick={() => onNavigate('scanner')}
                className="w-full py-3 bg-[#7D8C7C] text-white rounded-full text-xs font-semibold hover:bg-[#6C7B6B] transition-colors"
              >
                Kassenfluss pruefen
              </button>
            </section>

            {screen === 'merchant-marketing' && (
              <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
                <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">E-Mail-Kampagnen</h3>
                </div>
                <div className="divide-y divide-[#F2F0EB]">
                  {marketingCampaigns.map((campaign) => (
                    <div key={campaign.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-[#2F362F]">{campaign.title}</h4>
                        <p className="text-xs text-[#8E8A82]">{campaign.audience}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-[#E8EDEA] text-[#5A6359] text-xs font-semibold">
                          {campaign.status}
                        </span>
                        <button
                          onClick={() => handleSendMarketingCampaign(campaign.id)}
                          className="px-3 py-1.5 rounded-full bg-[#2C332B] text-white text-[11px] font-semibold"
                        >
                          Versand pruefen
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {marketingStatus && (
                  <div className="p-6 border-t border-[#EBE7E0]">
                    <StatusNotice title="Marketing API" text={marketingStatus} tone={marketingStatus.includes('could not') || marketingStatus.includes('No ') ? 'blocked' : 'ready'} />
                  </div>
                )}
              </section>
            )}

            {screen === 'merchant-reports' && (
              <>
                <section className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <ReportCard label="Mitglieder mit Kauf" value={customers.filter((c) => c.totalVisits > 0).length} helper="Basis: registrierte Mitglieder" />
                  <ReportCard label="Wiederkehrrate" value={`${stats.returnRate}%`} helper="Aktuelle Berechnung aus Store-Daten" />
                  <ReportCard label="Nahe an Praemie" value={customers.filter((c) => c.maxStamps - c.stamps <= 2).length} helper="Maximal 2 Stempel fehlen" />
                </section>
                <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Serverseitige Reports</h3>
                      <p className="text-xs text-[#8E8A82]">Tenant-sichere Kennzahlen und Export-Jobs fuer Phase 6.</p>
                    </div>
                    <button
                      onClick={handleRequestCustomerExport}
                      className="px-5 py-3 rounded-full bg-[#7D8C7C] text-white text-xs font-semibold"
                    >
                      Kundenexport anfordern
                    </button>
                  </div>
                  <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                    <StatusRow label="Verifiziert" value={`${reportSummary?.verifiedMembers ?? verified} Mitglieder`} />
                    <StatusRow label="Marketing-Reichweite" value={`${reportSummary?.marketingReach ?? consented} Kontakte`} />
                    <StatusRow label="Wallet offen" value={`${reportSummary?.walletOpen ?? pendingWallet} Jobs`} />
                    <StatusRow label="Exportierbare Zeilen" value={`${reportSummary?.exportableRows ?? customers.length}`} />
                  </div>
                  <div className="px-6 pb-6">
                    <OpsPanel
                      title="Export Jobs"
                      rows={exportJobs.slice(0, 4).map((job) => ({
                        id: job.id,
                        primary: `${job.type}.${job.format}`,
                        secondary: `${job.rowCount} Zeilen`,
                        status: job.status
                      }))}
                    />
                  </div>
                  {reportStatus && (
                    <div className="px-6 pb-6">
                      <StatusNotice title="Reports API" text={reportStatus} tone={reportStatus.includes('queued') ? 'ready' : 'blocked'} />
                    </div>
                  )}
                </section>
              </>
            )}

            {screen === 'merchant-qr' && (
              <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#8E8A82] font-semibold mb-2">Store-QR</p>
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display mb-2">Oeffentliche Registrierung</h3>
                  <p className="text-xs text-[#8E8A82] leading-relaxed">
                    Dieser QR fuehrt nur zur Mitgliedschaftsseite dieses Stores. Er darf keine Kaufbuchung und keinen Kontozugriff ausloesen.
                  </p>
                  <button
                    onClick={() => onNavigate('customer-registration')}
                    className="mt-4 px-5 py-3 rounded-full bg-[#7D8C7C] text-white text-xs font-semibold"
                  >
                    Registrierungsseite ansehen
                  </button>
                </div>
                <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-4">
                  <StatusRow label="Stabiler Link" value={`/join/${activeStore.registrationSlug}`} />
                  <StatusRow label="Print Material" value="PDF-Generator noch offen" />
                </div>
              </section>
            )}

            {screen === 'merchant-staff' && (
              <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
                <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Rollen und Berechtigungen</h3>
                </div>
                <div className="divide-y divide-[#F2F0EB]">
                  {staff.map((member) => (
                    <div key={member.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-[#2F362F]">{member.name}</h4>
                        <p className="text-xs text-[#8E8A82]">{member.email} - {member.role}</p>
                      </div>
                      <p className="text-xs text-[#5A6359] md:text-right">{member.permissions.join(', ')}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {screen === 'merchant-settings' && (
              <>
                <section className="lg:col-span-2 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Store-Profil</h3>
                      <p className="text-xs text-[#8E8A82]">Name, Kontakt und Markenauftritt fuer diesen Store.</p>
                    </div>
                    <button
                      onClick={handleSaveStoreSettings}
                      disabled={isSavingSettings}
                      className="px-5 py-3 rounded-full bg-[#7D8C7C] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                    >
                      {isSavingSettings ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Speichern
                    </button>
                  </div>
                  <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Store Name</span>
                      <input value={settingsForm.name} onChange={(event) => updateSettingsField('name', event.target.value)} className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm text-[#2F362F] outline-none focus:border-[#7D8C7C]" />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Kategorie</span>
                      <input value={settingsForm.category} onChange={(event) => updateSettingsField('category', event.target.value)} className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm text-[#2F362F] outline-none focus:border-[#7D8C7C]" />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Kontakt E-Mail</span>
                      <input type="email" value={settingsForm.contactEmail} onChange={(event) => updateSettingsField('contactEmail', event.target.value)} className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm text-[#2F362F] outline-none focus:border-[#7D8C7C]" />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Stadt</span>
                      <input value={settingsForm.city} onChange={(event) => updateSettingsField('city', event.target.value)} className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm text-[#2F362F] outline-none focus:border-[#7D8C7C]" />
                    </label>
                    <label className="md:col-span-2 block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Adresse</span>
                      <input value={settingsForm.address} onChange={(event) => updateSettingsField('address', event.target.value)} className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm text-[#2F362F] outline-none focus:border-[#7D8C7C]" />
                    </label>
                    <label className="md:col-span-2 block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Website</span>
                      <input value={settingsForm.website} onChange={(event) => updateSettingsField('website', event.target.value)} className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm text-[#2F362F] outline-none focus:border-[#7D8C7C]" />
                    </label>
                  </div>
                </section>

                <section className="bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                    <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Kundenkarte</h3>
                    <p className="text-xs text-[#8E8A82]">Logo und Farben fuer die Kundenansicht.</p>
                  </div>
                  <div className="p-6 space-y-5">
                    <div className="rounded-[2rem] p-5 text-white shadow-sm" style={{ backgroundColor: settingsForm.cardBackgroundColor, color: settingsForm.cardTextColor }}>
                      <div className="flex items-center gap-3">
                        <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-white/20">
                          {settingsForm.logoUrl ? <img src={settingsForm.logoUrl} alt="Store Logo" className="h-full w-full object-cover" /> : <Image className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-[0.18em] opacity-80">Treuekarte</p>
                          <h4 className="truncate text-xl font-light font-serif-display">{settingsForm.name || activeStore.name}</h4>
                        </div>
                      </div>
                      <p className="mt-6 text-sm font-semibold">{campaign?.reward || 'Praemie nach voller Karte'}</p>
                    </div>

                    <label className="block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Logo hochladen</span>
                      <input type="file" accept="image/*" onChange={handleLogoUpload} className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-xs text-[#5A6359] file:mr-3 file:rounded-full file:border-0 file:bg-[#E8EDEA] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#2F362F]" />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Logo URL</span>
                      <input
                        value={settingsForm.logoUrl}
                        onChange={(event) => updateSettingsField('logoUrl', event.target.value)}
                        placeholder="https://example.com/logo.png"
                        className="w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm text-[#2F362F] outline-none focus:border-[#7D8C7C]"
                      />
                    </label>
                    {settingsForm.logoUrl && (
                      <button
                        onClick={() => updateSettingsField('logoUrl', '')}
                        className="w-full rounded-full border border-[#EBE7E0] bg-white px-4 py-2 text-xs font-semibold text-[#5A6359]"
                      >
                        Logo entfernen
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Store Farbe</span>
                        <input type="color" value={settingsForm.brandColor} onChange={(event) => updateSettingsField('brandColor', event.target.value)} className="h-11 w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] p-1" />
                      </label>
                      <label className="block">
                        <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Kartenfarbe</span>
                        <input type="color" value={settingsForm.cardBackgroundColor} onChange={(event) => updateSettingsField('cardBackgroundColor', event.target.value)} className="h-11 w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] p-1" />
                      </label>
                      <label className="block">
                        <span className="mb-2 block text-xs font-semibold text-[#5A6359]">Textfarbe</span>
                        <input type="color" value={settingsForm.cardTextColor} onChange={(event) => updateSettingsField('cardTextColor', event.target.value)} className="h-11 w-full rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] p-1" />
                      </label>
                      <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-3">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold">Palette</p>
                        <div className="mt-2 flex gap-2">
                          {[settingsForm.brandColor, settingsForm.cardBackgroundColor, settingsForm.cardTextColor].map((color) => (
                            <button key={color} type="button" title={color} className="h-7 w-7 rounded-full border border-white shadow-sm" style={{ backgroundColor: color }} />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {['#7D8C7C', '#BC6C25', '#2C332B', '#155EEF'].map((color) => (
                        <button key={color} onClick={() => updateSettingsField('cardBackgroundColor', color)} className="h-10 rounded-2xl border border-[#EBE7E0] shadow-sm" style={{ backgroundColor: color }} title={color} />
                      ))}
                    </div>
                  </div>
                </section>

                <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60">
                    <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Services</h3>
                    <p className="text-xs text-[#8E8A82]">Aktiviere oder pausiere Funktionen fuer diesen Store.</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 p-6">
                    {[
                      ['customerRegistration', 'Registrierung', 'Oeffentliche Kundenseite'],
                      ['emailMarketing', 'Marketing', 'E-Mail-Kampagnen'],
                      ['walletPasses', 'Wallet', 'Apple und Google Wallet'],
                      ['customerExports', 'Exports', 'Kunden CSV Export'],
                      ['privacyRequests', 'Datenschutz', 'DSGVO Anfragen']
                    ].map(([key, title, helper]) => {
                      const enabled = settingsForm.services[key as keyof StoreServiceSettings];
                      return (
                        <button
                          key={key}
                          onClick={() => updateServiceSetting(key as keyof StoreServiceSettings)}
                          className={`rounded-2xl border p-4 text-left transition ${
                            enabled ? 'border-[#7D8C7C]/40 bg-[#E8EDEA] text-[#2F362F]' : 'border-[#EBE7E0] bg-[#F9F6F0] text-[#8E8A82]'
                          }`}
                        >
                          <span className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white">
                            {key === 'emailMarketing' ? <Mail className="w-4 h-4" /> : key === 'walletPasses' ? <Smartphone className="w-4 h-4" /> : key === 'customerExports' ? <BarChart3 className="w-4 h-4" /> : key === 'privacyRequests' ? <ShieldCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                          </span>
                          <p className="text-sm font-semibold">{title}</p>
                          <p className="mt-1 text-[11px] opacity-75">{helper}</p>
                          <p className="mt-3 text-[11px] font-semibold">{enabled ? 'Aktiv' : 'Pausiert'}</p>
                        </button>
                      );
                    })}
                  </div>
                  {settingsStatus && (
                    <div className="px-6 pb-6">
                      <StatusNotice title="Einstellungen" text={settingsStatus} tone={settingsStatus.includes('saved') || settingsStatus.includes('gespeichert') ? 'ready' : 'blocked'} />
                    </div>
                  )}
                </section>

                <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-[#EBE7E0] bg-[#F9F6F0]/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-light text-[#2F362F] font-serif-display">Billing & Plan</h3>
                      <p className="text-xs text-[#8E8A82]">Subscription, Usage Limits und Rechnungen fuer Phase 8.</p>
                    </div>
                    <button
                      onClick={handleCreateCheckout}
                      className="px-5 py-3 rounded-full bg-[#2C332B] text-white text-xs font-semibold"
                    >
                      Checkout oeffnen
                    </button>
                  </div>
                  <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-4">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold mb-2">Aktueller Plan</p>
                      <h4 className="text-2xl font-light text-[#2F362F] font-serif-display">{billingPlan?.name || 'Loading'}</h4>
                      <p className="text-xs text-[#5A6359] mt-1">
                        {billingPlan ? `${(billingPlan.monthlyPriceCents / 100).toFixed(2)} ${billingPlan.currency} / Monat` : 'Wird geladen'}
                      </p>
                      <p className="text-xs text-[#8E8A82] mt-2">{billingSubscription?.status || 'unknown'} bis {billingSubscription?.currentPeriodEnd || '-'}</p>
                    </div>
                    <StatusRow label="Mitglieder" value={`${billingUsage?.membersUsed ?? customers.length} / ${billingUsage?.membersLimit ?? '-'}`} />
                    <StatusRow label="Marketing E-Mails" value={`${billingUsage?.monthlyMarketingEmailsUsed ?? 0} / ${billingUsage?.monthlyMarketingEmailsLimit ?? '-'}`} />
                  </div>
                  <div className="px-6 pb-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <OpsPanel
                      title="Plan wechseln"
                      rows={billingPlans.map((plan) => ({
                        id: plan.id,
                        primary: `${plan.name} - ${(plan.monthlyPriceCents / 100).toFixed(2)} ${plan.currency}`,
                        secondary: `${plan.limits.members} Mitglieder, ${plan.limits.staff} Staff`,
                        status: plan.features.exports ? 'Exports enthalten' : 'Basisplan',
                        action: billingPlan?.id === plan.id ? undefined : () => handleChangePlan(plan.id),
                        actionLabel: 'Waehlen'
                      }))}
                    />
                    <OpsPanel
                      title="Rechnungen"
                      rows={billingInvoices.map((invoice) => ({
                        id: invoice.id,
                        primary: invoice.number,
                        secondary: `${(invoice.amountDueCents / 100).toFixed(2)} ${invoice.currency}`,
                        status: invoice.status
                      }))}
                    />
                  </div>
                  {billingStatus && (
                    <div className="px-6 pb-6">
                      <StatusNotice title="Billing API" text={billingStatus} tone={billingStatus.includes('could not') ? 'blocked' : 'ready'} />
                    </div>
                  )}
                </section>
              </>
            )}

            {screen === 'customer-registration' && (
              <section className="lg:col-span-3 bg-white rounded-[2.5rem] border border-[#EBE7E0] shadow-sm p-6">
                <div className="max-w-xl">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#8E8A82] font-semibold mb-2">Join Flow</p>
                  <h3 className="text-xl font-light text-[#2F362F] font-serif-display mb-2">Registrierung bei {activeStore.name}</h3>
                  <p className="text-xs text-[#8E8A82] leading-relaxed">
                    Dieser Flow nutzt den oeffentlichen Store-Slug und erzeugt eine ausstehende E-Mail-Verifizierung.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    <input
                      value={registrationForm.name}
                      onChange={(event) => setRegistrationForm({ ...registrationForm, name: event.target.value })}
                      className="rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm outline-none"
                      placeholder="Name"
                    />
                    <input
                      value={registrationForm.email}
                      onChange={(event) => setRegistrationForm({ ...registrationForm, email: event.target.value })}
                      className="rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm outline-none"
                      placeholder="E-Mail"
                    />
                    <input
                      value={registrationForm.phone}
                      onChange={(event) => setRegistrationForm({ ...registrationForm, phone: event.target.value })}
                      className="sm:col-span-2 rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 py-3 text-sm outline-none"
                      placeholder="Telefon optional"
                    />
                    <label className="sm:col-span-2 flex items-start gap-2 text-xs text-[#5A6359]">
                      <input
                        type="checkbox"
                        checked={registrationForm.marketingConsent}
                        onChange={(event) => setRegistrationForm({ ...registrationForm, marketingConsent: event.target.checked })}
                        className="mt-0.5"
                      />
                      Marketing-Einwilligung freiwillig erteilen
                    </label>
                    <button
                      onClick={handleRegistrationSubmit}
                      disabled={isSubmittingRegistration}
                      className="sm:col-span-2 py-3 bg-[#7D8C7C] disabled:opacity-60 text-white rounded-full text-xs font-semibold"
                    >
                      {isSubmittingRegistration ? 'Registrierung wird geprueft...' : 'Verifizierungslink anfordern'}
                    </button>
                  </div>
                  {registrationStatus && (
                    <div className="mt-4">
                      <StatusNotice title="API-Antwort" text={registrationStatus} tone={verificationUrl ? 'ready' : 'blocked'} />
                    </div>
                  )}
                  {verificationUrl && (
                    <div className="mt-4 rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-4">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold mb-1">Verification link</p>
                      <p className="text-xs font-mono text-[#2F362F] break-all">{verificationUrl}</p>
                      <button
                        onClick={handleVerifyLink}
                        className="mt-3 px-4 py-2 rounded-full bg-[#2C332B] text-white text-xs font-semibold"
                      >
                        Link verifizieren
                      </button>
                      <button
                        onClick={handleResendVerification}
                        className="mt-3 ml-2 px-4 py-2 rounded-full bg-white border border-[#EBE7E0] text-[#2F362F] text-xs font-semibold"
                      >
                        Link erneut senden
                      </button>
                    </div>
                  )}
                  <div className="mt-4 rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-4">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold mb-2">Privacy Requests</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handlePrivacyRequest('data_export')}
                        className="px-3 py-2 rounded-full bg-white border border-[#EBE7E0] text-[#2F362F] text-[11px] font-semibold"
                      >
                        Datenexport
                      </button>
                      <button
                        onClick={() => handlePrivacyRequest('marketing_opt_out')}
                        className="px-3 py-2 rounded-full bg-white border border-[#EBE7E0] text-[#2F362F] text-[11px] font-semibold"
                      >
                        Marketing Opt-out
                      </button>
                      <button
                        onClick={() => handlePrivacyRequest('delete_account')}
                        className="px-3 py-2 rounded-full bg-white border border-[#EBE7E0] text-[#2F362F] text-[11px] font-semibold"
                      >
                        Konto loeschen
                      </button>
                    </div>
                    {privacyStatus && (
                      <div className="mt-3">
                        <StatusNotice title="Privacy API" text={privacyStatus} tone={privacyStatus.includes('received') ? 'ready' : 'blocked'} />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        <nav className="md:hidden fixed bottom-0 left-0 w-full flex justify-around items-center h-16 px-3 bg-[#FDFBF7] border-t border-[#EBE7E0] z-50 shadow-lg">
          {navItems.slice(0, 4).map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center px-3 py-1 rounded-2xl text-[10px] ${
                item.id === screen ? 'bg-[#7D8C7C] text-white' : 'text-[#8E8A82]'
              }`}
            >
              {item.icon}
              <span className="mt-0.5">{item.label.split(' ')[0]}</span>
            </button>
          ))}
        </nav>
      </main>
    </div>
  );
};

const StatusRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-4">
    <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold mb-1">{label}</p>
    <p className="text-sm font-semibold text-[#2F362F] break-words">{value}</p>
  </div>
);

const ReportCard: React.FC<{ label: string; value: string | number; helper: string }> = ({ label, value, helper }) => (
  <div className="bg-white rounded-[2rem] border border-[#EBE7E0] shadow-sm p-6">
    <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold mb-2">{label}</p>
    <h3 className="text-3xl font-light text-[#2F362F] font-serif-display">{value}</h3>
    <p className="text-xs text-[#8E8A82] mt-2">{helper}</p>
  </div>
);

type OpsRow = {
  id: string;
  primary: string;
  secondary: string;
  status: string;
  action?: () => void;
  actionLabel?: string;
};

const OpsPanel: React.FC<{ title: string; rows: OpsRow[] }> = ({ title, rows }) => (
  <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] overflow-hidden">
    <div className="px-4 py-3 border-b border-[#EBE7E0]">
      <h4 className="text-sm font-semibold text-[#2F362F]">{title}</h4>
    </div>
    <div className="divide-y divide-[#EBE7E0]">
      {rows.length === 0 ? (
        <p className="p-4 text-xs text-[#8E8A82]">Keine Eintraege</p>
      ) : rows.map((row) => (
        <div key={row.id} className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#2F362F] truncate">{row.primary}</p>
            <p className="text-[11px] text-[#8E8A82] truncate">{row.secondary}</p>
            <p className="text-[11px] text-[#5A6359] mt-1">{row.status}</p>
          </div>
          {row.action && (
            <button
              onClick={row.action}
              className="shrink-0 px-3 py-1.5 rounded-full bg-white border border-[#EBE7E0] text-[11px] font-semibold text-[#2F362F]"
            >
              {row.actionLabel || 'Retry'}
            </button>
          )}
        </div>
      ))}
    </div>
  </div>
);
