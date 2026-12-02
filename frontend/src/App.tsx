import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider } from "./contexts/AuthContext";
import { useAuth } from "./hooks/useAuth";
import Forbidden from "@/pages/Forbidden";
import type { Role } from "./types/auth";

const NotFound = lazy(() => import("@/pages/NotFound"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Doctors = lazy(() => import("@/pages/Doctors"));
const Patients = lazy(() => import("@/pages/Patients"));
const PatientDetail = lazy(() => import("@/pages/PatientDetail"));
const Appointments = lazy(() => import("@/pages/Appointments"));
const AttendanceWorkspace = lazy(() => import("@/pages/AttendanceWorkspace"));
const MedicalRecords = lazy(() => import("@/pages/MedicalRecords"));
const Prescriptions = lazy(() => import("@/pages/Prescriptions"));
const Certificates = lazy(() => import("@/pages/Certificates"));
const Specialties = lazy(() => import("@/pages/Specialties"));
const Insurance = lazy(() => import("@/pages/Insurance"));
const Users = lazy(() => import("@/pages/Users"));
const Availability = lazy(() => import("@/pages/Availability"));
const Audit = lazy(() => import("@/pages/Audit"));
const ClinicalAI = lazy(() => import("@/pages/ClinicalAI"));
const Login = lazy(() => import("@/pages/Login"));

const OPERATIONAL_ALL: Role[] = ['ROLE_FUNCIONARIO', 'ROLE_MEDICO', 'ROLE_AUDITOR', 'ROLE_GESTOR'];
const NON_MEDICO_OPERATIONAL: Role[] = ['ROLE_FUNCIONARIO', 'ROLE_AUDITOR', 'ROLE_GESTOR'];
const CLINICAL_RECORDS_ROLES: Role[] = ['ROLE_MEDICO', 'ROLE_AUDITOR', 'ROLE_GESTOR'];
const GOVERNANCE_ROLES: Role[] = ['ROLE_AUDITOR', 'ROLE_GESTOR'];

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-screen items-center justify-center bg-background text-sm text-muted-foreground"
    >
      Carregando...
    </div>
  );
}

function DashboardRoute({ component: Component }: { component: React.ComponentType }) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Redirect to="/login" />;
  if (user?.role === 'ROLE_ADMIN') return <Redirect to="/users" />;
  if (user?.role === 'ROLE_AUDITOR') return <Redirect to="/audit" />;
  return <Component />;
}

export function RoleRoute({
  allowedRoles,
  component: Component,
}: {
  allowedRoles: Role[];
  component: React.ComponentType;
}) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Redirect to="/login" />;
  if (!user?.role || !allowedRoles.includes(user.role)) {
    return <Forbidden />;
  }
  return <Component />;
}

function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/" component={() => <DashboardRoute component={Dashboard} />} />
        <Route path="/users" component={() => <RoleRoute allowedRoles={['ROLE_ADMIN']} component={Users} />} />
        <Route path="/doctors" component={() => <RoleRoute allowedRoles={NON_MEDICO_OPERATIONAL} component={Doctors} />} />
        <Route path="/patients" component={() => <RoleRoute allowedRoles={OPERATIONAL_ALL} component={Patients} />} />
        <Route path="/patients/:id" component={() => <RoleRoute allowedRoles={OPERATIONAL_ALL} component={PatientDetail} />} />
        <Route path="/appointments" component={() => <RoleRoute allowedRoles={OPERATIONAL_ALL} component={Appointments} />} />
        <Route path="/appointments/:id/attend" component={() => <RoleRoute allowedRoles={['ROLE_MEDICO']} component={AttendanceWorkspace} />} />
        <Route path="/medical-records" component={() => <RoleRoute allowedRoles={CLINICAL_RECORDS_ROLES} component={MedicalRecords} />} />
        <Route path="/prescriptions" component={() => <RoleRoute allowedRoles={OPERATIONAL_ALL} component={Prescriptions} />} />
        <Route path="/certificates" component={() => <RoleRoute allowedRoles={OPERATIONAL_ALL} component={Certificates} />} />
        <Route path="/specialties" component={() => <RoleRoute allowedRoles={NON_MEDICO_OPERATIONAL} component={Specialties} />} />
        <Route path="/insurance" component={() => <RoleRoute allowedRoles={NON_MEDICO_OPERATIONAL} component={Insurance} />} />
        <Route path="/availability" component={() => <RoleRoute allowedRoles={OPERATIONAL_ALL} component={Availability} />} />
        <Route path="/audit" component={() => <RoleRoute allowedRoles={GOVERNANCE_ROLES} component={Audit} />} />
        <Route path="/clinical-ai" component={() => <RoleRoute allowedRoles={['ROLE_MEDICO']} component={ClinicalAI} />} />
        <Route path="/403" component={Forbidden} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
