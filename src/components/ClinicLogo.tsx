import React, { useState } from 'react';

interface ClinicLogoProps {
  logoDataUrl?: string;
  clinicName?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ClinicLogo({ logoDataUrl, clinicName, size = 'md' }: ClinicLogoProps) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-10 h-10 rounded-xl';

  if (logoDataUrl && !imgError) {
    return (
      <img
        src={logoDataUrl}
        alt={clinicName ? `${clinicName} logo` : 'Clinic logo'}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} object-cover border border-[#D6B46A]/30 bg-white shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} bg-gradient-to-br from-[#1B2129] to-[#101419] border border-[#D6B46A]/40 text-[#D6B46A] shadow-[inset_0_1px_0_rgba(232,204,141,0.18)] flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6'}
      >
        <path
          d="M11.2 5.5C8.1 5.5 6 8.1 6 11.4C6 15.2 7.8 18.6 8.8 23.4C9.2 25.3 10.3 26.8 11.7 26.8C13.1 26.8 13.7 24.4 14.3 21.8C14.7 20.1 15.2 19.2 16 19.2C16.8 19.2 17.3 20.1 17.7 21.8C18.3 24.4 18.9 26.8 20.3 26.8C21.7 26.8 22.8 25.3 23.2 23.4C24.2 18.6 26 15.2 26 11.4C26 8.1 23.9 5.5 20.8 5.5C18.9 5.5 17.4 6.5 16 7.3C14.6 6.5 13.1 5.5 11.2 5.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M11 11.2C11.8 9.9 13.1 9.4 14.4 9.7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.7"
        />
      </svg>
    </div>
  );
}
