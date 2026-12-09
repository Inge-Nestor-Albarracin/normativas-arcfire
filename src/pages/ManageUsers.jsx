import React, { useState, useEffect } from 'react';
import { departmentLabel } from '@/lib/departments';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import CompanySelector from '@/components/companies/CompanySelector';
import CompanyBadges from '@/components/companies/CompanyBadges';
import { ACCESS_LEVELS, COMPANY_IDS, accessLevelLabel, validateAccess } from '@/lib/companies';
import { useAuth } from '@/lib/AuthContext';
import useManagedPeople from '@/components/users/useManagedPeople';
import PeopleTableStatus from '@/components/users/PeopleTableStatus';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createPageUrl } from '@/utils';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  Pencil,
  Search,
  User,
  AlertCircle,
  Building2,
  Mail,
  ExternalLink,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';

export default function ManageUsers() {
  const { user, isLoadingAuth } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('user');
  const [userToDelete, setUserToDelete] = useState(null);
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    department: '',
    position: '',
    manager_email: '',
    evaluation_day: 1,
    access_level: '',
    companies: []
  });

  useEffect(() => {
    // Auto-invite RRHH user
    const inviteRRHH = async () => {
      try {
        await base44.users.inviteUser('auxgestionhumana@grouptso.com', 'admin');
      } catch (error) {
        // User might already exist, ignore error
      }
    };
    inviteRRHH();
  }, []);

  const { data: users = [], isLoading, isError, error, refetch, isFetching } = useManagedPeople(user);

  // Acceso por empresa de cada persona (solo un admin puede leer y escribir CompanyAccess).
  const { data: accessRecords = [] } = useQuery({
    queryKey: ['company-access'],
    queryFn: () => base44.entities.CompanyAccess.list('-updated_date', 1000),
    enabled: user?.role === 'admin',
  });
  const accessByEmail = Object.fromEntries(accessRecords.map((a) => [a.user_email?.toLowerCase(), a]));
  const accessFor = (email) => accessByEmail[email?.toLowerCase()];

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, email, data, access }) => {
      await base44.entities.User.update(id, data);
      if (access) {
        const existing = accessFor(email);
        const record = { user_email: email, access_level: access.access_level, companies: access.companies, updated_by_email: user.email };
        if (existing) await base44.entities.CompanyAccess.update(existing.id, record);
        else await base44.entities.CompanyAccess.create(record);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['company-access'] });
      toast.success('Usuario actualizado');
      setIsDialogOpen(false);
      setEditingUser(null);
    },
    onError: () => {
      toast.error('No se pudo guardar. Revisa los datos e intenta de nuevo.');
    }
  });

  const inviteUserMutation = useMutation({
    mutationFn: async ({ email, role }) => {
      await base44.users.inviteUser(email, role);
    },
    onSuccess: () => {
      toast.success('Invitación enviada exitosamente');
      setInviteEmail('');
      setInviteRole('user');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => {
      toast.error('Error al enviar invitación');
    }
  });

  const handleEdit = (targetUser) => {
    setEditingUser(targetUser);
    setFormData({
      department: targetUser.department || '',
      position: targetUser.position || '',
      manager_email: targetUser.manager_email || 'none',
      evaluation_day: targetUser.evaluation_day || 1,
      access_level: accessFor(targetUser.email)?.access_level || '',
      companies: accessFor(targetUser.email)?.companies || []
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingUser) {
      const { access_level, companies, ...userFields } = formData;
      const dataToSave = {
        ...userFields,
        manager_email: userFields.manager_email === 'none' ? '' : userFields.manager_email,
      };
      // Los administradores ven todo; para el resto el acceso por empresa es obligatorio.
      let access = null;
      if (editingUser.role !== 'admin') {
        const accessError = validateAccess(access_level, companies);
        if (accessError) {
          toast.error(accessError);
          return;
        }
        access = { access_level, companies };
      }
      updateUserMutation.mutate({
        id: editingUser.id,
        email: editingUser.email,
        data: dataToSave,
        access
      });
    }
  };

  const handleInvite = (e) => {
    e.preventDefault();
    if (inviteEmail) {
      inviteUserMutation.mutate({ email: inviteEmail, role: inviteRole });
    }
  };

  const deleteUserMutation = useMutation({
    mutationFn: (id) => base44.entities.User.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('Usuario eliminado');
      setUserToDelete(null);
    },
    onError: (error) => {
      toast.error('Error al eliminar el usuario: ' + (error.message || ''));
      setUserToDelete(null);
    }
  });

  const handleDelete = (targetUser) => {
    setUserToDelete(targetUser);
  };

  const confirmDelete = () => {
    if (userToDelete) {
      deleteUserMutation.mutate(userToDelete.id);
    }
  };

  const search = searchTerm.trim().toLowerCase();
  const filteredUsers = users.filter(u => !search ||
    u.full_name?.toLowerCase().includes(search) ||
    u.email?.toLowerCase().includes(search)
  );

  const managers = users.filter(u => u.department === 'jefe_directo');

  if (isLoadingAuth || !user) {
    return <div className="py-12 text-center text-muted-foreground" role="status">Cargando personas...</div>;
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Acceso restringido</h2>
            <p className="text-slate-500">Solo los administradores pueden gestionar usuarios.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Gestión de Personas</h1>
            <p className="text-slate-600 mt-1">Administrar usuarios y asignar departamentos</p>
          </div>
        </div>

        {/* Invite Card */}
        <Card className="mb-6 border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-600" />
              Invitar nueva persona
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <Input
                  type="email"
                  placeholder="correo@empresa.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger className="w-full md:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Persona</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                </SelectContent>
              </Select>
              <Button type="submit" className="bg-red-600 hover:bg-red-700">
                <Mail className="w-4 h-4 mr-2" />
                Enviar invitación
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Search */}
        <Card className="mb-6 border-0 shadow-sm">
          <CardContent className="py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Buscar por nombre o email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card className="border-0 shadow-lg">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Persona</TableHead>
                  <TableHead>Departamento</TableHead>
                  <TableHead>Cargo</TableHead>
                  <TableHead>Jefe Directo</TableHead>
                  <TableHead>Empresas</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!isLoading && !isError && filteredUsers.map((u) => (
                  <TableRow key={u.id} className="hover:bg-slate-50/50">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center">
                          <User className="w-5 h-5 text-slate-500" />
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{u.full_name || 'Sin nombre'}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {u.department ? (
                        <Badge variant="outline" className="capitalize">
                          <Building2 className="w-3 h-3 mr-1" />
                          {departmentLabel(u.department)}
                        </Badge>
                      ) : (
                        <span className="text-slate-400 text-sm">Sin asignar</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-slate-600">{u.position || '-'}</span>
                    </TableCell>
                    <TableCell>
                      {u.manager_email ? (
                        <span className="text-slate-600 text-sm">
                          {users.find(m => m.email === u.manager_email)?.full_name || u.manager_email}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {u.role === 'admin' ? (
                        <span className="text-slate-500 text-sm">Todas (admin)</span>
                      ) : (
                        <div title={accessLevelLabel(accessFor(u.email)?.access_level)}>
                          <CompanyBadges companies={accessFor(u.email)?.companies} />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'}>
                        {u.role === 'admin' ? 'Admin' : 'Usuario'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={createPageUrl(`EmployeeProfile?email=${u.email}`)}>
                          <Button variant="ghost" size="sm">
                            <ExternalLink className="w-4 h-4 mr-1" />
                            Ver perfil
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(u)}
                        >
                          <Pencil className="w-4 h-4 mr-1" />
                          Editar
                        </Button>
                        {u.email !== user.email && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleDelete(u)}
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Eliminar
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                <PeopleTableStatus
                  loading={isLoading}
                  error={error}
                  count={filteredUsers.length}
                  searchTerm={searchTerm}
                  onRetry={() => refetch()}
                  retrying={isFetching}
                />
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar información de la persona</DialogTitle>
            </DialogHeader>
            {editingUser && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="font-medium">{editingUser.full_name}</p>
                  <p className="text-sm text-slate-500">{editingUser.email}</p>
                </div>

                <div>
                  <Label>Tipo de persona</Label>
                  <Select
                    value={formData.department}
                    onValueChange={(value) => setFormData({ ...formData, department: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="administrativo">Administrativo</SelectItem>
                      <SelectItem value="operativo">Operativo</SelectItem>
                      <SelectItem value="jefe_directo">Jefe Directo</SelectItem>
                      <SelectItem value="contable">Contable</SelectItem>
                      <SelectItem value="gestion_humana">Gestión Humana</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="position">Cargo</Label>
                  <Input
                    id="position"
                    value={formData.position}
                    onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                    placeholder="Ej: Analista de RRHH"
                  />
                </div>

                {formData.department !== 'jefe_directo' && (
                  <>
                    <div>
                      <Label>Jefe Directo</Label>
                      <Select
                        value={formData.manager_email}
                        onValueChange={(value) => setFormData({ ...formData, manager_email: value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccionar jefe directo" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Sin asignar</SelectItem>
                          {managers.map((manager) => (
                            <SelectItem key={manager.id} value={manager.email}>
                              {manager.full_name || manager.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="evaluation_day">Día del mes para recordatorio de evaluación</Label>
                      <Input
                        id="evaluation_day"
                        type="number"
                        min="1"
                        max="28"
                        value={formData.evaluation_day}
                        onChange={(e) => setFormData({ ...formData, evaluation_day: parseInt(e.target.value) })}
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Día del mes (1-28) en que recibirá el recordatorio por correo
                      </p>
                    </div>
                  </>
                )}

                {editingUser.role === 'admin' ? (
                  <p className="text-sm text-slate-500 rounded-lg bg-slate-50 p-3">Los administradores tienen acceso a las tres empresas.</p>
                ) : (
                  <div className="space-y-3 rounded-lg border border-slate-200 p-3">
                    <div>
                      <Label>Nivel de acceso por empresa *</Label>
                      <Select
                        value={formData.access_level}
                        onValueChange={(value) => setFormData({
                          ...formData,
                          access_level: value,
                          companies: value === 'administrativo' ? COMPANY_IDS : formData.companies
                        })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccionar nivel" />
                        </SelectTrigger>
                        <SelectContent>
                          {ACCESS_LEVELS.map((level) => (
                            <SelectItem key={level.value} value={level.value}>{level.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Empresas</Label>
                      <div className="mt-2">
                        <CompanySelector
                          idPrefix="user-company"
                          value={formData.companies}
                          onChange={(companies) => setFormData({ ...formData, companies })}
                          disabled={formData.access_level === 'administrativo'}
                        />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Solo verá capacitaciones y documentos de estas empresas.</p>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" className="bg-red-600 hover:bg-red-700" disabled={updateUserMutation.isPending}>
                    Guardar cambios
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar usuario?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción no se puede deshacer. Se eliminará permanentemente a
                <strong> {userToDelete?.full_name || userToDelete?.email}</strong> del sistema.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className="bg-red-600 hover:bg-red-700"
              >
                Sí, eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}