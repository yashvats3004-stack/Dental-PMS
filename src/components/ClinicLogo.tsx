import React, { useState } from 'react';

interface ClinicLogoProps {
  logoDataUrl?: string;
  clinicName?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ClinicLogo({ logoDataUrl, clinicName, size = 'md' }: ClinicLogoProps) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : 'w-11 h-11 rounded-[14px]';

  if (logoDataUrl && !imgError) {
    return (
      <img
        src={logoDataUrl}
        alt={clinicName ? `${clinicName} logo` : 'Clinic logo'}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} object-cover border border-[#C6A46A]/35 bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.08)] shrink-0`}
      />
    );
  }

  return (
    <img
      src="/pwa-192x192.png?v=2"
      alt={clinicName ? `${clinicName} mark` : 'DENTFLOW emblem'}
      referrerPolicy="no-referrer"
      className={`${dims} object-cover border border-[#E5DFD3] bg-[#F7F5F0] shadow-[0_3px_12px_rgba(20,43,60,0.10)] shrink-0`}
    />
  );
}
