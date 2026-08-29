import React from 'react';
import { AlertCircle, CheckCircle2, Clock3 } from 'lucide-react';

type Tone = 'ready' | 'info' | 'blocked';

interface Props {
  title: string;
  text: string;
  tone?: Tone;
}

const toneStyles: Record<Tone, string> = {
  ready: 'bg-[#E8EDEA] border-[#7D8C7C]/35 text-[#2F362F]',
  info: 'bg-[#F9F6F0] border-[#EBE7E0] text-[#2F362F]',
  blocked: 'bg-[#F2E8CF] border-[#BC6C25]/35 text-[#2F362F]'
};

const icons: Record<Tone, React.ReactNode> = {
  ready: <CheckCircle2 className="w-4 h-4 text-[#5A6359]" />,
  info: <Clock3 className="w-4 h-4 text-[#8E8A82]" />,
  blocked: <AlertCircle className="w-4 h-4 text-[#BC6C25]" />
};

export const StatusNotice: React.FC<Props> = ({ title, text, tone = 'info' }) => (
  <div className={`rounded-lg border p-3.5 flex items-start gap-3 ${toneStyles[tone]}`}>
    <div className="mt-0.5 shrink-0">{icons[tone]}</div>
    <div>
      <p className="text-xs font-bold">{title}</p>
      <p className="text-[11px] leading-relaxed text-[#6F6A62] mt-0.5">{text}</p>
    </div>
  </div>
);
