import React from 'react';
import { COMPANIES } from '@/lib/companies';
import { cn } from '@/lib/utils';

// Muestra los logos de las empresas indicadas; sin lista, muestra las tres.
export default function CompanyLogos({ companies, compact = false, className }) {
  const permitted = COMPANIES.filter((c) => companies?.includes(c.value));
  const shown = permitted.length ? permitted : COMPANIES;

  return (
    <div className={cn(compact ? 'flex items-center justify-center gap-3' : 'flex flex-wrap items-center justify-center gap-4', className)}>
      {shown.map((c) => (
        <img
          key={c.value}
          src={c.logo}
          alt={`Logo ${c.label}`}
          title={c.label}
          className={cn('object-contain', compact ? 'h-7 max-w-[72px]' : 'h-10 max-w-[120px]')}
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      ))}
    </div>
  );
}
