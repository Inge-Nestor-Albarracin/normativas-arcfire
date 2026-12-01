import React from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { COMPANIES } from '@/lib/companies';

// Casillas para elegir empresas (contenido o acceso de una persona).
export default function CompanySelector({ value = [], onChange, disabled = false, idPrefix = 'company' }) {
  const toggle = (company, checked) => {
    const next = checked ? [...new Set([...value, company])] : value.filter((c) => c !== company);
    onChange(COMPANIES.map((c) => c.value).filter((c) => next.includes(c)));
  };

  return (
    <div className="flex flex-wrap gap-4">
      {COMPANIES.map((c) => {
        const id = `${idPrefix}-${c.value}`;
        return (
          <label key={c.value} htmlFor={id} className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              id={id}
              checked={value.includes(c.value)}
              onCheckedChange={(checked) => toggle(c.value, checked === true)}
              disabled={disabled}
            />
            <img src={c.logo} alt="" className="h-5 max-w-[48px] object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <span className="text-sm">{c.label}</span>
          </label>
        );
      })}
    </div>
  );
}
