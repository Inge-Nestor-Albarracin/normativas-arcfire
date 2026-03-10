import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger } from
"@/components/ui/dropdown-menu";
import {
  GraduationCap,
  Home,
  LayoutDashboard,
  Video,
  Users,
  User,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Shield,
  FileText,
  FolderOpen,
  Receipt,
  UserCircle } from
'lucide-react';
import { cn } from "@/lib/utils";

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const isAdmin = user?.role === 'admin';
  const isManager = user?.department === 'jefe_directo';

  const navigation = [
  { name: 'Inicio', page: 'Home', icon: Home, adminOnly: false, hideForAdmin: true, hideForManager: true },
  { name: 'Solicitudes', page: 'Requests', icon: FileText, adminOnly: false, hideForManager: false },
  { name: 'Documentos', page: 'Documents', icon: FolderOpen, adminOnly: false, hideForManager: false },
  { name: 'Evaluación', page: 'Evaluation', icon: FileText, adminOnly: false, hideForAdmin: true },
  { name: 'Dashboard', page: 'AdminDashboard', icon: LayoutDashboard, adminOnly: true },
  { name: 'Evaluaciones Admin', page: 'AdminEvaluations', icon: FileText, adminOnly: true },
  { name: 'Capacitaciones', page: 'ManageTrainings', icon: Video, adminOnly: true },
  { name: 'Empleados', page: 'ManageUsers', icon: Users, adminOnly: true },
  { name: 'Facturas', page: 'Facturas', icon: Receipt, adminOnly: false },
  { name: 'Mi Perfil', page: 'EmployeeProfile', icon: UserCircle, adminOnly: false, hideForAdmin: true }];


  const filteredNav = navigation.filter((item) => {
    if (item.adminOnly && !isAdmin) return false;
    if (item.hideForAdmin && isAdmin) return false;
    if (item.hideForManager && isManager) return false;
    return true;
  });

  const handleLogout = async () => {
    await base44.auth.logout();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to={createPageUrl('Home')} className="flex items-center gap-3">
              <img 
                src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/695d33925b5edc8cfca4d44c/0180900fd_Capturadepantalla2024-05-17121406.png" 
                alt="ARCFIRE Logo" 
                className="h-12 w-auto object-contain"
              />
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {filteredNav.map((item) => {const Icon = item.icon;
                  const isActive = currentPageName === item.page;
                  return (
                    <Link key={item.page} to={createPageUrl(item.page)}>
                    <Button
                        variant={isActive ? "secondary" : "ghost"}
                        className={cn(
                          "gap-2",
                          isActive && "bg-red-50 text-red-700"
                        )}>

                      <Icon className="w-4 h-4" />
                      {item.name}
                    </Button>
                  </Link>);

                })}
            </nav>

            {/* User Menu */}
            <div className="flex items-center gap-3">
              {isAdmin &&
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">
                  <Shield className="w-3 h-3" />
                  Admin
                </span>
              }
              {isManager &&
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                  <User className="w-3 h-3" />
                  Jefe
                </span>
              }
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center">
                      <User className="w-4 h-4 text-slate-500" />
                    </div>
                    <span className="hidden sm:inline">{user?.full_name?.split(' ')[0]}</span>
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-3 py-2">
                    <p className="font-medium text-slate-900">{user?.full_name}</p>
                    <p className="text-xs text-slate-500">{user?.email}</p>
                    <p className="text-xs text-slate-500 capitalize mt-1">
                      {user?.department || 'Sin departamento'}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 cursor-pointer">
                    <LogOut className="w-4 h-4 mr-2" />
                    Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Mobile menu button */}
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setIsMenuOpen(!isMenuOpen)}>

                {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen &&
        <div className="md:hidden border-t border-gray-200 bg-white">
            <nav className="px-4 py-3 space-y-1">
              {filteredNav.map((item) => {
              const Icon = item.icon;
              const isActive = currentPageName === item.page;
              return (
                <Link
                  key={item.page}
                  to={createPageUrl(item.page)}
                  onClick={() => setIsMenuOpen(false)}>

                    <Button
                    variant={isActive ? "secondary" : "ghost"}
                    className={cn(
                      "w-full justify-start gap-2",
                      isActive && "bg-red-50 text-red-700"
                    )}>

                      <Icon className="w-4 h-4" />
                      {item.name}
                    </Button>
                  </Link>);

            })}
            </nav>
          </div>
        }
      </header>

      {/* Main Content */}
      <main>
        {children}
      </main>

      {/* Footer */}
      <footer className="mt-auto py-6 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
            <p>© {new Date().getFullYear()} CapacitaRH - Sistema de Gestión de Capacitaciones ISO 9001</p>
            <p>Recursos Humanos</p>
          </div>
        </div>
      </footer>
    </div>);

}