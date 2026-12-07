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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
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
  UserCircle,
  Trophy,
  Newspaper,
} from 'lucide-react';
import { cn } from "@/lib/utils";
import { useQuery } from '@tanstack/react-query';
import CompanyLogos from '@/components/companies/CompanyLogos';
import { fetchMyCompanyAccess } from '@/api/companyContent';

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);
      } catch (err) {
        // Si la sesión expiró o hay error de auth, redirigir al login
        base44.auth.redirectToLogin(window.location.pathname);
      }
    };
    loadUser();
  }, []);

  const isAdmin = user?.role === 'admin';
  const isManager = user?.department === 'jefe_directo';

  // Logos de las empresas a las que pertenece la persona (las tres si es admin o aún no tiene asignación).
  const { data: myAccess } = useQuery({
    queryKey: ['my-company-access', user?.email],
    queryFn: fetchMyCompanyAccess,
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });
  const myCompanies = myAccess?.companies;

  const navigation = [
    { name: 'Dashboard', page: 'Dashboard', icon: LayoutDashboard, adminOnly: false, hideForManager: false },
    { name: 'Inicio', page: 'Home', icon: Home, adminOnly: false, hideForAdmin: true, hideForManager: true },
    { name: 'Noticias', page: 'News', icon: Newspaper, adminOnly: false, hideForManager: false },
    { name: 'Solicitudes', page: 'Requests', icon: FileText, adminOnly: false, hideForManager: false },
    { name: 'Documentos', page: 'Documents', icon: FolderOpen, adminOnly: false, hideForManager: false },
    { name: 'Evaluación', page: 'Evaluation', icon: FileText, adminOnly: false, hideForAdmin: true },
    { name: 'Dashboard', page: 'AdminDashboard', icon: LayoutDashboard, adminOnly: true },
    { name: 'Evaluaciones Admin', page: 'AdminEvaluations', icon: FileText, adminOnly: true },
    { name: 'Capacitaciones', page: 'ManageTrainings', icon: Video, adminOnly: true },
    { name: 'Personas', page: 'ManageUsers', icon: Users, adminOnly: true },
    { name: 'Persona del Mes', page: 'PersonaDelMes', icon: Trophy, adminOnly: false },
    { name: 'Facturas', page: 'Facturas', icon: Receipt, adminOnly: false },
    { name: 'Mi Perfil', page: 'EmployeeProfile', icon: UserCircle, adminOnly: false, hideForAdmin: true },
  ];

  const filteredNav = navigation.filter((item) => {
    if (item.adminOnly && !isAdmin) return false;
    if (item.hideForAdmin && isAdmin) return false;
    if (item.hideForManager && isManager) return false;
    return true;
  });

  const handleLogout = async () => {
    await base44.auth.logout();
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="p-4 border-b border-slate-200">
        <Link to={createPageUrl('Home')} onClick={() => setIsSidebarOpen(false)}>
          <CompanyLogos companies={myCompanies} />
        </Link>
      </div>

      {/* Nav links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {filteredNav.map((item) => {
          const Icon = item.icon;
          const isActive = currentPageName === item.page;
          return (
            <Link
              key={item.page}
              to={createPageUrl(item.page)}
              onClick={() => setIsSidebarOpen(false)}
            >
              <div
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer",
                  isActive
                    ? "bg-red-50 text-red-600"
                    : "text-slate-500 hover:bg-black/5 hover:text-slate-900"
                )}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {item.name}
              </div>
            </Link>
          );
        })}
      </nav>

      {/* User section */}
      <div className="p-3 border-t border-slate-200">
        <div className="flex items-center gap-3 p-2 rounded-lg">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center flex-shrink-0">
            <User className="w-4 h-4 text-slate-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{user?.full_name}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-1 px-2 py-1 mb-1">
            <Shield className="w-3 h-3 text-purple-500" />
            <span className="text-xs text-purple-600 font-medium">Admin</span>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 mt-1"
          onClick={handleLogout}
        >
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F2F2F7] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-56 flex-col bg-white/80 backdrop-blur-xl border-r border-black/5 flex-shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setIsSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-white/95 backdrop-blur-xl shadow-2xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200">
              <span className="font-semibold text-slate-700">Menú</span>
              <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(false)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top bar — fixed to stay above all scrolling content (Safari/iOS fix) */}
        <header className="md:hidden fixed top-0 left-0 right-0 z-[9999] flex items-center justify-between px-4 h-14 bg-white/80 backdrop-blur-xl border-b border-black/5">
          <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
          <CompanyLogos companies={myCompanies} compact />
          <div className="w-9 pointer-events-none" />
        </header>
        {/* Spacer to offset content below the fixed header */}
        <div className="md:hidden h-14 pointer-events-none flex-shrink-0" />

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}