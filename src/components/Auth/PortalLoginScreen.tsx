import React, { FormEvent, useState } from 'react';
import { Building2, LoaderCircle, LockKeyhole, ShieldCheck, Store, UserRound } from 'lucide-react';
import { AuthPortal } from '../../types';

type Props = {
  portal: AuthPortal;
  allowPortalSwitch?: boolean;
  busy?: boolean;
  error?: string;
  onSubmit: (email: string, password: string, storeSlug: string | undefined, portal: AuthPortal) => Promise<void>;
  onNavigate: (path: string) => void;
};

const portalCopy: Record<AuthPortal, { title: string; subtitle: string; icon: React.ReactNode }> = {
  platform: {
    title: 'Platform Admin',
    subtitle: 'TreuePass Verwaltung',
    icon: <ShieldCheck className="w-5 h-5" />
  },
  merchant: {
    title: 'Store Admin',
    subtitle: 'Store, Kasse und Kundenkarten verwalten',
    icon: <Building2 className="w-5 h-5" />
  },
  customer: {
    title: 'Meine Treuekarte',
    subtitle: 'Einloggen und Stempelkarte oeffnen',
    icon: <UserRound className="w-5 h-5" />
  }
};

const fieldClass = 'w-full h-11 rounded-2xl border border-[#EBE7E0] bg-[#F9F6F0] px-4 text-sm text-[#2F362F] outline-none transition placeholder:text-[#A8A49C] focus:border-[#7D8C7C] focus:bg-white focus:ring-2 focus:ring-[#7D8C7C]/15';

export const PortalLoginScreen: React.FC<Props> = ({ portal, allowPortalSwitch = false, busy, error, onSubmit, onNavigate }) => {
  const [selectedPortal, setSelectedPortal] = useState<AuthPortal>(portal);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [storeSlug, setStoreSlug] = useState('');
  const activePortal = allowPortalSwitch && portal !== 'platform' ? selectedPortal : portal;
  const copy = portalCopy[activePortal];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit(email, password, activePortal === 'customer' ? storeSlug || undefined : undefined, activePortal);
  };

  return (
    <main className="min-h-screen bg-[#F9F6F0] text-[#2F362F] grid place-items-center p-5">
      <section className="w-full max-w-4xl overflow-hidden rounded-[2.5rem] border border-[#EBE7E0] bg-white shadow-2xl md:grid md:grid-cols-[0.9fr_1.1fr]">
        <div className="bg-[#2C332B] p-7 text-white md:p-8">
          <div className="mb-8 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[#7D8C7C] shadow-sm">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-light font-serif-display">TreuePass</h1>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#D8D4CC] font-semibold">Login</p>
            </div>
          </div>

          <div className="max-w-sm">
            <p className="mb-3 text-[10px] uppercase tracking-[0.2em] text-[#DDA15E] font-semibold">
              {activePortal === 'platform' ? 'Betreiberzugang' : 'Store & Member Portal'}
            </p>
            <h2 className="text-4xl font-light leading-tight font-serif-display">{copy.title}</h2>
            <p className="mt-4 text-sm leading-6 text-[#D8D4CC]">{copy.subtitle}</p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="font-semibold">Kundenkarte</p>
              <p className="mt-1 text-[#D8D4CC]">QR, Wallet und Stempel</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="font-semibold">Store Admin</p>
              <p className="mt-1 text-[#D8D4CC]">Kasse und Einstellungen</p>
            </div>
          </div>
        </div>

        <div className="p-6 md:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-[#E8EDEA] text-[#5A6359]">
              {copy.icon}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#8E8A82] font-semibold">Anmelden</p>
              <h2 className="text-xl font-light font-serif-display">{copy.title}</h2>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {allowPortalSwitch && portal !== 'platform' && (
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F9F6F0] p-1">
                {(['customer', 'merchant'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSelectedPortal(item)}
                    className={`h-10 rounded-full text-sm font-semibold transition ${
                      activePortal === item
                        ? 'bg-[#7D8C7C] text-white shadow-sm'
                        : 'text-[#5A6359] hover:bg-white'
                    }`}
                  >
                    {item === 'customer' ? 'Kunde' : 'Store Admin'}
                  </button>
                ))}
              </div>
            )}

            {activePortal === 'customer' && (
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[#5A6359]">Store code</span>
                <input className={fieldClass} value={storeSlug} onChange={(event) => setStoreSlug(event.target.value)} autoComplete="organization" />
              </label>
            )}

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#5A6359]">E-Mail</span>
              <input className={fieldClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#5A6359]">Passwort</span>
              <input className={fieldClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-full bg-[#7D8C7C] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 hover:bg-[#6C7A6B] disabled:opacity-60"
            >
              {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <LockKeyhole className="w-4 h-4" />}
              Anmelden
            </button>

            {error && <p role="alert" className="rounded-2xl border border-[#BC6C25]/35 bg-[#F2E8CF] px-3 py-2 text-sm text-[#2F362F]">{error}</p>}
          </form>

          <div className="mt-6 space-y-3 border-t border-[#EBE7E0] pt-5 text-center text-sm">
            <button onClick={() => onNavigate('/register-store')} className="inline-flex items-center justify-center gap-2 text-[#5A6359] hover:text-[#2F362F] font-semibold">
              <Store className="h-4 w-4 text-[#BC6C25]" />
              Neuen Store registrieren
            </button>
            <div>
              {portal === 'platform' ? (
                <button onClick={() => onNavigate('/login')} className="text-[#5A6359] hover:text-[#2F362F] font-semibold">Kunden- und Store-Login</button>
              ) : (
                <button onClick={() => onNavigate('/admin/login')} className="inline-flex items-center justify-center gap-1.5 text-[#8E8A82] hover:text-[#2F362F]">
                  <ShieldCheck className="h-4 w-4" />
                  Platform Admin
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
