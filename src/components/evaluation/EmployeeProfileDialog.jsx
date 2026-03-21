import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Edit, FileText } from 'lucide-react';
import EvaluationProgressTracker from './EvaluationProgressTracker';
import { generateEvaluationPDF } from './generateEvaluationPDF';

export default function EmployeeProfileDialog({ 
  isOpen, 
  onClose, 
  employee, 
  evaluations,
  onEditManager 
}) {
  if (!employee) return null;

  const employeeEvaluations = evaluations
    .filter(e => e.employee_email === employee.email)
    .sort((a, b) => b.month.localeCompare(a.month));

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-red-100 to-red-200 flex items-center justify-center">
              <span className="text-lg font-bold text-red-700">
                {employee.full_name?.charAt(0) || 'E'}
              </span>
            </div>
            <div>
              <h2 className="text-2xl font-bold">{employee.full_name}</h2>
              <p className="text-sm text-slate-500 font-normal capitalize">
                {employee.position} • {employee.department}
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-xs text-blue-600 font-medium">Total Evaluaciones</p>
              <p className="text-2xl font-bold text-blue-700">
                {employeeEvaluations.length}
              </p>
            </div>
            <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
              <p className="text-xs text-amber-600 font-medium">En Proceso</p>
              <p className="text-2xl font-bold text-amber-700">
                {employeeEvaluations.filter(e => e.status !== 'verificada').length}
              </p>
            </div>
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <p className="text-xs text-green-600 font-medium">Completadas</p>
              <p className="text-2xl font-bold text-green-700">
                {employeeEvaluations.filter(e => e.status === 'verificada').length}
              </p>
            </div>
          </div>

          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Mes</TableHead>
                  <TableHead>Progreso</TableHead>
                  <TableHead>Jefe Directo</TableHead>
                  <TableHead>Fecha Subida</TableHead>
                  <TableHead className="text-right">Archivos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employeeEvaluations.map((evaluation) => (
                  <TableRow key={evaluation.id}>
                    <TableCell className="font-medium">{evaluation.month}</TableCell>
                    <TableCell>
                      <EvaluationProgressTracker status={evaluation.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{evaluation.manager_name || 'Sin asignar'}</span>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => onEditManager(evaluation)}
                          className="h-6 w-6 p-0"
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {evaluation.initial_upload_date ? 
                        new Date(evaluation.initial_upload_date).toLocaleDateString() : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {evaluation.initial_file_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={evaluation.initial_file_url} target="_blank" rel="noopener noreferrer">
                              <Download className="w-4 h-4 mr-1" />
                              Inicial
                            </a>
                          </Button>
                        )}
                        {evaluation.self_evaluation_file_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={evaluation.self_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                              <Download className="w-4 h-4 mr-1" />
                              Autoevaluación
                            </a>
                          </Button>
                        )}
                        {evaluation.manager_evaluation_file_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={evaluation.manager_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                              <Download className="w-4 h-4 mr-1" />
                              Final
                            </a>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {employeeEvaluations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                      No hay evaluaciones para este empleado
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}