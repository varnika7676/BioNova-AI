import React from 'react';

export default function BioNovaLogo({ lightText = false, size = 'md' }) {
  const iconSize = size === 'lg' ? 40 : size === 'sm' ? 28 : 34;
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bionovaGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1261A0" />
            <stop offset="100%" stopColor="#159A9C" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="10" fill="url(#bionovaGrad)" />
        <path
          d="M12 10C12 15 28 15 28 20C28 25 12 25 12 30"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M28 10C28 15 12 15 12 20C12 25 28 25 28 30"
          stroke="#99F6E4"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <line x1="15" y1="14" x2="25" y2="14" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.8" />
        <line x1="15" y1="26" x2="25" y2="26" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.8" />
        <circle cx="20" cy="20" r="2.2" fill="#FFFFFF" />
      </svg>
      <div className="leading-tight">
        <div
          className={`font-bold tracking-tight ${
            size === 'lg' ? 'text-xl' : 'text-base'
          } ${lightText ? 'text-white' : 'text-[#102A43]'}`}
        >
          BioNova <span className="text-[#2CB1BC]">AI</span>
        </div>
        <div
          className={`text-[10px] font-medium tracking-wider uppercase ${
            lightText ? 'text-slate-300' : 'text-[#627D98]'
          }`}
        >
          Drug Discovery &amp; CGT
        </div>
      </div>
    </div>
  );
}
