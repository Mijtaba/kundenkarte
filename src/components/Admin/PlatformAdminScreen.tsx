import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { Building2, CircleAlert, LogOut, Mail, RefreshCw, Send, ShieldCheck, WalletCards } from 'lucide-react';
import { AuthenticatedUser, EmailDelivery, GoLiveGate, ProductionEnvironmentCheck, ProductionReadinessItem, Store, WalletProvider } from '../../types';
import { apiClient } from '../../lib/apiClient';

type Props = {
  user: AuthenticatedUser;
  onLogout: () => Promise<void>;
  onNavigate: (path: string) => void;
};

type EmailConfiguration = {
  configured: boolean;
  provider?: 'smtp';
  host?: string;
  port?: number;
  secure?: boolean;
  fromEmail?: string;
  fromName?: string;
  requiredKeys: string[];
};

const statusClass = (status: string) => status === 'configured' || status === 'ready' || status === 'passed' || status === 'sent'
  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
  : status === 'failed' || status === 'blocked' || status === 'missing'
    ? 'text-red-700 bg-red-50 border-red-200'
    : 'text-amber-700 bg-amber-50 border-amber-200';

export const PlatformAdminScreen: React.FC<Props> = ({ user, onLogout, onNavigate }) => {
  const [stores, setStores] = useState<Store[]>([]);
  const [emailConfig, setEmailConfig] = useState<EmailConfiguration>();
  const [deliveries, setDeliveries] = useState<EmailDelivery[]>([]);
  const [readiness, setReadiness] = useState<ProductionReadinessItem[]>([]);
  const [environment, setEnvironment] = useState<ProductionEnvironmentCheck[]>([]);
  const [gates, setGates] = useState<GoLiveGate[]>([]);
  const [recipient, setRecipient] = useState(user.email);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [storeResult, configResult, deliveryResult, readinessResult, environmentResult, gateResult] = await Promise.all([
        apiClient.stores(),
        apiClient.emailConfiguration(),
        apiClient.emailDeliveries(),
        apiClient.productionReadiness(),
        apiClient.productionEnvironment(),
        apiClient.goLiveGates()
      ]);
      setStores(storeResult.data);
      setEmailConfig(configResult.data);
      setDeliveries(deliveryResult.data.slice(0, 8));
      setReadiness(readinessResult.data);
      setEnvironment(environmentResult.data);
      setGates(gateResult.data);
      setStatus('');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Platform-Daten konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const sendTest = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      const result = await apiClient.sendTestEmail(recipient);
      setStatus(result.message);
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'SMTP-Test fehlgeschlagen.');
    } finally {
      setSending(false);
    }
  };

  const walletSmoke = async (provider: WalletProvider) => {
    try {
      const result = await apiClient.walletProviderSmoke(provider);
      setStatus(`${provider === 'apple' ? 'Apple' : 'Google'} Wallet geprüft: ${result.verifiedAt}`);
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Wallet-Test fehlgeschlagen.');
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-md bg-blue-700 text-white"><ShieldCheck className="w-5 h-5" /></div><div><h1 className="font-semibold">TreuePass Platform</h1><p className="text-xs text-slate-500">{user.name}</p></div></div>
          <div className="flex items-center gap-2">
            <button onClick={() => onNavigate('/login')} className="h-9 px-3 border border-slate-300 text-xs font-semibold text-slate-700">Merchant</button>
            <button onClick={() => void onLogout()} title="Abmelden" className="grid h-9 w-9 place-items-center border border-slate-300 text-slate-700"><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-5 py-6">
        {status && <p className="border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700">{status}</p>}
        <section className="grid gap-px overflow-hidden border border-slate-200 bg-slate-200 md:grid-cols-3">
          <div className="bg-white p-5"><p className="text-xs font-semibold uppercase text-slate-500">Stores</p><p className="mt-2 text-3xl font-semibold">{loading ? '-' : stores.length}</p></div>
          <div className="bg-white p-5"><p className="text-xs font-semibold uppercase text-slate-500">SMTP</p><p className="mt-2 text-lg font-semibold">{loading ? '-' : emailConfig?.configured ? 'Configured' : 'Missing'}</p></div>
          <div className="bg-white p-5"><p className="text-xs font-semibold uppercase text-slate-500">Go-live gates</p><p className="mt-2 text-3xl font-semibold">{loading ? '-' : gates.filter((gate) => gate.status === 'passed').length}/{gates.length}</p></div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2"><Mail className="w-5 h-5 text-blue-700" /><h2 className="font-semibold">Transactional email</h2></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-slate-500">Host</dt><dd className="font-medium">{emailConfig?.host || '-'}</dd></div>
              <div><dt className="text-slate-500">From</dt><dd className="font-medium break-all">{emailConfig?.fromEmail || '-'}</dd></div>
              <div><dt className="text-slate-500">Port</dt><dd className="font-medium">{emailConfig?.port || '-'}</dd></div>
              <div><dt className="text-slate-500">Transport</dt><dd className="font-medium">{emailConfig?.secure ? 'TLS' : 'STARTTLS'}</dd></div>
            </dl>
            <form onSubmit={sendTest} className="mt-5 flex gap-2">
              <input className="min-w-0 flex-1 h-10 border border-slate-300 px-3 text-sm outline-none focus:border-blue-600" type="email" value={recipient} onChange={(event) => setRecipient(event.target.value)} required />
              <button type="submit" disabled={sending} className="grid h-10 w-10 place-items-center bg-blue-700 text-white disabled:opacity-60" title="SMTP-Test senden"><Send className="w-4 h-4" /></button>
            </form>
          </div>

          <div className="border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2"><WalletCards className="w-5 h-5 text-blue-700" /><h2 className="font-semibold">Wallet signing</h2></div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={() => void walletSmoke('apple')} className="h-11 border border-slate-300 text-sm font-semibold text-slate-700">Apple Wallet testen</button>
              <button onClick={() => void walletSmoke('google')} className="h-11 border border-slate-300 text-sm font-semibold text-slate-700">Google Wallet testen</button>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-600">Der Test wird erst nach Hinterlegen der jeweiligen Provider-Credentials erfolgreich.</p>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">E-Mail Zustellungen</h2><button onClick={() => void refresh()} title="Aktualisieren" className="grid h-8 w-8 place-items-center border border-slate-300"><RefreshCw className="w-4 h-4" /></button></div>
            <div className="divide-y divide-slate-100">
              {deliveries.length === 0 ? <p className="p-5 text-sm text-slate-500">Noch keine Zustellungen.</p> : deliveries.map((delivery) => <div key={delivery.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><div className="min-w-0"><p className="font-medium text-slate-800">{delivery.subject || delivery.template}</p><p className="truncate text-xs text-slate-500">{delivery.recipientHint}</p></div><span className={`shrink-0 border px-2 py-1 text-xs font-medium ${statusClass(delivery.status)}`}>{delivery.status}</span></div>)}
            </div>
          </div>
          <div className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Environment</h2></div>
            <div className="divide-y divide-slate-100">
              {environment.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><div><p className="font-medium">{item.label}</p><p className="text-xs text-slate-500">{item.envKey}</p></div><span className={`shrink-0 border px-2 py-1 text-xs font-medium ${statusClass(item.status)}`}>{item.status}</span></div>)}
            </div>
          </div>
        </section>

        <section className="border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Readiness</h2></div>
          <div className="divide-y divide-slate-100">
            {readiness.map((item) => <div key={item.id} className="flex items-start justify-between gap-4 px-5 py-4 text-sm"><div><p className="font-medium">{item.title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{item.nextStep}</p></div><span className={`shrink-0 border px-2 py-1 text-xs font-medium ${statusClass(item.status)}`}>{item.status}</span></div>)}
          </div>
        </section>

        {gates.some((gate) => gate.status === 'failed') && <p className="flex items-center gap-2 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><CircleAlert className="w-4 h-4" />Einige Go-live-Pruefungen warten noch auf externe Provider-Credentials.</p>}
      </div>
    </main>
  );
};
