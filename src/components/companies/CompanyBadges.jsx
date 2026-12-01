import React from 'react';
import { Badge } from '@/components/ui/badge';
import { companyLabel } from '@/lib/companies';

export default function CompanyBadges({ companies }) {
  if (!companies?.length) {
    return <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">Sin empresa</Badge>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {companies.map((c) => (
        <Badge key={c} variant="outline" className="text-xs">{companyLabel(c)}</Badge>
      ))}
    </div>
  );
}
