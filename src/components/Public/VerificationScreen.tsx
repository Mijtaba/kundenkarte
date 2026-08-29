import React, { useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, LoaderCircle } from 'lucide-react';
import { apiClient } from '../../lib/apiClient';

type Props = {
  token: string;
  onNavigate: (path: string) => void;
};

export const VerificationScreen: React.FC<Props> = ({ token, onNavigate }) => {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('E-Mail wird bestaetigt...');

  useEffect(() => {
    let active = true;
    apiClient.verifyEmail(token)
      .then((result) => {
        if (!active) return;
        setStatus('success');
        setMessage(result.message);
      })
      .catch((error) => {
        if (!active) return;
        setStatus('error');
        setMessage(error instanceof Error ? error.message : 'Die E-Mail konnte nicht bestaetigt werden.');
      });
    return () => { active = false; };
  }, [token]);

  return (
    <main className="min-h-screen bg-slate-950 grid place-items-center p-5">
      <section className="w-full max-w-md rounded-lg border border-slate-700 bg-white p-7 text-center shadow-2xl">
        {status === 'loading' && <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-blue-700" />}
        {status === 'success' && <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />}
        {status === 'error' && <CircleAlert className="mx-auto h-10 w-10 text-red-600" />}
        <h1 className="mt-4 text-xl font-semibold text-slate-900">{status === 'success' ? 'Mitgliedschaft aktiv' : status === 'error' ? 'Bestaetigung fehlgeschlagen' : 'Bitte warten'}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{message}</p>
        {status !== 'loading' && (
          <button onClick={() => onNavigate('/login')} className="mt-6 h-11 w-full bg-blue-700 text-sm font-semibold text-white">Zum Kunden-Login</button>
        )}
      </section>
    </main>
  );
};
