import React, { FormEvent, useState } from 'react';
import { LoaderCircle, LockKeyhole, ShieldCheck, Store as StoreIcon } from 'lucide-react';
import { FirstRunSetupPayload, SetupStatus } from '../../lib/apiClient';

type Props = {
  status: SetupStatus;
  busy: boolean;
  error?: string;
  onSetup: (payload: FirstRunSetupPayload, setupToken: string) => Promise<void>;
};

const initialForm: FirstRunSetupPayload = {
  storeName: '',
  ownerName: '',
  ownerEmail: '',
  ownerPassword: '',
  adminName: '',
  adminEmail: '',
  adminPassword: '',
  category: '',
  city: '',
  brandColor: '#155EEF'
};

const fieldClass = 'w-full h-11 border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export const LiveSetupScreen: React.FC<Props> = ({ status, busy, error, onSetup }) => {
  const [form, setForm] = useState<FirstRunSetupPayload>(initialForm);
  const [setupToken, setSetupToken] = useState('');
  const accountsOnly = status.initialized;

  const submitSetup = async (event: FormEvent) => {
    event.preventDefault();
    await onSetup(form, setupToken);
  };

  return (
    <main className="min-h-screen w-full bg-slate-950 text-slate-900 grid place-items-center p-5">
      <section className="w-full max-w-3xl bg-white shadow-2xl border border-slate-700 rounded-lg overflow-hidden">
        <div className="bg-blue-700 text-white px-6 py-6 flex items-start gap-4">
          <div className="w-11 h-11 shrink-0 bg-white/15 flex items-center justify-center rounded-md">
            {accountsOnly ? <LockKeyhole className="w-5 h-5" /> : <StoreIcon className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-2xl font-semibold">TreuePass</h1>
            <p className="mt-1 text-sm text-blue-100">
              {accountsOnly ? 'Konten fuer den bestehenden Store absichern' : 'Ersteinrichtung fuer den Live-Test'}
            </p>
          </div>
        </div>

        <form onSubmit={submitSetup} className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {!accountsOnly && (
            <>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Store name</span>
                <input className={fieldClass} value={form.storeName} onChange={(event) => setForm({ ...form, storeName: event.target.value })} required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Category</span>
                <input className={fieldClass} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">City</span>
                <input className={fieldClass} value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Brand color</span>
                <input className="h-11 w-full border border-slate-300 bg-white px-1" type="color" value={form.brandColor} onChange={(event) => setForm({ ...form, brandColor: event.target.value })} />
              </label>
            </>
          )}

          <div className="sm:col-span-2 mt-1 flex items-center gap-2 text-slate-800">
            <StoreIcon className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-semibold">Merchant account</h2>
          </div>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Owner name</span>
            <input className={fieldClass} value={form.ownerName} onChange={(event) => setForm({ ...form, ownerName: event.target.value })} required />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Owner email</span>
            <input className={fieldClass} type="email" autoComplete="email" value={form.ownerEmail} onChange={(event) => setForm({ ...form, ownerEmail: event.target.value })} required />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-medium text-slate-700">Owner password</span>
            <input className={fieldClass} type="password" autoComplete="new-password" minLength={8} value={form.ownerPassword} onChange={(event) => setForm({ ...form, ownerPassword: event.target.value })} required />
          </label>

          <div className="sm:col-span-2 mt-2 flex items-center gap-2 text-slate-800">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-semibold">Platform administrator account</h2>
          </div>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Administrator name</span>
            <input className={fieldClass} value={form.adminName} onChange={(event) => setForm({ ...form, adminName: event.target.value })} required />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Administrator email</span>
            <input className={fieldClass} type="email" autoComplete="email" value={form.adminEmail} onChange={(event) => setForm({ ...form, adminEmail: event.target.value })} required />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-medium text-slate-700">Administrator password</span>
            <input className={fieldClass} type="password" autoComplete="new-password" minLength={8} value={form.adminPassword} onChange={(event) => setForm({ ...form, adminPassword: event.target.value })} required />
          </label>

          <label className="block sm:col-span-2 mt-2">
            <span className="mb-2 block text-sm font-medium text-slate-700">Setup token</span>
            <input className={fieldClass} type="password" autoComplete="off" value={setupToken} onChange={(event) => setSetupToken(event.target.value)} required />
          </label>
          <button
            type="submit"
            disabled={busy || !status.setupTokenConfigured}
            className="sm:col-span-2 h-11 bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 hover:bg-blue-800"
          >
            {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <LockKeyhole className="w-4 h-4" />}
            {accountsOnly ? 'Konten erstellen' : 'Store und Konten erstellen'}
          </button>

          {error && <p role="alert" className="sm:col-span-2 border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        </form>
      </section>
    </main>
  );
};
