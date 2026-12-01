# Regras de Negócio — API Cliniara

Este documento centraliza todas as regras de negócio implementadas na API, servindo como referência para desenvolvimento, revisão e testes.

---

## Consultas

### Agendamento (`AgendaDeConsultas.agendar`)

| # | Regra | Erro |
|---|-------|------|
| 1 | Paciente deve existir e estar ativo | 400 — Paciente não existe ou está inativo |
| 2 | Médico informado deve existir e estar ativo | 400 — Médico não existe ou está inativo |
| 3 | Clínica funciona Seg–Sáb, das 07h às 19h (início `>= 07:00` e término `<= 19:00` no mesmo dia) | 400 — Horário fora do funcionamento / término excede 19:00 |
| 4 | Antecedência mínima conforme prioridade: `ROTINA`=30min, `PRIORITARIO`=10min, `URGENCIA`=sem restrição | 400 — Antecedência mínima não respeitada |
| 5 | Duração padrão herdada do médico (`duracaoConsultaMinutos`, padrão `30` min, faixa `15..120` min) com *override* opcional na consulta; `duracaoMinutos` e `dataHoraFim` são gravados como *snapshot* na consulta | 400 — Duração fora de 15..120 min |
| 6 | Paciente pode ter múltiplas consultas no mesmo dia, desde que **não haja sobreposição de intervalo `[início, fim)`** (válido para consultas normais e retornos) | 400 — Paciente já possui consulta sobreposta neste horário |
| 7 | Médico informado deve ter disponibilidade semanal cobrindo **todo o intervalo `[início, fim]`** e não possuir bloqueio pontual ou feriado global ativo no período | 400 — Sem disponibilidade / bloqueio de agenda |
| 8 | Médico não pode ter duas consultas ativas sobrepostas no intervalo `[início, fim)`; agendamentos concorrentes no mesmo médico são serializados via lock pessimista (`SELECT ... FOR UPDATE` + locking read) | 400 — Médico ocupado no intervalo |
| 9 | Se médico não for informado, sistema escolhe aleatório com disponibilidade real, sem bloqueios/conflitos no intervalo e compatível com `convenioId` (se informado) | 400 — Nenhum médico disponível |
| 10 | Campo `prioridade` é opcional — omitido equivale a `ROTINA` | — |
| 11 | Se `convenioId` for informado, o convênio deve existir, estar ativo e ser aceito pelo médico da consulta | 400 — Convênio não encontrado / inativo / médico não aceita |
| 12 | Para convênio `TipoConvenio.PLANO`, o paciente deve possuir vínculo ativo (`convenio_pacientes`) e carteirinha não vencida na data da consulta (`validade == null` ou `validade >= dataConsulta`) | 400 — Sem vínculo ativo / carteirinha vencida |
| 13 | Para convênio `TipoConvenio.PARTICULAR`, não é exigido vínculo de carteirinha em `convenio_pacientes` | — |

### Bloqueios Pontuais de Agenda e Feriados (`/bloqueios-agenda`)

| # | Regra | Erro |
|---|-------|------|
| 1 | `inicio` deve ser estritamente anterior a `fim` | 400 — Intervalo inválido |
| 2 | `ROLE_FUNCIONARIO` pode criar/remover bloqueios de qualquer médico ativo ou bloqueios globais/feriados da clínica (`medicoId = null`) | 403 |
| 3 | `ROLE_MEDICO` pode criar/remover apenas bloqueios da própria agenda (não pode criar feriados globais nem alterar agenda de outro médico) | 403 |
| 4 | A criação de bloqueio é impedida se houver consultas ativas pendentes (`AGENDADA`, `CONFIRMADA`, `CHECK_IN`, `EM_ATENDIMENTO`) intersectando `[inicio, fim)` | 409 — Conflito com consultas ativas no período |

### Retorno de Consulta

| # | Regra | Erro |
|---|-------|------|
| 1 | Informar `consultaOrigemId` no agendamento para criar um retorno | 400 — Consulta de origem não encontrada |
| 2 | Consulta de origem deve existir e estar com status **`CONCLUIDA`** | 400 — Retorno exige consulta concluída |
| 3 | Retorno deve pertencer ao mesmo paciente da consulta original | 400 — Mesmo paciente obrigatório |
| 4 | Data/hora do retorno deve ser estritamente posterior à consulta original e ocorrer em até 30 dias | 400 — Data anterior/igual ou prazo de 30 dias excedido |
| 5 | Cada consulta pode ter no máximo um retorno **ativo**; se um retorno anterior foi cancelado, ausente ou reagendado, é permitido agendar novo retorno | 400 — Já existe retorno ativo |
| 6 | Retorno deve ser agendado com o **mesmo médico** da consulta original; se `idMedico` for omitido, o sistema assume automaticamente o médico original (desde que ativo) | 400 — Médico diferente ou médico original inativo |
| 7 | Retorno não consome a cota diária do paciente (ignora regra de uma consulta por dia) | — |
| 8 | Campo `tipo` na resposta indica `NORMAL` ou `RETORNO`; `consultaOrigemId` indica o vínculo | — |

### Ciclo de Status, Ausência, Reagendamento e Cancelamento

| # | Regra | Erro |
|---|-------|------|
| 1 | Toda consulta inicia em `AGENDADA` e registra trilha em `consulta_historico_status` (quem alterou, quando, status anterior/novo e motivo) | — |
| 2 | Fluxo principal: `AGENDADA → CONFIRMADA` (Recepção), `AGENDADA \| CONFIRMADA → CHECK_IN` (Recepção), `CHECK_IN → EM_ATENDIMENTO` (Médico responsável), `EM_ATENDIMENTO → CONCLUIDA` (Médico responsável) | 400 — Transição inválida / 403 — Outro médico |
| 3 | `CONCLUIDA` mantém `ativo = true` para preservar o vínculo assistencial médico-paciente; `CANCELADA`, `AUSENTE` e `REAGENDADA` definem `ativo = false` liberando horário e cota diária | — |
| 4 | Cancelamento (`DELETE /consultas`) permitido apenas em `AGENDADA`, `CONFIRMADA` ou `CHECK_IN`; antecedência mínima de 24h é exigida **apenas quando solicitado pelo `PACIENTE`** (`MEDICO_CANCELOU` e `CLINICA` não sofrem trava de 24h; `MEDICO_CANCELOU` + `PACIENTE` é rejeitado) | 400 — Status inválido / Antecedência mínima de 24h |
| 5 | Ausência (`PATCH /consultas/{id}/ausencia`) permitida apenas em `AGENDADA` ou `CONFIRMADA` quando a data da consulta é hoje ou anterior (`<= hoje`) | 400 — Status inválido ou data futura |
| 6 | Reagendamento (`POST /consultas/{id}/reagendar`) marca a original como `REAGENDADA`, cria nova consulta `AGENDADA` vinculada por `consultaReagendadaDeId` e revalida disponibilidade, convênio e retorno; exige 24h apenas quando `solicitadoPor = PACIENTE` | 400 — Regra de negócio ou antecedência de 24h |

---

## Médicos

| # | Regra | Erro |
|---|-------|------|
| 1 | A inativação lógica (`DELETE /medicos/{id}`) é bloqueada se o médico possuir consultas futuras pendentes (`AGENDADA`, `CONFIRMADA` ou `CHECK_IN` com `dataHora >= agora`) ou consulta `EM_ATENDIMENTO` | 409 — Conflito com contagem de consultas pendentes |

---

## Disponibilidade de Médicos

| # | Regra |
|---|-------|
| 1 | Médico deve estar ativo para ter disponibilidade cadastrada |
| 2 | `horaInicio` deve ser estritamente anterior a `horaFim` (`400` caso contrário) |
| 3 | Não é permitido cadastrar intervalo ativo sobreposto a outro intervalo ativo do mesmo médico no mesmo `diaSemana` (`400`) |
| 4 | Exclusão é lógica (campo `ativo = false`) |
| 5 | Ao agendar com médico explícito, o horário deve estar dentro de um intervalo ativo de disponibilidade |
| 6 | Ao buscar médico aleatório, apenas médicos com disponibilidade real no horário são considerados |

---

## Pacientes

| # | Regra | Erro |
|---|-------|------|
| 1 | `ROLE_FUNCIONARIO` cadastra, atualiza, lista, detalha e inativa pacientes | 403 |
| 2 | `ROLE_MEDICO` lista e detalha apenas pacientes vinculados às suas consultas ativas | 403 |
| 3 | `ROLE_AUDITOR` e `ROLE_GESTOR` têm leitura ampla para auditoria/gestão | — |
| 4 | `ROLE_ADMIN` não acessa dados de pacientes por padrão | 403 |
| 5 | CPF em novos cadastros (`POST /pacientes`) exige validação matemática real dos dois dígitos verificadores (`@CpfValido`, rejeitando sequências repetidas) | 400 |
| 6 | `dataNascimento` é opcional (`@Past` quando informada) e expõe `idade` calculada na listagem e detalhamento | 400 |
| 7 | Alergias e alertas clínicos (`/pacientes/{pacienteId}/alergias`) são gerenciados exclusivamente por `ROLE_MEDICO` (para pacientes vinculados), visíveis em leitura para `ROLE_AUDITOR`/`ROLE_GESTOR` e bloqueados para `ROLE_FUNCIONARIO` por sigilo LGPD | 403 |

---

## Prontuários

| # | Regra | Erro |
|---|-------|------|
| 1 | Consulta referenciada deve existir e estar no status `EM_ATENDIMENTO` ou `CONCLUIDA` | 404 / 400 |
| 2 | Cada consulta pode ter no máximo um prontuário | 409 — Prontuário já existe |
| 3 | Apenas o médico que realizou a consulta pode criar o prontuário | 403 |
| 4 | Apenas o médico que criou pode editar o prontuário | 403 |
| 5 | Prontuário suporta ciclo `RASCUNHO` (salvamento parcial e edição livre) → `FINALIZADO` (exige anamnese e diagnóstico; inicia janela de 24h de edição). Após 24h da finalização, edição direta é bloqueada | 400 / 409 / 422 |
| 11 | Adendos (`POST /prontuarios/{id}/adendos`) são imutáveis, auditados via AOP e permitidos somente em prontuários `FINALIZADO` pelo médico responsável (prescrições e atestados podem ser emitidos tanto em `RASCUNHO` quanto em `FINALIZADO`) | 400 / 403 |
| 6 | `ROLE_MEDICO` acessa apenas prontuários de suas próprias consultas | 403 |
| 7 | `ROLE_FUNCIONARIO` não tem acesso a prontuários (sigilo clínico de anamnese, diagnóstico e CID-10) | 403 |
| 8 | `ROLE_ADMIN` não acessa conteúdo clínico por padrão; acesso administrativo não implica acesso assistencial | 403 |
| 9 | Leitura clínica ampla, quando necessária para auditoria/gestão, deve usar perfil específico (`ROLE_AUDITOR` ou `ROLE_GESTOR`) e ser auditada para prontuários, prescrições e atestados | — |
| 10 | Exclusão/inativação administrativa de prontuário deve ser restrita a perfil com responsabilidade formal (`ROLE_AUDITOR` ou `ROLE_GESTOR`), não ao admin técnico | — |

---

## Prescrições

| # | Regra | Erro |
|---|-------|------|
| 1 | Prontuário referenciado deve existir e estar ativo | 404 |
| 2 | Apenas o médico responsável pelo prontuário pode criar prescrições | 403 |
| 3 | `ROLE_MEDICO` acessa apenas prescrições de seus próprios prontuários | 403 |
| 4 | `ROLE_FUNCIONARIO` mantém leitura operacional de prescrições (inclusive via `GET /prescricoes/paciente/{pacienteId}` sem expor diagnóstico do prontuário); `ROLE_ADMIN` não acessa prescrições | 403 |
| 5 | Leitura ampla de prescrições deve usar `ROLE_AUDITOR` ou `ROLE_GESTOR`, com trilha de auditoria por recurso clínico | — |
| 6 | Receita `SIMPLES` tem validade de 30 dias; `ESPECIAL` de 60 dias (calculado automaticamente) | — |
| 7 | Toda prescrição deve ter ao menos um item | 400 |

---

## Atestados

| # | Regra | Erro |
|---|-------|------|
| 1 | Prontuário referenciado deve existir e estar ativo | 404 |
| 2 | Apenas o médico responsável pelo prontuário pode emitir atestados | 403 |
| 3 | `ROLE_MEDICO` acessa apenas atestados vinculados aos seus prontuários | 403 |
| 4 | `ROLE_FUNCIONARIO` mantém leitura operacional de atestados (via `GET /atestados/paciente/{pacienteId}` sem precisar consultar prontuários); `ROLE_ADMIN` não acessa atestados | 403 |
| 5 | Leitura ampla de atestados deve usar `ROLE_AUDITOR` ou `ROLE_GESTOR`, com trilha de auditoria por recurso clínico | — |
| 6 | `diasAfastamento` deve ser no mínimo 1 | 400 |
| 7 | `cid10` e `observacoes` são opcionais | — |
| 8 | `dataEmissao` é preenchida automaticamente com a data atual | — |

---

## Endereços e CEP

| # | Regra | Erro |
|---|-------|------|
| 1 | `GET /enderecos/cep/{cep}` aceita CEP com 8 dígitos, com ou sem máscara | 400 |
| 2 | Apenas `ROLE_FUNCIONARIO` e `ROLE_ADMIN` podem consultar CEP | 403 |
| 3 | A chave externa `X-API-Key` é usada somente pelo backend e nunca é exposta ao frontend | — |
| 4 | CEP inexistente retorna 404 mapeado pelo backend | 404 |
| 5 | Resposta incompleta ou erro de autenticação na API externa retorna erro de integração | 502 |
| 6 | Timeout ou indisponibilidade da API externa retorna indisponibilidade temporária | 503 |

---

## Especialidades

| # | Regra | Erro |
|---|-------|------|
| 1 | Nome da especialidade deve ser único (case-insensitive) | 409 — Já existe uma especialidade com este nome |
| 2 | Inclusão, atualização e exclusão lógica (campo `ativo = false`) são restritas a `ROLE_FUNCIONARIO` | — |
| 3 | `GET /especialidades` e `GET /especialidades/{id}` são acessíveis a `ROLE_FUNCIONARIO`, `ROLE_MEDICO`, `ROLE_AUDITOR` e `ROLE_GESTOR` | — |

---

## Usuários e Autenticação

| # | Regra |
|---|-------|
| 1 | Apenas `ROLE_ADMIN` pode criar novos usuários |
| 2 | `ROLE_ADMIN` é um perfil técnico-administrativo: gerencia usuários operacionais, mas não acessa dados clínicos nem cadastros operacionais por padrão |
| 3 | Não é possível criar outro `ROLE_ADMIN` via endpoint de cadastro |
| 4 | `ROLE_AUDITOR` ou `ROLE_GESTOR` deve ser usado para leitura ampla de dados clínicos, auditoria LGPD e relatórios sensíveis |
| 5 | Senhas armazenadas com BCrypt |
| 6 | Token JWT expira conforme `TOKEN_EXPIRACAO_HORAS` (padrão: 2h) |
| 7 | Rate limiting em `POST /auth/login`: máx. 10 tentativas falhas (`401`/`403`) por IP em 15 min + teto separado anti-flood de 100 requisições por IP em 15 min (logins `200 OK` não consomem a cota de falhas) |
| 8 | Admin inicial criado automaticamente se não existir e `ADMIN_PASSWORD` estiver configurado |
| 9 | `ROLE_ADMIN` pode criar `ROLE_FUNCIONARIO`, `ROLE_MEDICO`, `ROLE_AUDITOR` e `ROLE_GESTOR`; não pode criar outro `ROLE_ADMIN` pela API |
| 10 | Ao criar `ROLE_MEDICO`, `medicoId` é obrigatório e deve apontar para médico ativo ainda sem usuário vinculado |
| 11 | `medicoId` não pode ser enviado para perfis diferentes de `ROLE_MEDICO` |
| 12 | `ROLE_ADMIN` descobre médicos vinculáveis via `GET /auth/medicos-disponiveis` (projeção mínima), não via `GET /medicos` (endpoint operacional, sem acesso para ADMIN) |
| 13 | O vínculo médico↔usuário usa bloqueio pessimista (`SELECT ... FOR UPDATE`) na linha do médico para impedir que duas requisições concorrentes vinculem o mesmo médico a usuários diferentes |
| 14 | Criação do usuário e vínculo do médico ocorrem na mesma transação (`UsuarioService.cadastrar`); falha em qualquer etapa reverte ambas |
| 15 | Credenciais inválidas em `POST /auth/login` retornam `401 Unauthorized` (`"Credenciais inválidas"`); tokens ausentes/expirados retornam `401`/`403` |
| 16 | Se o médico vinculado a um usuário `ROLE_MEDICO` for inativado (`ativo = false`), novos logins em `POST /auth/login` são bloqueados com `403 Forbidden` (`"Conta de usuário inativa"`) e tokens JWT já emitidos são rejeitados imediatamente pelo `SecurityFillter` com `401 Unauthorized` (`{"erro":"Conta de usuário inativa"}`) |
| 17 | Ao reassociar um convênio previamente removido de um paciente (`POST /pacientes/{pacienteId}/convenios`), o vínculo inativo existente é reativado com os novos dados de carteirinha/validade, preservando a unicidade `(paciente_id, convenio_id)` |

---

## Perfis e Permissões por Endpoint

Modelo profissional recomendado:

- `ROLE_ADMIN`: administração técnica do sistema e usuários operacionais. Não acessa conteúdo clínico nem cadastros operacionais por padrão.
- `ROLE_FUNCIONARIO`: operação administrativa da clínica, cadastros, agenda, convênios e leitura operacional necessária ao atendimento.
- `ROLE_MEDICO`: atendimento clínico, agenda própria, prontuários próprios, prescrições, atestados e IA clínica.
- `ROLE_AUDITOR` ou `ROLE_GESTOR`: leitura ampla de dados clínicos, auditoria LGPD e relatórios sensíveis, sempre com registro de acesso.

| Endpoint | ADMIN | FUNCIONARIO | MEDICO | AUDITOR/GESTOR |
|----------|:-----:|:-----------:|:------:|:--------------:|
| `POST /auth/login` | Público | Público | Público | Público |
| `POST /auth/cadastro` | ✅ | — | — | — |
| `GET /auth/usuarios` | ✅ | — | — | — |
| `GET /auth/medicos-disponiveis` | ✅ | — | — | — |
| `POST /especialidades` | — | ✅ | — | — |
| `PUT /especialidades/{id}` | — | ✅ | — | — |
| `DELETE /especialidades/{id}` | — | ✅ | — | — |
| `GET /especialidades` | — | ✅ | ✅ | ✅ |
| `GET /especialidades/{id}` | — | ✅ | ✅ | ✅ |
| `POST /convenios` | — | ✅ | — | — |
| `PUT /convenios/{id}` | — | ✅ | — | — |
| `DELETE /convenios/{id}` | — | ✅ | — | — |
| `GET /convenios` | — | ✅ | ✅ | ✅ |
| `GET /convenios/{id}` | — | ✅ | ✅ | ✅ |
| `POST /medicos/{id}/convenios` | — | ✅ | — | — |
| `GET /medicos/{id}/convenios` | — | ✅ | ✅ | ✅ |
| `DELETE /medicos/{id}/convenios/{convenioId}` | — | ✅ | — | — |
| `POST /pacientes/{id}/convenios` | — | ✅ | — | — |
| `GET /pacientes/{id}/convenios` | — | ✅ | — | ✅ |
| `DELETE /pacientes/{id}/convenios/{vinculoId}` | — | ✅ | — | — |
| `POST /medicos` | — | ✅ | — | — |
| `PUT /medicos` | — | ✅ | — | — |
| `DELETE /medicos/{id}` | — | ✅ | — | — |
| `GET /medicos` | — | ✅ | ✅ (apenas o seu) | ✅ |
| `GET /medicos/{id}` | — | ✅ | ✅ | ✅ |
| `POST /pacientes` | — | ✅ | — | — |
| `PUT /pacientes` | — | ✅ | — | — |
| `DELETE /pacientes/{id}` | — | ✅ | — | — |
| `GET /pacientes` | — | ✅ | ✅ (apenas vinculados) | ✅ |
| `GET /pacientes/{id}` | — | ✅ | ✅ (apenas vinculados) | ✅ |
| `POST /consultas` | — | ✅ | — | — |
| `DELETE /consultas` | — | ✅ | — | — |
| `GET /consultas` | — | ✅ | ✅ (apenas as suas) | ✅ |
| `GET /consultas/{id}/historico` | — | ✅ | ✅ (apenas as suas) | ✅ |
| `PATCH /consultas/{id}/confirmar` | — | ✅ | — | — |
| `PATCH /consultas/{id}/check-in` | — | ✅ | — | — |
| `PATCH /consultas/{id}/ausencia` | — | ✅ | — | — |
| `POST /consultas/{id}/reagendar` | — | ✅ | — | — |
| `PATCH /consultas/{id}/iniciar` | — | — | ✅ (da sua consulta) | — |
| `PATCH /consultas/{id}/concluir` | — | — | ✅ (da sua consulta) | — |
| `POST /medicos/{id}/disponibilidade` | — | ✅ | — | — |
| `GET /medicos/{id}/disponibilidade` | — | ✅ | ✅ | ✅ |
| `DELETE /medicos/{id}/disponibilidade/{dispId}` | — | ✅ | — | — |
| `POST /prontuarios` | — | — | ✅ (da sua consulta) | — |
| `PUT /prontuarios` | — | — | ✅ (seu, em 24h) | — |
| `GET /prontuarios` | — | — | ✅ (apenas os seus) | ✅ |
| `GET /prontuarios/{id}` | — | — | ✅ (apenas os seus) | ✅ |
| `GET /prontuarios/paciente/{id}` | — | — | ✅ (apenas os seus) | ✅ |
| `DELETE /prontuarios/{id}` | — | — | — | ✅ |
| `POST /prescricoes` | — | — | ✅ (do seu prontuário) | — |
| `GET /prescricoes/{id}` | — | ✅ (leitura operacional) | ✅ (apenas os seus) | ✅ |
| `GET /prescricoes/prontuario/{id}` | — | ✅ (leitura operacional) | ✅ (apenas os seus) | ✅ |
| `GET /prescricoes/paciente/{id}` | — | ✅ (leitura operacional) | ✅ (apenas as suas) | ✅ |
| `POST /atestados` | — | — | ✅ (do seu prontuário) | — |
| `GET /atestados/{id}` | — | ✅ (leitura operacional) | ✅ (apenas os seus) | ✅ |
| `GET /atestados/paciente/{id}` | — | ✅ (leitura operacional) | ✅ (apenas os seus) | ✅ |
| `GET /enderecos/cep/{cep}` | ✅ | ✅ | — | — |
| `POST /ia/pre-diagnostico` | — | — | ✅ | — |
| `POST /ia/gerar-laudo` | — | — | ✅ | — |
| `GET /ia/resumo-historico/{pacienteId}` | — | — | ✅ | — |
| `GET /auditoria/prontuarios/{prontuarioId}` | — | — | — | ✅ |
| `GET /auditoria/{recursoTipo}/{recursoId}` | — | — | — | ✅ |
| `GET /dashboard/recepcao` | — | ✅ | — | — |
| `GET /dashboard/medico` | — | — | ✅ (próprios dados) | — |
| `GET /dashboard/gestor` | — | — | — | ✅ (apenas agregados) |

## Política de Privacidade Clínica

A política vigente separa sigilo assistencial de suporte operacional da recepção:

- **`ROLE_FUNCIONARIO` não acessa prontuários:** os endpoints `GET /prontuarios`, `GET /prontuarios/{id}` e `GET /prontuarios/paciente/{id}` retornam `403 Forbidden`, e a rota `/medical-records` fica restrita a `ROLE_MEDICO` no frontend.
- **`ROLE_FUNCIONARIO` mantém suporte operacional a receitas e atestados:** consulta prescrições diretamente por paciente via `GET /prescricoes/paciente/{pacienteId}` e atestados via `GET /atestados/paciente/{pacienteId}`, sem acessar nem exibir anamnese ou diagnóstico do prontuário, com trilha de auditoria LGPD automática.
- **`ROLE_AUDITOR` e `ROLE_GESTOR`** concentram a leitura clínica ampla e a inativação administrativa de prontuários, com auditoria registrada.
