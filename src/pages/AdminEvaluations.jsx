import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Upload, 
  AlertCircle,
  CheckCircle2,
  Clock,
  User,
  Star
} from 'lucide-react';
import { getScoreLevel } from '@/components/evaluation/evaluationSchema';
import { toast } from 'sonner';
import EvaluationProgressTracker from '../components/evaluation/EvaluationProgressTracker';
import EmployeeProfileDialog from '../components/evaluation/EmployeeProfileDialog';

export default function AdminEvaluations() {
  const [user, setUser] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditManagerDialogOpen, setIsEditManagerDialogOpen] = useState(false);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [editingEvaluation, setEditingEvaluation] = useState(null);
  const [newManagerEmail, setNewManagerEmail] = useState('');
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    employee_email: '',
    manual_manager_email: ''
  });

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: employees = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
    enabled: !!user
  });

  const { data: evaluations = [] } = useQuery({
    queryKey: ['allEvaluations'],
    queryFn: () => base44.entities.Evaluation.list('-created_date'),
    enabled: !!user
  });

  const managerEmployees = employees.filter(e => e.department === 'jefe_directo');

  const uploadEvaluationMutation = useMutation({
    mutationFn: async (data) => {
      const employee = employees.find(e => e.email === data.employee_email);
      if (!employee) throw new Error('Empleado no encontrado');
      
      const managerEmail = data.manual_manager_email || employee.manager_email;
      const manager = employees.find(e => e.email === managerEmail);

      const evaluation = await base44.entities.Evaluation.create({
        employee_email: employee.email,
        employee_name: employee.full_name,
        employee_department: employee.department,
        manager_email: managerEmail || null,
        manager_name: manager?.full_name || null,
        month: selectedMonth,
        position: employee.position,
        initial_upload_date: new Date().toISOString(),
        status: 'subida'
      });

      await base44.integrations.Core.SendEmail({
        to: employee.email,
        subject: `Nueva evaluación disponible - ${selectedMonth}`,
        body: `Hola ${employee.full_name},\n\nTienes una nueva evaluación de desempeño disponible para el mes ${selectedMonth}.\n\nIngresa al sistema y completa tu autoevaluación.\n\nSaludos,\nRecursos Humanos - ARCFIRE`
      });

      return evaluation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['allEvaluations']);
      toast.success('Evaluación subida y notificación enviada');
      setIsDialogOpen(false);
      setFormData({ employee_email: '', initial_file_url: '', manual_manager_email: '' });
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    }
  });

  const updateManagerMutation = useMutation({
    mutationFn: async ({ evaluationId, managerEmail }) => {
      const manager = employees.find(e => e.email === managerEmail);
      
      await base44.entities.Evaluation.update(evaluationId, {
        manager_email: managerEmail,
        manager_name: manager?.full_name || null
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['allEvaluations']);
      toast.success('Jefe directo actualizado');
      setIsEditManagerDialogOpen(false);
      setEditingEvaluation(null);
      setNewManagerEmail('');
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    uploadEvaluationMutation.mutate(formData);
  };

  const handleEditManager = (evaluation) => {
    setEditingEvaluation(evaluation);
    setNewManagerEmail(evaluation.manager_email || '');
    setIsEditManagerDialogOpen(true);
  };

  const handleUpdateManager = (e) => {
    e.preventDefault();
    updateManagerMutation.mutate({
      evaluationId: editingEvaluation.id,
      managerEmail: newManagerEmail
    });
  };

  const statusConfig = {
    subida: { color: 'bg-blue-100 text-blue-700', icon: Upload, label: 'Subida por RRHH' },
    autoevaluada: { color: 'bg-amber-100 text-amber-700', icon: Clock, label: 'Autoevaluada' },
    verificada: { color: 'bg-green-100 text-green-700', icon: CheckCircle2, label: 'Verificada por Jefe' }
  };

  const activeEmployees = employees.filter(e => 
    (e.department === 'administrativo' || e.department === 'operativo') && e.is_active !== false
  );

  // Agrupar empleados únicos con evaluaciones
  const employeesWithEvaluations = activeEmployees.map(emp => {
    const empEvals = evaluations.filter(e => e.employee_email === emp.email);
    const latestEval = empEvals.sort((a, b) => b.month.localeCompare(a.month))[0];
    return {
      ...emp,
      evaluationCount: empEvals.length,
      latestMonth: latestEval?.month,
      latestStatus: latestEval?.status,
      hasEvaluations: empEvals.length > 0
    };
  }).filter(e => e.hasEvaluations);

  const handleOpenProfile = (employee) => {
    setSelectedEmployee(employee);
    setIsProfileDialogOpen(true);
  };

  if (!user) {
    return null;
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Acceso restringido</h2>
            <p className="text-slate-500">Solo RRHH puede gestionar evaluaciones.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 overflow-x-hidden">
        <div className="flex flex-wrap gap-3 justify-between items-start mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Gestión de Evaluaciones</h1>
            <p className="text-slate-600 mt-1">Subir evaluaciones mensuales para empleados</p>
          </div>
          <Button onClick={() => setIsDialogOpen(true)} className="bg-red-600 hover:bg-red-700">
            <Upload className="w-4 h-4 mr-2" />
            Subir nueva evaluación
          </Button>
        </div>

        <Card className="border-0 shadow-sm mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Evaluaciones por estado</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-600 font-medium">Subidas</p>
                <p className="text-3xl font-bold text-blue-700">
                  {evaluations.filter(e => e.status === 'subida').length}
                </p>
              </div>
              <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                <p className="text-sm text-amber-600 font-medium">Autoevaluadas</p>
                <p className="text-3xl font-bold text-amber-700">
                  {evaluations.filter(e => e.status === 'autoevaluada').length}
                </p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                <p className="text-sm text-green-600 font-medium">Verificadas</p>
                <p className="text-3xl font-bold text-green-700">
                  {evaluations.filter(e => e.status === 'verificada').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Empleado</TableHead>
                  <TableHead>Evaluaciones</TableHead>
                  <TableHead>Última</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Score Final</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employeesWithEvaluations.map((employee) => {
                  const empEvals = evaluations.filter(e => e.employee_email === employee.email);
                  const latestEval = empEvals.sort((a, b) => b.month.localeCompare(a.month))[0];
                  const managerPct = latestEval?.manager_score_pct;
                  const level = managerPct ? getScoreLevel(managerPct) : null;
                  return (
                  <TableRow 
                    key={employee.id} 
                    className="cursor-pointer hover:bg-slate-50"
                    onClick={() => handleOpenProfile(employee)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-100 to-red-200 flex items-center justify-center">
                          <span className="text-sm font-bold text-red-700">
                            {employee.full_name?.charAt(0) || 'E'}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium">{employee.full_name}</p>
                          <p className="text-xs text-slate-500 capitalize">{employee.position}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-medium">
                        {employee.evaluationCount}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{employee.latestMonth}</TableCell>
                    <TableCell>
                      <EvaluationProgressTracker status={employee.latestStatus} />
                    </TableCell>
                    <TableCell>
                      {managerPct && level ? (
                        <span className={`font-bold ${level.color}`}>
                          <Star className="w-3 h-3 inline mr-1" />{managerPct}%
                        </span>
                      ) : <span className="text-slate-400 text-sm">—</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenProfile(employee);
                        }}
                      >
                        Ver Historial
                      </Button>
                    </TableCell>
                  </TableRow>
                  );
                })}
                {employeesWithEvaluations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-slate-500">
                      No hay empleados con evaluaciones
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Dialog para crear nueva evaluación */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Subir nueva evaluación - {selectedMonth}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Mes de evaluación</Label>
                <Input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label>Empleado</Label>
                <Select
                  value={formData.employee_email}
                  onValueChange={(value) => setFormData({ ...formData, employee_email: value })}
                  required
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Seleccionar empleado" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeEmployees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.email}>
                        {emp.full_name} ({emp.position}) - {emp.department}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Jefe Directo (opcional - anular jefe asignado)</Label>
                <Select
                  value={formData.manual_manager_email}
                  onValueChange={(value) => setFormData({ ...formData, manual_manager_email: value })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Usar jefe asignado en perfil" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>Usar jefe asignado en perfil</SelectItem>
                    {managerEmployees.map((mgr) => (
                      <SelectItem key={mgr.id} value={mgr.email}>
                        {mgr.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Subir archivo de evaluación (Excel)</Label>
                <Input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                  disabled={uploadingFile}
                  required
                  className="mt-1"
                />
                {formData.initial_file_url && (
                  <p className="text-sm text-green-600 mt-1">✓ Archivo subido</p>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" className="bg-red-600 hover:bg-red-700">
                  <Upload className="w-4 h-4 mr-2" />
                  Subir evaluación
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Dialog de perfil de empleado */}
        <EmployeeProfileDialog
          isOpen={isProfileDialogOpen}
          onClose={() => setIsProfileDialogOpen(false)}
          employee={selectedEmployee}
          evaluations={evaluations}
          onEditManager={handleEditManager}
        />

        {/* Dialog para editar jefe directo */}
        <Dialog open={isEditManagerDialogOpen} onOpenChange={setIsEditManagerDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cambiar Jefe Directo</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleUpdateManager} className="space-y-4">
              <div>
                <Label>Empleado</Label>
                <Input value={editingEvaluation?.employee_name || ''} disabled className="mt-1" />
              </div>

              <div>
                <Label>Nuevo Jefe Directo</Label>
                <Select
                  value={newManagerEmail}
                  onValueChange={setNewManagerEmail}
                  required
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Seleccionar jefe directo" />
                  </SelectTrigger>
                  <SelectContent>
                    {managerEmployees.map((mgr) => (
                      <SelectItem key={mgr.id} value={mgr.email}>
                        {mgr.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsEditManagerDialogOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" className="bg-red-600 hover:bg-red-700">
                  Actualizar
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}