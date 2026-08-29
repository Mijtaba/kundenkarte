import React, { useEffect, useState } from 'react';
import { CircleAlert, LoaderCircle } from 'lucide-react';
import { AuthenticatedUser, CampaignConfig, Customer, Store } from '../../types';
import { apiClient } from '../../lib/apiClient';
import { CustomerPassScreen } from './CustomerPassScreen';

type Props = {
  user: AuthenticatedUser;
  tenant?: Store;
  onLogout: () => void;
};

export const CustomerPortalScreen: React.FC<Props> = ({ user, tenant, onLogout }) => {
  const [customer, setCustomer] = useState<Customer>();
  const [campaign, setCampaign] = useState<CampaignConfig>();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user.customerId || !tenant) {
      setError('Die Kundenmitgliedschaft ist nicht vollstaendig eingerichtet.');
      return;
    }
    Promise.all([
      apiClient.customerPass({ storeId: tenant.id }, user.customerId),
      apiClient.publicStore(tenant.registrationSlug)
    ])
      .then(([passResult, storeResult]) => {
        setCustomer(passResult.data.customer);
        setCampaign(storeResult.data.campaign);
        setError('');
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Die Kundenkarte konnte nicht geladen werden.'));
  }, [tenant, user.customerId]);

  if (error) {
    return <main className="min-h-screen bg-slate-950 grid place-items-center p-5"><section className="w-full max-w-md rounded-lg bg-white p-6 text-center"><CircleAlert className="mx-auto h-9 w-9 text-red-600" /><h1 className="mt-4 text-lg font-semibold">Kundenkarte nicht verfuegbar</h1><p className="mt-2 text-sm text-slate-600">{error}</p><button onClick={onLogout} className="mt-5 h-10 w-full bg-blue-700 text-sm font-semibold text-white">Abmelden</button></section></main>;
  }

  if (!customer || !campaign) {
    return <main className="min-h-screen bg-slate-950 text-white grid place-items-center"><LoaderCircle className="h-6 w-6 animate-spin" /></main>;
  }

  return <CustomerPassScreen customer={customer} campaign={campaign} store={tenant} onUpdateCustomer={() => undefined} onNavigate={() => undefined} customerPortal onLogout={onLogout} />;
};
