import { Button } from '@/components/ui/button';
import {
  BarChart3,
  BrainCircuit,
  BookOpen,
  Building2,
  Calendar,
  ClipboardList,
  FileText,
  LogOut,
  Menu,
  Pill,
  ShieldCheck,
  Stethoscope,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { ROLE_LABELS } from '@/lib/rbac';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const allNavItems: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: <BarChart3 className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Usuários', href: '/users', icon: <UserCog className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Médicos', href: '/doctors', icon: <Stethoscope className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Disponibilidade', href: '/availability', icon: <Calendar className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Pacientes', href: '/patients', icon: <Users className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Consultas', href: '/appointments', icon: <ClipboardList className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Prontuários', href: '/medical-records', icon: <BookOpen className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Prescrições', href: '/prescriptions', icon: <Pill className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Atestados', href: '/certificates', icon: <FileText className="h-5 w-5" aria-hidden="true" /> },
  { label: 'IA clínica', href: '/clinical-ai', icon: <BrainCircuit className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Especialidades', href: '/specialties', icon: <Building2 className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Convênios', href: '/insurance', icon: <ClipboardList className="h-5 w-5" aria-hidden="true" /> },
  { label: 'Auditoria LGPD', href: '/audit', icon: <ShieldCheck className="h-5 w-5" aria-hidden="true" /> },
];

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [location] = useLocation();
  const { user, logout } = useAuth();

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const initials = user?.login
    ? user.login.slice(0, 2).toUpperCase()
    : 'CL';

  const navItems = allNavItems.filter(item => {
    if (user?.role === 'ROLE_ADMIN') return item.href === '/users';
    if (user?.role === 'ROLE_GESTOR') {
      return !['/users', '/clinical-ai'].includes(item.href);
    }
    if (user?.role === 'ROLE_AUDITOR') {
      return !['/', '/users', '/clinical-ai'].includes(item.href);
    }
    if (user?.role === 'ROLE_MEDICO') {
      return !['/users', '/doctors', '/specialties', '/insurance', '/audit'].includes(item.href);
    }
    return !['/users', '/audit', '/clinical-ai', '/medical-records'].includes(item.href);
  });

  const isNavActive = (href: string) => {
    if (href === '/') return location === '/';
    return location === href || location.startsWith(`${href}/`);
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Skip link para navegação por teclado */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Pular para o conteúdo principal
      </a>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Menu lateral"
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 transform bg-sidebar transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="h-16 flex items-center justify-between border-b border-sidebar-border px-4 shrink-0">
            <div className="flex items-center">
              <img
                src="/imagens/cliniara-logo.png"
                alt="Cliniara — Sistema Clínico"
                className="h-12 w-auto max-w-[192px] object-contain"
              />
            </div>
            <button
              type="button"
              aria-label="Fechar menu de navegação"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Navigation */}
          <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto px-4 py-6">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors block',
                        active
                          ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                          : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                      )}
                      onClick={() => setSidebarOpen(false)}
                    >
                      {item.icon}
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Footer */}
          <div className="border-t border-sidebar-border p-4">
            <div className="flex items-center gap-3 rounded-lg px-4 py-2 text-sm">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-primary/20" aria-hidden="true">
                <span className="text-xs font-bold text-sidebar-primary">{initials}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-sidebar-foreground truncate">
                  {user?.login ?? 'Usuário'}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {user?.role ? ROLE_LABELS[user.role] : ''}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 w-full justify-start text-muted-foreground hover:text-foreground"
              onClick={logout}
            >
              <LogOut className="h-4 w-4 mr-2" aria-hidden="true" />
              Sair
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-16 border-b border-border bg-card px-6 flex items-center justify-between shrink-0">
          <button
            type="button"
            aria-label="Abrir menu de navegação"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
          <div className="flex-1" />
          <div className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString('pt-BR', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </div>
        </header>

        {/* Content */}
        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto focus:outline-none">
          <div className="container py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
