import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CheckCircle2, Keyboard, LoaderCircle, TriangleAlert, X } from 'lucide-react';
import { ActiveScreen, Customer } from '../../types';

interface Props {
  customers: Customer[];
  activeCustomer?: Customer;
  onAddStampToCustomer: (customerId: string) => Promise<void> | void;
  onNavigate: (screen: ActiveScreen) => void;
}

const readerId = 'treuepass-camera-reader';

const membershipCode = (value: string) => {
  const trimmed = value.trim();
  if (trimmed.startsWith('{')) {
    try {
      const payload = JSON.parse(trimmed) as { membershipId?: string; code?: string };
      return String(payload.membershipId || payload.code || '').trim().toUpperCase();
    } catch {
      return trimmed.toUpperCase();
    }
  }
  return trimmed.toUpperCase();
};

export const ScannerScreen: React.FC<Props> = ({ customers, activeCustomer, onAddStampToCustomer, onNavigate }) => {
  const scanner = useRef<Html5Qrcode>();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [scannerStatus, setScannerStatus] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [scannedCustomer, setScannedCustomer] = useState<Customer | undefined>();
  const [recording, setRecording] = useState(false);

  const resolveScan = (rawValue: string) => {
    const code = membershipCode(rawValue);
    const customer = customers.find((item) => item.code.toUpperCase() === code);
    if (!customer) {
      setScannerStatus('Dieser QR-Code gehoert nicht zu einem Mitglied dieses Stores.');
      return;
    }
    setScannedCustomer(customer);
    setScannerStatus('');
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!cameraOpen) return;
    let disposed = false;
    const instance = new Html5Qrcode(readerId, { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], verbose: false });
    scanner.current = instance;
    setStartingCamera(true);
    setScannerStatus('');

    void instance.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1 },
      (decodedText) => {
        if (!disposed) resolveScan(decodedText);
      },
      () => undefined
    ).then(() => {
      if (!disposed) setStartingCamera(false);
    }).catch((error: unknown) => {
      if (!disposed) {
        setStartingCamera(false);
        setCameraOpen(false);
        setScannerStatus(error instanceof Error ? error.message : 'Die Kamera konnte nicht gestartet werden.');
      }
    });

    return () => {
      disposed = true;
      const activeScanner = scanner.current;
      scanner.current = undefined;
      if (activeScanner?.isScanning) void activeScanner.stop().catch(() => undefined);
    };
  }, [cameraOpen, customers]);

  const submitManualCode = (event: FormEvent) => {
    event.preventDefault();
    resolveScan(manualCode);
    setManualCode('');
  };

  const addStamp = async () => {
    if (!scannedCustomer) return;
    setRecording(true);
    setScannerStatus('');
    try {
      await onAddStampToCustomer(scannedCustomer.id);
      setScannerStatus(`Stempel fuer ${scannedCustomer.name} wurde gespeichert.`);
      setScannedCustomer(undefined);
    } catch (error) {
      setScannerStatus(error instanceof Error ? error.message : 'Der Stempel konnte nicht gespeichert werden.');
    } finally {
      setRecording(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto flex min-h-screen max-w-xl flex-col">
        <header className="flex items-center justify-between border-b border-slate-700 px-5 py-4">
          <div><h1 className="text-lg font-semibold">Kassenscanner</h1><p className="mt-1 text-xs text-slate-400">QR-Code scannen oder Mitgliedscode eingeben</p></div>
          <button onClick={() => onNavigate('merchant-overview')} title="Zurueck" className="grid h-9 w-9 place-items-center border border-slate-600 text-slate-100"><X className="w-4 h-4" /></button>
        </header>

        <section className="flex-1 space-y-5 p-5">
          <div className="overflow-hidden border border-slate-700 bg-black">
            <div id={readerId} className={`min-h-[300px] ${cameraOpen ? 'block' : 'hidden'}`} />
            {!cameraOpen && (
              <div className="grid min-h-[300px] place-items-center p-8 text-center">
                <div><Camera className="mx-auto h-11 w-11 text-slate-400" /><p className="mt-4 text-sm text-slate-300">Kamera ist bereit.</p><button onClick={() => setCameraOpen(true)} className="mt-5 h-11 px-4 bg-blue-600 text-sm font-semibold text-white inline-flex items-center gap-2"><Camera className="w-4 h-4" />Kamera starten</button></div>
              </div>
            )}
            {startingCamera && <div className="border-t border-slate-700 px-4 py-3 text-center text-sm text-slate-300"><LoaderCircle className="mr-2 inline h-4 w-4 animate-spin" />Kamera wird gestartet...</div>}
          </div>

          <form onSubmit={submitManualCode} className="flex gap-2">
            <label className="sr-only" htmlFor="member-code">Mitgliedscode</label>
            <input id="member-code" className="min-w-0 flex-1 h-11 border border-slate-600 bg-slate-900 px-3 font-mono text-sm text-white outline-none focus:border-blue-500" placeholder="TP-XXXXXXXX" value={manualCode} onChange={(event) => setManualCode(event.target.value)} />
            <button type="submit" className="grid h-11 w-11 place-items-center border border-slate-500 text-white" title="Code pruefen"><Keyboard className="w-4 h-4" /></button>
          </form>

          {scannedCustomer && (
            <section className="border border-emerald-400 bg-white p-5 text-slate-900">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-emerald-700">Mitglied erkannt</p><h2 className="mt-1 text-xl font-semibold">{scannedCustomer.name}</h2><p className="mt-1 font-mono text-sm text-slate-600">{scannedCustomer.code}</p></div><CheckCircle2 className="h-6 w-6 text-emerald-600" /></div>
              <p className="mt-4 text-sm text-slate-700">{scannedCustomer.stamps} / {scannedCustomer.maxStamps} Stempel</p>
              <button onClick={() => void addStamp()} disabled={recording} className="mt-5 h-11 w-full bg-emerald-600 text-sm font-semibold text-white disabled:opacity-60">{recording ? 'Wird gespeichert...' : 'Stempel hinzufuegen'}</button>
            </section>
          )}

          {scannerStatus && <p className={`flex gap-2 border px-4 py-3 text-sm ${scannerStatus.includes('gespeichert') ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-amber-300 bg-amber-50 text-amber-900'}`}><TriangleAlert className="h-4 w-4 shrink-0" />{scannerStatus}</p>}
          {!scannedCustomer && customers.length === 0 && <p className="border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-300">Noch keine verifizierten Mitglieder vorhanden.</p>}
          {!scannedCustomer && activeCustomer && <button onClick={() => setScannedCustomer(activeCustomer)} className="text-sm text-blue-300 underline">Aktives Mitglied fuer Test auswaehlen</button>}
        </section>
      </div>
    </main>
  );
};
