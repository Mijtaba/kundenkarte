import React, { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, LoaderCircle, LogIn, Mail, Store as StoreIcon } from 'lucide-react';
import { CampaignConfig, Store } from '../../types';
import { apiClient } from '../../lib/apiClient';

type Props = {
  slug: string;
  onNavigate: (path: string) => void;
};

const fieldClass = 'w-full h-11 rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 text-sm text-[#2F362F] outline-none transition placeholder:text-[#A8A49C] focus:border-[#7D8C7C] focus:bg-white focus:ring-2 focus:ring-[#7D8C7C]/15';

export const PublicRegistrationScreen: React.FC<Props> = ({ slug, onNavigate }) => {
  const [store, setStore] = useState<Store>();
  const [campaign, setCampaign] = useState<CampaignConfig>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    setLoading(true);
    setStatus('');
    apiClient.publicStore(slug)
      .then((result) => {
        setStore(result.data.store);
        setCampaign(result.data.campaign);
      })
      .catch((error) => setStatus(error instanceof Error ? error.message : 'Store konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  }, [slug]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setStatus('');
    try {
      const result = await apiClient.joinStore(slug, { name, email, phone: phone || undefined, password, marketingConsent });
      setStatus(result.message);
      setRegistered(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Registrierung fehlgeschlagen.');
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    setSubmitting(true);
    setStatus('');
    try {
      const result = await apiClient.resendVerification(email, slug);
      setStatus(result.message);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'E-Mail konnte nicht erneut gesendet werden.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <main className="min-h-screen bg-[#2C332B] text-white grid place-items-center p-6"><LoaderCircle className="w-6 h-6 animate-spin" /></main>;
  }

  if (!store) {
    return (
      <main className="min-h-screen bg-[#2C332B] text-white grid place-items-center p-6">
        <section className="w-full max-w-md rounded-[2rem] border border-[#EBE7E0] bg-white p-6 text-[#2F362F] shadow-2xl">
          <h1 className="text-xl font-light font-serif-display">Store nicht gefunden</h1>
          <p className="mt-2 text-sm text-[#8E8A82]">{status || 'Dieser Registrierungslink ist nicht mehr aktiv.'}</p>
          <button onClick={() => onNavigate('/login')} className="mt-5 h-10 px-4 rounded-full bg-[#7D8C7C] text-sm font-semibold text-white">Kunden-Login</button>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F9F6F0] text-[#2F362F]">
      <header className="border-b border-[#EBE7E0] bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center overflow-hidden rounded-full text-white shadow-sm" style={{ backgroundColor: store.brandColor }}>
              {store.logoUrl ? <img src={store.logoUrl} alt={`${store.name} Logo`} className="h-full w-full object-cover" /> : <StoreIcon className="w-5 h-5" />}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#8E8A82] font-semibold">Oeffentliche Registrierung</p>
              <h1 className="text-xl font-light font-serif-display">{store.name}</h1>
            </div>
          </div>
          <button onClick={() => onNavigate(`/login?store=${encodeURIComponent(slug)}`)} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#EBE7E0] bg-white px-4 text-xs font-semibold text-[#2F362F] hover:border-[#7D8C7C]">
            <LogIn className="h-4 w-4 text-[#7D8C7C]" />
            Login
          </button>
        </div>
      </header>

      <section className="mx-auto grid max-w-4xl gap-6 px-5 py-8 md:grid-cols-[1fr_1.25fr] md:py-12">
        <div className="space-y-5">
          <div>
            <p className="mb-3 text-[10px] uppercase tracking-[0.2em] text-[#8E8A82] font-semibold">Join Flow</p>
            <h2 className="text-4xl font-light leading-tight font-serif-display text-[#2F362F]">Mitglied werden</h2>
            <p className="mt-3 text-sm leading-6 text-[#6F6A62]">{campaign?.rule || 'Sammle bei jedem Einkauf Vorteile.'}</p>
          </div>

          <div className="rounded-[2rem] border border-[#EBE7E0] bg-white p-5 shadow-sm">
            <div className="mb-3 grid h-12 w-12 place-items-center overflow-hidden rounded-full text-white shadow-sm" style={{ backgroundColor: store.brandColor }}>
              {store.logoUrl ? <img src={store.logoUrl} alt={`${store.name} Logo`} className="h-full w-full object-cover" /> : <StoreIcon className="w-5 h-5" />}
            </div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold">Treuekarte</p>
            <h3 className="mt-2 text-2xl font-light font-serif-display">{campaign?.title || 'Digitale Kundenkarte'}</h3>
            {campaign?.reward && <p className="mt-3 border-l-4 border-[#BC6C25] pl-3 text-sm font-medium leading-6 text-[#2F362F]">{campaign.reward}</p>}
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-3">
                <p className="text-[#8E8A82]">Ziel</p>
                <p className="mt-1 font-semibold text-[#2F362F]">{campaign?.totalStamps || 10} {campaign?.type === 'points' ? 'Punkte' : 'Stempel'}</p>
              </div>
              <div className="rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-3">
                <p className="text-[#8E8A82]">Status</p>
                <p className="mt-1 font-semibold text-[#5A6359]">Kostenlos</p>
              </div>
            </div>
          </div>
        </div>

        <section className="rounded-[2rem] border border-[#EBE7E0] bg-white p-5 shadow-sm md:p-6">
          <div className="mb-5">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold">Mitgliedsdaten</p>
            <h3 className="mt-1 text-xl font-light font-serif-display text-[#2F362F]">Registrierung bei {store.name}</h3>
          </div>

          {registered ? (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#7D8C7C]" />
              <h2 className="text-lg font-semibold text-[#2F362F]">E-Mail bestaetigen</h2>
              <p className="text-sm leading-6 text-[#6F6A62]">{status}</p>
              <button onClick={resend} disabled={submitting} className="h-10 w-full rounded-full border border-[#EBE7E0] text-sm font-semibold text-[#2F362F] disabled:opacity-60 hover:border-[#7D8C7C]">E-Mail erneut senden</button>
              <button onClick={() => onNavigate(`/login?store=${encodeURIComponent(slug)}`)} className="h-10 w-full rounded-full bg-[#7D8C7C] text-sm font-semibold text-white">Zum Kunden-Login</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <label className="block"><span className="mb-2 block text-sm font-medium text-[#5A6359]">Name</span><input className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} required /></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-[#5A6359]">E-Mail</span><input className={fieldClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-[#5A6359]">Telefon</span><input className={fieldClass} type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-[#5A6359]">Passwort</span><input className={fieldClass} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
              <label className="flex items-start gap-2 rounded-2xl bg-[#F9F6F0] border border-[#EBE7E0] p-3 text-sm text-[#5A6359]"><input className="mt-1 accent-[#7D8C7C]" type="checkbox" checked={marketingConsent} onChange={(event) => setMarketingConsent(event.target.checked)} /><span>Marketing-Einwilligung freiwillig erteilen</span></label>
              <button type="submit" disabled={submitting} className="h-11 w-full rounded-full bg-[#7D8C7C] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60 hover:bg-[#6C7A6B]">
                {submitting ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}E-Mail-Bestaetigung anfordern
              </button>
              {status && <p role="alert" className="rounded-2xl border border-[#BC6C25]/35 bg-[#F2E8CF] px-3 py-2 text-sm text-[#2F362F]">{status}</p>}
            </form>
          )}
        </section>
      </section>
    </main>
  );
};
