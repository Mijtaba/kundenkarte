import React, { FormEvent, useState } from 'react';
import { Building2, CheckCircle2, LoaderCircle, LogIn, Send } from 'lucide-react';
import { apiClient } from '../../lib/apiClient';

type Props = {
  onNavigate: (path: string) => void;
};

const fieldClass = 'w-full h-11 border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export const StoreRegistrationScreen: React.FC<Props> = ({ onNavigate }) => {
  const [form, setForm] = useState({
    storeName: '',
    ownerName: '',
    ownerEmail: '',
    category: '',
    city: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState('');

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setStatus('');
    try {
      const result = await apiClient.registerStore(form);
      setStatus(result.message);
      setSubmitted(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Store registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-md bg-blue-700 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">Store registrieren</h1>
              <p className="text-sm text-slate-600">TreuePass Zugang fuer dein Geschaeft anfragen</p>
            </div>
          </div>
          <button onClick={() => onNavigate('/login')} className="hidden h-10 items-center gap-2 border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:border-blue-600 sm:inline-flex">
            <LogIn className="h-4 w-4" />
            Login
          </button>
        </div>
      </header>

      <section className="mx-auto grid max-w-2xl gap-6 px-5 py-8 md:grid-cols-[0.9fr_1.4fr]">
        <div>
          <h2 className="text-2xl font-semibold">Neuer Store</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Sende die wichtigsten Daten. Ein Platform Admin kann daraus den Store und den ersten Store-Admin anlegen.
          </p>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          {submitted ? (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="text-lg font-semibold">Anfrage ist eingegangen</h2>
              <p className="text-sm leading-6 text-slate-600">{status}</p>
              <button onClick={() => onNavigate('/login')} className="h-10 w-full bg-blue-700 text-sm font-semibold text-white">Zum Login</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Store Name</span>
                <input className={fieldClass} value={form.storeName} onChange={(event) => updateField('storeName', event.target.value)} required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Inhaber / Ansprechpartner</span>
                <input className={fieldClass} value={form.ownerName} onChange={(event) => updateField('ownerName', event.target.value)} required />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">E-Mail</span>
                <input className={fieldClass} type="email" autoComplete="email" value={form.ownerEmail} onChange={(event) => updateField('ownerEmail', event.target.value)} required />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">Kategorie</span>
                  <input className={fieldClass} value={form.category} onChange={(event) => updateField('category', event.target.value)} required />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">Stadt</span>
                  <input className={fieldClass} value={form.city} onChange={(event) => updateField('city', event.target.value)} />
                </label>
              </div>
              <button type="submit" disabled={submitting} className="h-11 w-full bg-blue-700 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60">
                {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Anfrage senden
              </button>
              {status && <p role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{status}</p>}
            </form>
          )}
        </section>
      </section>
    </main>
  );
};
