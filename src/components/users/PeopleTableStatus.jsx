import React from 'react';
import { TableCell, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';

export default function PeopleTableStatus({ loading, error, count, searchTerm, onRetry, retrying }) {
  if (!loading && !error && count > 0) return null;
  return (
    <TableRow>
      <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
        {loading ? (
          <span role="status">Cargando personas...</span>
        ) : error ? (
          <div className="space-y-3" role="alert">
            <p>No se pudo cargar la lista de personas.</p>
            <Button type="button" variant="outline" onClick={onRetry} disabled={retrying}>
              {retrying ? 'Consultando...' : 'Reintentar'}
            </Button>
          </div>
        ) : (
          <p>{searchTerm.trim() ? 'No se encontraron personas para esta búsqueda.' : 'No hay personas registradas.'}</p>
        )}
      </TableCell>
    </TableRow>
  );
}