import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { getDefaultRouteForRole } from '@/lib/rbac';
import { AlertCircle, Home } from 'lucide-react';
import { useLocation } from 'wouter';

export default function NotFound() {
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();

  const homeRoute = isAuthenticated ? getDefaultRouteForRole(user?.role) : '/login';

  return (
    <main
      id="main-content"
      className="min-h-screen w-full flex items-center justify-center bg-background px-4"
    >
      <Card className="w-full max-w-lg border-border shadow-sm">
        <CardContent className="pt-8 pb-8 text-center">
          <div className="flex justify-center mb-6">
            <div className="rounded-full bg-primary/10 p-4">
              <AlertCircle className="h-12 w-12 text-primary" aria-hidden="true" />
            </div>
          </div>

          <p className="text-sm font-semibold uppercase tracking-wider text-primary mb-1">
            Erro 404
          </p>
          <h1 className="text-3xl font-bold text-foreground mb-3">
            Página não encontrada
          </h1>

          <p className="text-muted-foreground mb-8 leading-relaxed">
            A página que você tentou acessar não existe ou foi movida.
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
