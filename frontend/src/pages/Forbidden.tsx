import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { getDefaultRouteForRole, ROLE_LABELS } from '@/lib/rbac';
import { Home, ShieldAlert } from 'lucide-react';
import { useLocation } from 'wouter';

export default function Forbidden() {
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();

  const homeRoute = isAuthenticated ? getDefaultRouteForRole(user?.role) : '/login';
  const roleLabel = user?.role ? ROLE_LABELS[user.role] : null;

  return (
    <main
      id="main-content"
      className="min-h-screen w-full flex items-center justify-center bg-background px-4"
    >
      <Card className="w-full max-w-lg border-border shadow-sm">
        <CardContent className="pt-8 pb-8 text-center">
          <div className="flex justify-center mb-6">
            <div className="rounded-full bg-destructive/10 p-4">
              <ShieldAlert className="h-12 w-12 text-destructive" aria-hidden="true" />
            </div>
          </div>

          <p className="text-sm font-semibold uppercase tracking-wider text-destructive mb-1">
            Erro 403
          </p>
          <h1 className="text-3xl font-bold text-foreground mb-3">
            Acesso Negado
          </h1>

          <p className="text-muted-foreground mb-2 leading-relaxed">
            Seu perfil atual{roleLabel ? ` (${roleLabel})` : ''} não possui permissão para acessar esta página.
          </p>
          <p className="text-sm text-muted-foreground mb-8">
            Caso precise de acesso adicional, solicite revisão de perfil ao administrador do sistema.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button onClick={() => setLocation(homeRoute)}>
              <Home className="w-4 h-4 mr-2" aria-hidden="true" />
              Voltar para o início
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
