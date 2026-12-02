# Backlog do Projeto Cliniara

## Visao Geral

Este arquivo centraliza melhorias futuras, correcoes tecnicas mapeadas, pendencias conhecidas e proximas funcionalidades do Cliniara. Itens aqui nao devem ser descritos como implementados em outros documentos ate que sejam entregues e validados.

## Prioridade Alta

*(Todos os itens do Nivel 1 — integridade clinica, alinhamento frontend/auditoria, rebranding Cliniara, ciclo completo da consulta, busca server-side, dashboards agregados e vitrine `README.md` — foram concluidos. Os itens abaixo correspondem a evolucoes futuras do Nivel 2.)*

## Prioridade Media

### Padronizacao de Rotas e Idioma (pt-BR)

- Migrar as rotas da SPA no frontend de ingles para portugues (`/medicos`, `/pacientes`, `/pacientes/:id`, `/consultas`, `/consultas/:id/atendimento`, `/prontuarios`, `/prescricoes`, `/atestados`, `/especialidades`, `/convenios`, `/disponibilidade`, `/usuarios`, `/auditoria`, `/ia-clinica`), alinhando as URLs do navegador ao idioma dos endpoints da API e da interface, com atualizacao coordenada de links internos, sidebar, `getDefaultRouteForRole`, testes Vitest/E2E e documentacao.

### Operacao em Producao (VPS)

- Rotina automatizada de backup criptografado do MySQL fora da VPS + teste periodico de restauracao.
- Endpoint de health/readiness dedicado na API e smoke test automatico pos-deploy no GitHub Actions.

## Prioridade Baixa / Futuro

### IA Clinica Supervisionada

- Melhorar prompts, rastreabilidade de modelo/versao e avaliacao com casos sinteticos.
- Configurar timeouts explicitos, limites de uso/custo e tratamento padronizado de indisponibilidade da API Anthropic.
- Minimizar dados enviados e explicitar na UI o recorte do historico analisado.

### Auditoria e Governanca LGPD

- Filtros por usuario, paciente, periodo, recurso, acao e resultado (sucesso, falha, acesso negado).
- Alertas/monitoramento caso a gravacao de auditoria falhe (hoje excecoes no aspect sao ignoradas silenciosamente para nao interromper o atendimento).
- Exportacao controlada e politica de retencao.

### Documentos Clinicos e Novos Modulos

- Impressao/download em PDF padronizado de prescricoes e atestados, declaracao de comparecimento e rascunho/adendos de prontuario.
- Modulos incrementais de negocio: **Financeiro basico** (particular/recibos), **Notificacoes/Lembretes**, **Solicitacao de exames** e **Lista de espera**.
- UX Mobile aprimorada em tabelas extensas.

## Itens Ja Resolvidos

- Vinculo usuario-medico ao criar `ROLE_MEDICO` + endpoint `GET /auth/medicos-disponiveis` para `ROLE_ADMIN`.
- Bloqueio pessimista transacional no vinculo medico-usuario.
- Matriz principal de permissoes por perfil e separacao do `ROLE_ADMIN` tecnico.
- Integracao com `Consultar-Cep` via gateway backend com `X-API-Key` restrita ao servidor e autopreenchimento em medicos e pacientes.
- Infraestrutura de producao em VPS com Docker Compose, Caddy HTTPS e pipeline CI/CD no GitHub Actions (`docs/DEPLOY_VPS.md`), alem do frontend na Vercel.
- Docker Compose fullstack local com MySQL, backend e frontend Nginx.
- IA clinica no backend e frontend (`ROLE_MEDICO`).
- Auditoria LGPD por recurso clinico (`V25`) para prontuarios, prescricoes e atestados.
- Especialidades migradas de enum para entidade/tabela (`V21`).
- Vulnerabilidades npm no frontend corrigidas via `npm audit fix` (0 vulnerabilidades remanescentes).
- Tratamento dedicado de `ResponseStatusException` em `TratadorDeErros` preservando status HTTP (`400`, `403`, `404`, `409`, `422`) e payload JSON padronizado.
- Persistencia transacional (`@Transactional` + `save()`) em `DisponibilidadeMedicoController` e `MedicoConvenioController`, validada com teste de integracao em banco H2.
- `@ParameterObject` aplicado em todos os parametros `Pageable` dos controllers, protegido por teste reflexivo automatizado.
- E2E smoke tests com Playwright (login, RBAC, cadastros com CEP, disponibilidade, agendamento e vinculo de usuario medico), integrados ao CI como gate do deploy.
- Integridade clinica da agenda e disponibilidade: regras completas de retorno (`consultaOrigemId` com mesmo paciente, mesmo medico/auto-atribuicao, `data > origem`, limite de 30 dias e novo retorno apos cancelamento), elegibilidade de convenio `PLANO` (vinculo ativo e validade da carteirinha) vs `PARTICULAR`, reativacao de vinculo `convenio_pacientes` sem violar unicidade, e validacao de `horaInicio < horaFim` e nao sobreposicao de horarios de disponibilidade.
- Privacidade clinica para `ROLE_FUNCIONARIO`: bloqueio de leitura em `/prontuarios/**` (`403`) e restricao de `/medical-records` a `ROLE_MEDICO`, criacao de `GET /prescricoes/paciente/{pacienteId}` e adaptacao de `Prescriptions.tsx`, `Certificates.tsx` e `FuncionarioDashboard.tsx` sem expor diagnosticos.
- Bloqueio imediato de conta `ROLE_MEDICO` com medico inativado: `403` no login (`DisabledException`) e `401` imediato em JWTs ja emitidos no `SecurityFillter`.
- Alinhamento completo Backend -> Frontend: detalhamento (`GET /prontuarios/{id}`), edicao em 24h (`PUT /prontuarios`) e inativacao administrativa (`DELETE /prontuarios/{id}`) em `MedicalRecords.tsx`; agendamento de retorno (`consultaOrigemId` + campos de apoio em `DadosListagemConsulta`) e `canceladoPor` em `Appointments.tsx`; consulta LGPD por recurso clinico (`GET /auditoria/{recursoTipo}/{recursoId}`) em `Audit.tsx`.
- Navegacao somente-leitura alinhada para `ROLE_AUDITOR` e `ROLE_GESTOR` (mantendo `/audit` como home inicial e liberando consulta de modulos operacionais/clinicos) + remocao dos 4 arquivos legados de template (`mockData.ts`, `Home.tsx`, `ManusDialog.tsx`, `Map.tsx`).
- Expansao da cobertura automatizada: +9 testes Vitest (`MedicalRecords.test.tsx`, `Appointments.test.tsx`, `Audit.test.tsx`) e +2 cenarios E2E Playwright (prontuario/edicao/prescricao por `ROLE_MEDICO` e auditoria/inativacao por `ROLE_AUDITOR`).
- Rebranding profundo para **Cliniara** (`com.cliniara.api`, UI, Docker/Caddy/CI com fallbacks de zero downtime e documentacao interna sincronizada).
- Ciclo completo da consulta (`V26`): 8 status (`AGENDADA`, `CONFIRMADA`, `CHECK_IN`, `EM_ATENDIMENTO`, `CONCLUIDA`, `CANCELADA`, `AUSENTE`, `REAGENDADA`), trilha auditavel em `consulta_historico_status`, reagendamento com vinculo historico (`consultaReagendadaDeId`), regra de 24h restrita ao `PACIENTE`, exigencia de `EM_ATENDIMENTO`/`CONCLUIDA` para prontuario e `CONCLUIDA` para retorno, suporte a `PATCH` no CORS e acoes por perfil no frontend (`Appointments`, `MedicalRecords`, dashboards).
- Protecao na inativacao de medico (`DELETE /medicos/{id}`): bloqueio `409 Conflict` informando a contagem de consultas futuras pendentes ou em atendimento vinculadas ao medico, com exibicao da mensagem na tela `Doctors.tsx` e validacao E2E.
- Busca e filtros server-side nos 4 modulos clinicos (`GET /pacientes?q=`, `GET /medicos?q=&especialidadeId=`, `GET /consultas?q=&status=&medicoId=&dataInicio=&dataFim=` e `GET /prontuarios?q=`) com `BuscaUtil` (`ESCAPE '!'`) e debounce de 300ms no frontend.
- Dashboards agregados no backend (`GET /dashboard/recepcao`, `GET /dashboard/medico`, `GET /dashboard/gestor`) com eliminacao da paginacao em loop e do teto de 100 consultas, alem da nova tela `GestorDashboard.tsx` (home `/` para `ROLE_GESTOR` sem dados clinicos individuais).
- Code splitting por rota com `React.lazy` + `Suspense` em `App.tsx`, reduzindo o bundle principal do Vite de `667.87 kB` para `366.98 kB` (zero warnings de chunk > 500 kB).
- Identidade visual oficial aplicada no frontend (logo horizontal, favicons e `site.webmanifest` em `frontend/public/`) e reescrita completa do `README.md` principal como vitrine de portfolio do **Cliniara**.
- **Nivel 2 — Etapa 1 (Agenda Operacional, Seletores Pesquisaveis e Testcontainers MySQL `V27`):** duracao padrao configuravel por medico (`duracao_consulta_minutos`, padrao `30` min) + snapshot `duracao_minutos`/`data_hora_fim` em `consultas`, deteccao de conflito por intervalo `[inicio, fim)` para medico e paciente (permitindo multiplas consultas no mesmo dia sem sobreposicao) com lock pessimista (`SELECT ... FOR UPDATE` + locking read InnoDB), bloqueios pontuais e feriados (`/bloqueios-agenda` com protecao `409 Conflict`), calculo de horarios livres (`GET /consultas/horarios-disponiveis`) e agenda diaria/semanal (`GET /consultas/agenda`), componente `AsyncCombobox` com busca server-side e paginacao incremental (incluindo `GET /auth/medicos-disponiveis?q=`), e suite Testcontainers MySQL 8.0 (`*IT.java` via Maven Failsafe `./mvnw verify`, obrigatoria no CI).
- **Nivel 2 — Etapa 2 (Atendimento Integrado e Ficha Longitudinal do Paciente `V28`):** `pacientes.data_nascimento` (opcional com idade calculada) e validacao matematica real de CPF (`@CpfValido` + utilitario no frontend), alergias estruturadas com protecao LGPD (`/pacientes/{id}/alergias`, bloqueadas para recepcao), ciclo de prontuario `RASCUNHO` -> `FINALIZADO` + tabela imutavel `prontuario_adendos` com auditoria AOP (`GET /prontuarios/consulta/{consultaId}`, `PATCH /prontuarios/{id}/finalizar`, `POST /prontuarios/{id}/adendos`), `GET /consultas/{id}`, `GET /atestados/prontuario/{prontuarioId}`, pagina **Ficha Longitudinal do Paciente** (`/patients/:id` com 5 abas respeitando RBAC/LGPD) e **Workspace Unificado de Atendimento Medico** (`/appointments/:id/attend`).
- **Nivel 2 — Etapa 3 (Formularios, UX e Acessibilidade):** componentes reutilizaveis `LoadingState` (`role="status"`) e `ErrorState` (`role="alert"` com retry) adotados nas paginas da aplicacao (diferenciando lista vazia de falha na API), tela dedicada `403 — Acesso Negado` (`Forbidden.tsx`) integrada ao `RoleRoute` declarativo em `App.tsx`, traducao completa de `NotFound.tsx` para `pt-BR`, ocultacao de **Medicos** no menu lateral e bloqueio `403` em `/doctors` para `ROLE_MEDICO`, redirecionamento direto pos-login por perfil (`getDefaultRouteForRole`), protecao de rascunhos clinicos com autosave temporario em `sessionStorage`, banner de recuperacao, alerta `beforeunload` e limpeza automatica LGPD no logout/expiracao `401` (`AttendanceWorkspace` e `MedicalRecords`), preservacao de dados digitados em formularios apos falha e travamento de fechamento durante salvamento, revisao de contraste WCAG AA (`--muted-foreground` `#57534E` e variantes do `Badge` alinhadas ao Design System Cliniara), skip-link de teclado, `:focus-visible`, `Escape` no menu mobile e `aria-label` descritivos em botoes de icone.
