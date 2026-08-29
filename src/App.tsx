import React, { useCallback, useEffect, useState } from 'react';
import {
  ActiveScreen,
  AuthenticatedUser,
  CampaignConfig,
  Customer,
  MarketingCampaign,
  MetricStats,
  StaffMember,
  Store,
  Transaction
} from './types';
import { EMPTY_STATS } from './data/initialData';
import { apiClient, AuthSessionPayload, FirstRunSetupPayload, getSessionToken, setSessionToken, SetupStatus } from './lib/apiClient';
import { ScreenSwitcher } from './components/Navigation/ScreenSwitcher';
import { CustomerPassScreen } from './components/CustomerPass/CustomerPassScreen';
import { CustomerPortalScreen } from './components/CustomerPass/CustomerPortalScreen';
import { ScannerScreen } from './components/Scanner/ScannerScreen';
import { MerchantOverviewScreen } from './components/Merchant/MerchantOverviewScreen';
import { CampaignBuilderScreen } from './components/Merchant/CampaignBuilderScreen';
import { CustomersScreen } from './components/Merchant/CustomersScreen';
import { TransactionsScreen } from './components/Merchant/TransactionsScreen';
import { SaasModuleScreen } from './components/SaaS/SaasModuleScreen';
import { LiveSetupScreen } from './components/Setup/LiveSetupScreen';
import { PortalLoginScreen } from './components/Auth/PortalLoginScreen';
import { PublicRegistrationScreen } from './components/Public/PublicRegistrationScreen';
import { VerificationScreen } from './components/Public/VerificationScreen';
import { PlatformAdminScreen } from './components/Admin/PlatformAdminScreen';
import { StoreRegistrationScreen } from './components/Public/StoreRegistrationScreen';

const SAAS_MODULE_SCREENS: ActiveScreen[] = [
  'merchant-marketing',
  'merchant-reports',
  'merchant-qr',
  'merchant-staff',
  'merchant-settings'
];

type SessionState = {
  user: AuthenticatedUser;
  tenant?: Store;
  permissions: string[];
};

const blankSetupStatus: SetupStatus = {
  initialized: false,
  setupTokenConfigured: false,
  accountsReady: false,
  smtpConfigured: false
};

const LoadingScreen = () => (
  <main className="min-h-screen bg-slate-950 text-white grid place-items-center p-6">
    <div className="text-sm font-medium">TreuePass wird geladen...</div>
  </main>
);

const EmptyCustomerState = ({ onNavigate }: { onNavigate: (screen: ActiveScreen) => void }) => (
  <div className="w-full max-w-xl mx-auto mt-16 bg-white border border-slate-200 p-8 text-center shadow-sm">
    <h2 className="text-xl font-semibold text-slate-900">Noch keine Mitglieder</h2>
    <p className="mt-2 text-sm text-slate-600">Der Store hat noch keine verifizierten Kundenkarten.</p>
    <button onClick={() => onNavigate('merchant-qr')} className="mt-5 h-10 px-4 bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800">Registrierungslink</button>
  </div>
);

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('merchant-overview');
  const [stores, setStores] = useState<Store[]>([]);
  const [activeStoreId, setActiveStoreId] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignConfig[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<MetricStats>(EMPTY_STATS);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [marketingCampaigns, setMarketingCampaigns] = useState<MarketingCampaign[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isSimulatedMobile, setIsSimulatedMobile] = useState(true);
  const [setupStatus, setSetupStatus] = useState<SetupStatus>();
  const [isCheckingSetup, setIsCheckingSetup] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [session, setSession] = useState<SessionState>();
  const [location, setLocation] = useState(() => `${window.location.pathname}${window.location.search}`);

  const navigate = useCallback((path: string) => {
    const next = path.startsWith('/') ? path : `/${path}`;
    window.history.pushState({}, '', next);
    setLocation(`${window.location.pathname}${window.location.search}`);
  }, []);

  useEffect(() => {
    const onPopState = () => setLocation(`${window.location.pathname}${window.location.search}`);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshSetupState = useCallback(async () => {
    const response = await apiClient.setupStatus();
    setSetupStatus(response.data);
    return response.data;
  }, []);

  const readCurrentSession = useCallback(async () => {
    const profile = await apiClient.me();
    if (!profile.user) throw new Error('Die Sitzung ist nicht mehr gueltig.');
    const nextSession = { user: profile.user, tenant: profile.tenant, permissions: profile.permissions };
    setSession(nextSession);
    return nextSession;
  }, []);

  useEffect(() => {
    const initialize = async () => {
      try {
        const status = await refreshSetupState();
        if (status.initialized && status.accountsReady && getSessionToken()) {
          await readCurrentSession();
        }
      } catch (error) {
        setSessionToken('');
        setLoadError(error instanceof Error ? error.message : 'Der Startstatus konnte nicht geladen werden.');
      } finally {
        setIsCheckingSetup(false);
      }
    };
    void initialize();
  }, [readCurrentSession, refreshSetupState]);

  useEffect(() => {
    if (session?.user.role !== 'merchant-owner' && session?.user.role !== 'merchant-staff') return;
    const tenant = session.tenant;
    if (!tenant) return;
    setStores([tenant]);
    setActiveStoreId(tenant.id);
  }, [session]);

  const loadStoreData = useCallback(async (storeId: string) => {
    const options = { storeId };
    const isOwner = session?.user.role === 'merchant-owner';
    const [dashboard, customerList, currentCampaign] = await Promise.all([
      apiClient.dashboard(options),
      apiClient.customers(options),
      apiClient.currentCampaign(options)
    ]);
    setCustomers(customerList.data);
    setStats(dashboard.stats);
    setCampaigns([currentCampaign.data]);
    setTransactions(dashboard.recentTransactions);
    setSelectedCustomerId((current) => customerList.data.some((customer) => customer.id === current) ? current : customerList.data[0]?.id || '');

    if (isOwner) {
      const [transactionList, staffList, marketingList] = await Promise.all([
        apiClient.transactions(options),
        apiClient.staff(options),
        apiClient.marketingCampaigns(options)
      ]);
      setTransactions(transactionList.data);
      setStaff(staffList.data);
      setMarketingCampaigns(marketingList.data);
    } else {
      setStaff([]);
      setMarketingCampaigns([]);
    }
  }, [session?.user.role]);

  useEffect(() => {
    if (!activeStoreId || (session?.user.role !== 'merchant-owner' && session?.user.role !== 'merchant-staff')) return;
    void loadStoreData(activeStoreId).catch((error) => setLoadError(error instanceof Error ? error.message : 'Store-Daten konnten nicht geladen werden.'));
  }, [activeStoreId, loadStoreData, session?.user.role]);

  const establishSession = async (authentication: AuthSessionPayload) => {
    setSessionToken(authentication.token);
    return readCurrentSession();
  };

  const handleSetup = async (payload: FirstRunSetupPayload, setupToken: string) => {
    setIsWorking(true);
    setLoadError('');
    try {
      const result = await apiClient.firstRunSetup(payload, setupToken);
      await establishSession(result.data.authentication);
      await refreshSetupState();
      navigate('/merchant');
    } catch (error) {
      setSessionToken('');
      setLoadError(error instanceof Error ? error.message : 'Die Ersteinrichtung konnte nicht abgeschlossen werden.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleLogin = async (portal: 'platform' | 'merchant' | 'customer', email: string, password: string, storeSlug?: string) => {
    setIsWorking(true);
    setLoadError('');
    try {
      const result = await apiClient.login(portal, email, password, storeSlug);
      const established = await establishSession(result.data);
      navigate(established.user.role === 'platform-admin' ? '/admin' : established.user.role === 'customer' ? '/customer' : '/merchant');
    } catch (error) {
      setSessionToken('');
      setLoadError(error instanceof Error ? error.message : 'Anmeldung fehlgeschlagen.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (getSessionToken()) await apiClient.logout();
    } catch {
      // The local session must still be cleared if the host has already expired it.
    } finally {
      setSessionToken('');
      setSession(undefined);
      setStores([]);
      setActiveStoreId('');
      setCustomers([]);
      navigate('/');
    }
  };

  const activeStore = stores.find((store) => store.id === activeStoreId);
  const storeCustomers = customers.filter((customer) => customer.storeId === activeStore?.id);
  const storeTransactions = transactions.filter((transaction) => transaction.storeId === activeStore?.id);
  const storeStaff = staff.filter((member) => member.storeId === activeStore?.id);
  const storeMarketingCampaigns = marketingCampaigns.filter((item) => item.storeId === activeStore?.id);
  const campaign = campaigns.find((item) => item.storeId === activeStore?.id);
  const activeCustomer = storeCustomers.find((customer) => customer.id === selectedCustomerId) || storeCustomers[0];

  const handleUpdateCustomer = (updatedCustomer: Customer) => {
    setCustomers((current) => current.map((customer) => customer.id === updatedCustomer.id ? updatedCustomer : customer));
  };

  const handleUpdateStore = (updatedStore: Store) => {
    setStores((current) => current.map((store) => store.id === updatedStore.id ? updatedStore : store));
    setSession((current) => current && current.tenant?.id === updatedStore.id ? { ...current, tenant: updatedStore } : current);
  };

  const handleUpdateCampaign = async (updatedCampaign: CampaignConfig) => {
    if (!activeStore) return;
    try {
      const response = await apiClient.updateCurrentCampaign({ storeId: activeStore.id }, updatedCampaign);
      setCampaigns([response.data]);
      setCustomers((current) => current.map((customer) => customer.storeId === activeStore.id
        ? { ...customer, maxStamps: response.data.totalStamps, rewardName: response.data.reward }
        : customer));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Die Kampagne konnte nicht gespeichert werden.');
    }
  };

  const handleAddStamp = async (customerId: string) => {
    if (!activeStore) return;
    const customer = storeCustomers.find((item) => item.id === customerId);
    if (!customer) return;
    await apiClient.recordPurchase({ storeId: activeStore.id }, customer.code, 1);
    await loadStoreData(activeStore.id);
  };

  const selectMerchantScreen = (screen: ActiveScreen) => {
    if (screen === 'customer-registration' && activeStore) {
      navigate(`/join/${activeStore.registrationSlug}`);
      return;
    }
    setActiveScreen(screen);
  };

  const pathname = location.split('?')[0] || '/';
  const query = new URLSearchParams(location.split('?')[1] || '');
  const joinSlug = pathname.match(/^\/join\/([^/]+)$/)?.[1];
  const verifyToken = pathname.match(/^\/verify\/([^/]+)$/)?.[1];

  if (isCheckingSetup) return <LoadingScreen />;

  if (!setupStatus || !setupStatus.initialized || !setupStatus.accountsReady) {
    return <LiveSetupScreen status={setupStatus || blankSetupStatus} busy={isWorking} error={loadError} onSetup={handleSetup} />;
  }

  if (joinSlug) return <PublicRegistrationScreen slug={decodeURIComponent(joinSlug)} onNavigate={navigate} />;
  if (verifyToken) return <VerificationScreen token={decodeURIComponent(verifyToken)} onNavigate={navigate} />;
  if (pathname === '/register-store') return <StoreRegistrationScreen onNavigate={navigate} />;

  if (!session) {
    if (pathname === '/admin/login') return <PortalLoginScreen portal="platform" busy={isWorking} error={loadError} onSubmit={(email, password) => handleLogin('platform', email, password)} onNavigate={navigate} />;
    if (pathname === '/customer/login') return <PortalLoginScreen portal="customer" allowPortalSwitch busy={isWorking} error={loadError} onSubmit={(email, password, storeSlug, portal) => handleLogin(portal, email, password, storeSlug || query.get('store') || undefined)} onNavigate={navigate} />;
    if (pathname === '/merchant/login') return <PortalLoginScreen portal="merchant" allowPortalSwitch busy={isWorking} error={loadError} onSubmit={(email, password, storeSlug, portal) => handleLogin(portal, email, password, storeSlug || query.get('store') || undefined)} onNavigate={navigate} />;
    return <PortalLoginScreen portal="customer" allowPortalSwitch busy={isWorking} error={loadError} onSubmit={(email, password, storeSlug, portal) => handleLogin(portal, email, password, storeSlug || query.get('store') || undefined)} onNavigate={navigate} />;
  }

  if (session.user.role === 'platform-admin') {
    return <PlatformAdminScreen user={session.user} onLogout={handleLogout} onNavigate={navigate} />;
  }

  if (session.user.role === 'customer') {
    return <CustomerPortalScreen user={session.user} tenant={session.tenant} onLogout={() => void handleLogout()} />;
  }

  if (!activeStore) return <LoadingScreen />;
  const customerFlowAvailable = Boolean(activeCustomer && campaign);
  const merchantRole = session.user.role;

  return (
    <div className="min-h-screen bg-[#121c2a] flex flex-col w-full text-[#121c2a] selection:bg-blue-100 font-sans">
      <ScreenSwitcher
        activeScreen={activeScreen}
        onSelectScreen={selectMerchantScreen}
        isSimulatedMobile={isSimulatedMobile}
        setIsSimulatedMobile={setIsSimulatedMobile}
        stores={stores}
        activeStoreId={activeStoreId}
        onSelectStore={setActiveStoreId}
        role={merchantRole}
        onLogout={() => void handleLogout()}
      />

      {loadError && <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-center text-sm text-red-800">{loadError}</div>}

      <div className="flex-1 flex flex-col justify-start items-center w-full min-h-0 bg-[#f8f9ff]">
        {activeScreen === 'customer-pass' && (customerFlowAvailable ? (
          <div className={`w-full flex justify-center ${isSimulatedMobile ? 'py-0 md:py-6 bg-slate-900/10' : ''}`}>
            <div className={`w-full ${isSimulatedMobile ? 'max-w-[430px] shadow-2xl rounded-none md:rounded-[36px] overflow-hidden border-0 md:border-8 md:border-slate-800' : ''}`}>
              <CustomerPassScreen customer={activeCustomer!} campaign={campaign!} store={activeStore} onUpdateCustomer={handleUpdateCustomer} onNavigate={selectMerchantScreen} />
            </div>
          </div>
        ) : <EmptyCustomerState onNavigate={selectMerchantScreen} />)}

        {activeScreen === 'scanner' && (customerFlowAvailable ? (
          <div className={`w-full flex justify-center ${isSimulatedMobile ? 'py-0 md:py-6 bg-slate-900/10' : ''}`}>
            <div className={`w-full ${isSimulatedMobile ? 'max-w-[430px] h-screen max-h-[890px] shadow-2xl rounded-none md:rounded-[36px] overflow-hidden border-0 md:border-8 md:border-slate-800' : 'h-screen'}`}>
              <ScannerScreen customers={storeCustomers} activeCustomer={activeCustomer} onAddStampToCustomer={handleAddStamp} onNavigate={selectMerchantScreen} />
            </div>
          </div>
        ) : <EmptyCustomerState onNavigate={selectMerchantScreen} />)}

        {activeScreen === 'merchant-overview' && <MerchantOverviewScreen stats={stats} transactions={storeTransactions} customers={storeCustomers} activeScreen={activeScreen} onNavigate={selectMerchantScreen} />}
        {activeScreen === 'merchant-campaign' && merchantRole === 'merchant-owner' && campaign && <CampaignBuilderScreen campaign={campaign} activeScreen={activeScreen} onUpdateCampaign={handleUpdateCampaign} onNavigate={selectMerchantScreen} />}
        {activeScreen === 'merchant-customers' && <CustomersScreen customers={storeCustomers} activeScreen={activeScreen} onSelectCustomer={(customer) => setSelectedCustomerId(customer.id)} onAddStamp={(customer) => void handleAddStamp(customer.id)} onNavigate={selectMerchantScreen} />}
        {activeScreen === 'merchant-transactions' && merchantRole === 'merchant-owner' && <TransactionsScreen transactions={storeTransactions} onNavigate={selectMerchantScreen} />}

        {merchantRole === 'merchant-owner' && SAAS_MODULE_SCREENS.includes(activeScreen) && (
          <SaasModuleScreen
            screen={activeScreen}
            stores={stores}
            activeStore={activeStore}
            customers={storeCustomers}
            transactions={storeTransactions}
            stats={stats}
            staff={storeStaff}
            marketingCampaigns={storeMarketingCampaigns}
            campaign={campaign}
            onUpdateCampaign={handleUpdateCampaign}
            onUpdateStore={handleUpdateStore}
            onNavigate={selectMerchantScreen}
            onSelectStore={setActiveStoreId}
          />
        )}
      </div>
    </div>
  );
}
