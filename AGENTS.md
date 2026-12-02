# AGENTS.md

## Run Commands

```bash
# Start fullstack stack locally (MySQL + backend + frontend)
docker compose --env-file backend/.env up --build

# Start only MySQL for local backend/frontend dev
docker compose --env-file backend/.env up -d db

# Run backend locally
cd backend
./mvnw spring-boot:run

# Run backend tests (fast unit/slice/H2)
cd backend
./mvnw test

# Run backend tests + MySQL 8.0 Testcontainers IT (*IT.java, requires Docker)
cd backend
./mvnw verify

# Run frontend dev server, tests, typecheck and build
cd frontend
npm install
npm run dev
npm test
npm run check
npm run build
npm run test:e2e   # Playwright; sobe backend e frontend sozinho (ver docs/TESTES.md)
```

## Architecture

- **Backend**: Spring Boot 3.5.4, Java 17, Maven
- **Frontend**: React 19, TypeScript 5.6, Vite 7, Tailwind CSS v4, shadcn/ui, wouter
- **Database**: MySQL 8.0 on port 3307 locally (`db:3306` inside Docker network)
- **Migrations**: Flyway in `backend/src/main/resources/db/migration/` (`ddl-auto=validate`)
- **Auth**: JWT via `/auth/login` (public); all other endpoints require Bearer token + RBAC (`@PreAuthorize`)
- **Soft deletes**: Clinical/operational entities use `ativo` field, not physical deletes
- **Pagination**: 10 records per page by default (20 in specialties and audit endpoints; 100 in available doctors selector)
- **API Docs**: Swagger UI at `/swagger-ui.html` (enabled in local dev, disabled in production VPS)
- **Production & CI/CD**: Cliniara frontend on Vercel; APIs + MySQL + Caddy HTTPS reverse proxy on VPS (`docker-compose.prod.yml`, `deploy/Caddyfile`, `.github/workflows/deploy.yml`, see `docs/DEPLOY_VPS.md` for active hosts and migration)

## Entry Points

- `com.cliniara.api.ApiApplication` - main class
- Controllers (18): `AutenticacaoController`, `MedicoController`, `MedicoConvenioController`, `PacientesController`, `AlergiaPacienteController`, `ConsultaController`, `DisponibilidadeMedicoController`, `BloqueioAgendaController`, `ProntuarioController`, `PrescricaoController`, `AtestadoController`, `ConvenioController`, `ConvenioPacienteController`, `AuditoriaController`, `EspecialidadeController`, `IaController`, `EnderecoController`, `DashboardController`

## Migrations applied

V1–V28 applied (next: V29)

## Tests

331 unit/slice tests passing no backend (`./mvnw test`) + 6 Testcontainers MySQL 8.0 integration tests (`*IT.java` via `./mvnw verify`, obrigatório no CI).
67 tests passing no frontend (`npm test` em `frontend/`).
9 E2E tests (Playwright, `frontend/e2e/`): `npm run test:e2e` from `frontend/`.
CI workflow (`.github/workflows/deploy.yml`) runs backend unit + MySQL Testcontainers IT (`./mvnw verify`), frontend tests, `npm run check`, `npm run build` (job `test`) and the E2E suite against MySQL 8.0 (job `e2e`) on every push/PR to `main`; deploy requires both.

- Unit/context/security/client: `ApiApplicationTests` (1), `ExclusaoLogicaPersistenciaIntegrationTest` (4), `AgendaDeConsultasTest` (43), `AgendaSlotsServiceTest` (2), `BloqueioAgendaServiceTest` (5), `AlergiaPacienteServiceTest` (4), `CpfValidoValidatorTest` (4), `MedicoServiceTest` (3), `ProntuarioServiceTest` (15), `EspecialidadeServiceTest` (8), `UsuarioServiceTest` (11), `IaServiceTest` (6), `DashboardServiceTest` (5), `BuscaUtilTest` (2), `AuditoriaProntuarioAspectTest` (4), `SecurityFillterTest` (4), `RateLimitFilterTest` (5), `ConsultaCepServiceTest` (10), `RestClientCepClientTest` (7)
- Controller (`@WebMvcTest`): `ConsultaControllerTest` (22), `BloqueioAgendaControllerTest` (5), `MedicoControllerTest` (10), `PacientesControllerTest` (12), `AlergiaPacienteControllerTest` (6), `ProntuarioControllerTest` (29), `PrescricaoControllerTest` (15), `AtestadoControllerTest` (11), `EspecialidadeControllerTest` (10), `AutenticacaoControllerTest` (18), `ConvenioControllerTest` (10), `ConvenioPacienteControllerTest` (6), `MedicoConvenioControllerTest` (6), `DisponibilidadeMedicoControllerTest` (9), `AuditoriaControllerTest` (4), `EnderecoControllerTest` (8), `DashboardControllerTest` (7)
- Integration MySQL 8.0 (`*IT.java`, Testcontainers): `FlywaySchemaValidationMySqlIT` (2), `AgendaOperacionalMySqlIT` (2), `AtendimentoIntegradoMySqlIT` (1), `VinculoMedicoUsuarioConcorrenciaMySqlIT` (1)
- Frontend (Vitest, `frontend/`: `npm test`): 67 testes em 20 arquivos (`FuncionarioDashboard.test.tsx` 7, `Users.test.tsx` 7, `Appointments.test.tsx` 7, `MedicalRecords.test.tsx` 6, `axios.test.ts` 5, `Patients.cep.test.tsx` 4, `Doctors.cep.test.tsx` 3, `AuthContext.test.tsx` 3, `Login.test.tsx` 3, `Forbidden.test.tsx` 3, `useClinicalDraftGuard.test.ts` 3, `AsyncCombobox.test.tsx` 2, `Audit.test.tsx` 2, `PatientDetail.test.tsx` 2, `ErrorState.test.tsx` 2, `cep.test.ts` 2, `cpf.test.ts` 2, `GestorDashboard.test.tsx` 2, `Availability.test.tsx` 1, `AttendanceWorkspace.test.tsx` 1)
- See `docs/TESTES.md` for full strategy

## Gotchas

- `backend/.env` file must exist for local backend configuration and local Docker Compose (`DB_PASSWORD=root`)
- `backend/.env.example` contains development-only defaults; copy it to `backend/.env` and replace secrets outside local dev
- Production VPS uses `docker-compose.prod.yml` and Caddy strips `/api` via `handle_path /api/*`. Use `.env.production.example` for new installations only; preserve the current `.env` when migrating (see `docs/DEPLOY_VPS.md`).
- Fullstack local Docker Compose publishes frontend on `${FRONTEND_PORT:-3000}` and backend on `${BACKEND_PORT:-8080}`
- `JWT_SECRET` must be configured (at least 32 characters)
- `CEP_API_BASE_URL` (default: `http://localhost:8081` locally; `http://consultacep:8080` in prod Compose) e `CEP_API_KEY` configuram o consumo backend-to-backend da API `Consultar-Cep`
- Endpoint `GET /enderecos/cep/{cep}` requer `ROLE_FUNCIONARIO` ou `ROLE_ADMIN`
- Test database uses H2 in-memory with `spring.flyway.enabled=false` and `ddl-auto=create-drop`
- `SecurityFillter` and `RateLimitFilter` have `FilterRegistrationBean` disabling auto-registration — never remove them (Spring Security 6.5+ requirement)
- `ANTHROPIC_API_KEY` required for `/ia/*` endpoints — app starts without it but calls fail at runtime
- IA endpoints are `ROLE_MEDICO` only — do not change to broader roles
- `RATE_LIMIT_MAX_REQUESTS` (default `10`, falhas `401`/`403` em 15 min) e `RATE_LIMIT_MAX_FLOOD_REQUESTS` (default `100`, teto anti-flood geral em 15 min) controlam o rate limit de `POST /auth/login`; logins válidos não consomem a cota de falhas. Keep the defaults in production
