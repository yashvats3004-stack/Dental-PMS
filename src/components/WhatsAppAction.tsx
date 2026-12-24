import React from 'react';
import { Mail, MessageSquareText, Phone } from 'lucide-react';
import { buildSafeTelUrl, buildSmsUrl, validatePatientPhone } from '../lib/communication';
import { buildWhatsAppUrl } from '../lib/utils';

/**
 * Official WhatsApp brand-style logo icon (natural green fill via currentColor or explicit color).
 */
export function WhatsAppBrandIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.78 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.14-.96-.32-1.65-.62-2.9-1.26-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.26-.29.58-.36.77-.36.19 0 .38.01.55.02.18.01.41-.07.65.5.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.27.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

interface WhatsAppActionProps {
  phone: string;
  message: string;
  label?: string;
  size?: 'sm' | 'md';
  variant?: 'emerald' | 'teal';
  iconOnly?: boolean;
  tooltip?: string;
  onOpened?: () => void;
}

export function WhatsAppAction({
  phone,
  message,
  label = 'WhatsApp',
  size = 'sm',
  variant = 'emerald',
  iconOnly = false,
  tooltip,
  onOpened,
}: WhatsAppActionProps) {
  const validation = validatePatientPhone(phone);
  const url = validation.valid ? buildWhatsAppUrl(phone, message) : null;
  const resolvedTitle =
    tooltip || (validation.valid ? `WhatsApp (${validation.e164})` : validation.error || 'No valid phone number');

  const iconClass = size === 'md' ? 'h-4.5 w-4.5' : 'h-4 w-4';
  const sizing = iconOnly
    ? size === 'md'
      ? 'h-10 w-10 min-h-[40px] min-w-[40px]'
      : 'h-9 w-9 min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] sm:h-[34px] sm:w-[34px]'
    : size === 'md'
      ? 'min-h-[42px] px-3.5 py-2 text-sm gap-2'
      : 'min-h-[38px] sm:min-h-[34px] px-2.5 py-1.5 text-xs gap-1.5';

  if (!url) {
    return (
      <span
        role="img"
        aria-label={`WhatsApp unavailable: ${resolvedTitle}`}
        title={resolvedTitle}
        className={`inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-[#12161B] font-medium text-[#6B7482] cursor-not-allowed shrink-0 ${sizing}`}
      >
        <WhatsAppBrandIcon className={iconClass} />
        {!iconOnly && <span className="text-[#778190]">No phone</span>}
      </span>
    );
  }

  const tone =
    variant === 'teal'
      ? 'border-[#D6B46A]/30 bg-[#D6B46A]/10 text-[#D6B46A] hover:bg-[#D6B46A]/16'
      : iconOnly
        ? 'border-[#25D366]/40 bg-[#25D366] text-white hover:bg-[#1EBE5D] shadow-xs'
        : 'border-[#25D366]/40 bg-[#EBFBF1] text-[#128C43] hover:bg-[#D8F7E3]';

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpened}
      title={resolvedTitle}
      aria-label={resolvedTitle}
      className={`inline-flex items-center justify-center rounded-lg border font-semibold transition-colors whitespace-nowrap shrink-0 ${tone} ${sizing}`}
    >
      <WhatsAppBrandIcon
        className={`${iconClass} ${iconOnly ? 'text-white' : variant === 'teal' ? 'text-[#D6B46A]' : 'text-[#25D366]'}`}
      />
      {!iconOnly && <span>{label}</span>}
    </a>
  );
}

interface CallNowActionProps {
  phone: string;
  label?: string;
  size?: 'sm' | 'md';
  iconOnly?: boolean;
  tooltip?: string;
}

export function CallNowAction({
  phone,
  label = 'Call',
  size = 'sm',
  iconOnly = false,
  tooltip,
}: CallNowActionProps) {
  const validation = validatePatientPhone(phone);
  const telUrl = buildSafeTelUrl(phone);
  const resolvedTitle =
    tooltip || (validation.valid ? `Call (${validation.e164})` : validation.error || 'No valid phone number');

  const iconClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  const sizing = iconOnly
    ? size === 'md'
      ? 'h-10 w-10 min-h-[40px] min-w-[40px]'
      : 'h-9 w-9 min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] sm:h-[34px] sm:w-[34px]'
    : size === 'md'
      ? 'min-h-[42px] px-3.5 py-2 text-sm gap-2'
      : 'min-h-[38px] sm:min-h-[34px] px-2.5 py-1.5 text-xs gap-1.5';

  if (!telUrl) {
    return (
      <span
        role="img"
        aria-label={`Call unavailable: ${resolvedTitle}`}
        title={resolvedTitle}
        className={`inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-[#12161B] font-medium text-[#6B7482] cursor-not-allowed shrink-0 ${sizing}`}
      >
        <Phone className={iconClass} />
        {!iconOnly && <span className="text-[#778190]">No phone</span>}
      </span>
    );
  }

  return (
    <a
      href={telUrl}
      title={resolvedTitle}
      aria-label={resolvedTitle}
      className={`inline-flex items-center justify-center rounded-lg border border-[#42B883]/30 bg-[#42B883]/12 font-semibold text-[#42B883] hover:bg-[#42B883]/18 transition-colors whitespace-nowrap shrink-0 ${sizing}`}
    >
      <Phone className={iconClass} />
      {!iconOnly && <span>{label}</span>}
    </a>
  );
}

interface SmsActionProps {
  phone: string;
  message: string;
  label?: string;
  size?: 'sm' | 'md';
  iconOnly?: boolean;
  tooltip?: string;
}

export function SmsAction({
  phone,
  message,
  label = 'SMS',
  size = 'sm',
  iconOnly = false,
  tooltip,
}: SmsActionProps) {
  const validation = validatePatientPhone(phone);
  const smsUrl = buildSmsUrl(phone, message);
  const resolvedTitle =
    tooltip || (validation.valid ? `Send SMS (${validation.e164})` : validation.error || 'No valid phone number');

  const iconClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  const sizing = iconOnly
    ? size === 'md'
      ? 'h-10 w-10 min-h-[40px] min-w-[40px]'
      : 'h-9 w-9 min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] sm:h-[34px] sm:w-[34px]'
    : size === 'md'
      ? 'min-h-[42px] px-3.5 py-2 text-sm gap-2'
      : 'min-h-[38px] sm:min-h-[34px] px-2.5 py-1.5 text-xs gap-1.5';

  if (!smsUrl) {
    return (
      <span
        role="img"
        aria-label={`SMS unavailable: ${resolvedTitle}`}
        title={resolvedTitle}
        className={`inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-[#12161B] font-medium text-[#6B7482] cursor-not-allowed shrink-0 ${sizing}`}
      >
        <MessageSquareText className={iconClass} />
        {!iconOnly && <span className="text-[#778190]">No phone</span>}
      </span>
    );
  }

  return (
    <a
      href={smsUrl}
      title={resolvedTitle}
      aria-label={resolvedTitle}
      className={`inline-flex items-center justify-center rounded-lg border border-[#38A8A0]/30 bg-[#38A8A0]/12 font-semibold text-[#38A8A0] hover:bg-[#38A8A0]/18 transition-colors whitespace-nowrap shrink-0 ${sizing}`}
    >
      <MessageSquareText className={iconClass} />
      {!iconOnly && <span>{label}</span>}
    </a>
  );
}

interface EmailShareActionProps {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
  size?: 'sm' | 'md';
  iconOnly?: boolean;
  title?: string;
}

export function EmailShareAction({
  onClick,
  disabled = false,
  label = 'Email',
  size = 'sm',
  iconOnly = false,
  title = 'Share PDF via Email',
}: EmailShareActionProps) {
  const iconClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  const sizing = iconOnly
    ? size === 'md'
      ? 'h-10 w-10 min-h-[40px] min-w-[40px]'
      : 'h-9 w-9 min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] sm:h-[34px] sm:w-[34px]'
    : size === 'md'
      ? 'min-h-[42px] px-3.5 py-2 text-sm gap-2'
      : 'min-h-[38px] sm:min-h-[34px] px-3 py-1.5 text-xs gap-1.5';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`inline-flex items-center justify-center rounded-lg border border-[#38A8A0]/30 bg-[#38A8A0]/12 font-semibold text-[#38A8A0] hover:bg-[#38A8A0]/18 disabled:bg-[#1D242C] disabled:text-[#778190] disabled:border-white/[0.08] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 ${sizing}`}
    >
      <Mail className={iconClass} />
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

interface PatientCommGroupProps {
  phone: string;
  whatsappMessage: string;
  smsMessage: string;
  size?: 'sm' | 'md';
  whatsappTooltip?: string;
  callTooltip?: string;
  smsTooltip?: string;
  onWhatsAppOpened?: () => void;
}

/**
 * Compact, consistent [WhatsApp] [Call] [SMS] icon-button trio for appointments,
 * follow-up reminders, treatment reminders, and patient contact panels.
 */
export function PatientCommGroup({
  phone,
  whatsappMessage,
  smsMessage,
  size = 'sm',
  whatsappTooltip,
  callTooltip,
  smsTooltip,
  onWhatsAppOpened,
}: PatientCommGroupProps) {
  return (
    <div className="inline-flex items-center gap-1.5 shrink-0" role="group" aria-label="Patient communication actions">
      <WhatsAppAction
        phone={phone}
        message={whatsappMessage}
        size={size}
        iconOnly
        tooltip={whatsappTooltip}
        onOpened={onWhatsAppOpened}
      />
      <CallNowAction
        phone={phone}
        size={size}
        iconOnly
        tooltip={callTooltip}
      />
      <SmsAction
        phone={phone}
        message={smsMessage}
        size={size}
        iconOnly
        tooltip={smsTooltip}
      />
    </div>
  );
}
