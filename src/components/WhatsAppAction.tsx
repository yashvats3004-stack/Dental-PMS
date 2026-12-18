import React from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { buildTelUrl, buildWhatsAppUrl } from '../lib/utils';

interface WhatsAppActionProps {
  phone: string;
  message: string;
  label: string;
  size?: 'sm' | 'md';
  variant?: 'emerald' | 'teal';
  onOpened?: () => void;
}

export function WhatsAppAction({
  phone,
  message,
  label,
  size = 'sm',
  variant = 'emerald',
  onOpened,
}: WhatsAppActionProps) {
  const url = buildWhatsAppUrl(phone, message);

  const sizing =
    size === 'md'
      ? 'min-h-[42px] px-4 py-2 text-sm gap-2'
      : 'min-h-[36px] px-3 py-1.5 text-xs gap-1.5';

  if (!url) {
    return (
      <span
        className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 font-medium text-slate-400 cursor-not-allowed whitespace-nowrap shrink-0 ${sizing}`}
        title="Add a patient or clinic phone number to enable WhatsApp"
      >
        <MessageCircle className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
        <span>No phone</span>
      </span>
    );
  }

  const tone =
    variant === 'teal'
      ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100';

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpened}
      className={`inline-flex items-center justify-center rounded-lg border font-semibold transition-colors whitespace-nowrap shrink-0 ${tone} ${sizing}`}
    >
      <MessageCircle className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      <span>{label}</span>
    </a>
  );
}

interface CallNowActionProps {
  phone: string;
  label?: string;
  size?: 'sm' | 'md';
}

export function CallNowAction({ phone, label = 'Call Now', size = 'sm' }: CallNowActionProps) {
  const telUrl = buildTelUrl(phone);

  const sizing =
    size === 'md'
      ? 'min-h-[42px] px-4 py-2 text-sm gap-2'
      : 'min-h-[36px] px-3 py-1.5 text-xs gap-1.5';

  if (!telUrl) {
    return (
      <span
        className={`inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 font-medium text-slate-400 cursor-not-allowed whitespace-nowrap shrink-0 ${sizing}`}
        title="Add a phone number to enable Call Now"
      >
        <Phone className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
        <span>No phone</span>
      </span>
    );
  }

  return (
    <a
      href={telUrl}
      className={`inline-flex items-center justify-center rounded-lg border border-sky-200 bg-sky-50 font-semibold text-sky-800 hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0 ${sizing}`}
    >
      <Phone className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      <span>{label}</span>
    </a>
  );
}
