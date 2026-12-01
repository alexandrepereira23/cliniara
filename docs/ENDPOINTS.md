# Referência de Endpoints — API Cliniara

Todos os endpoints exigem autenticação via JWT (`Authorization: Bearer <token>`), exceto `/auth/login`.

Perfis recomendados para ambiente profissional:

- `ADMIN`: administração técnica e cadastro de usuários. Não acessa dados clínicos nem cadastros operacionais por padrão.
- `FUNCIONARIO`: operação da clínica, cadastros, agenda, convênios e leitura operacional.
- `MEDICO`: atendimento clínico e acesso aos próprios dados assistenciais.
- `AUDITOR`/`GESTOR`: leitura ampla, auditoria LGPD e relatórios sensíveis, sempre com rastreabilidade.

---

## Autenticação

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/auth/login` | Autenticar e obter JWT | Público |
| `POST` | `/auth/cadastro` | Criar novo usuário operacional (`FUNCIONARIO`, `MEDICO`, `AUDITOR` ou `GESTOR`); `ROLE_MEDICO` exige `medicoId` livre | ADMIN |
| `GET` | `/auth/usuarios` | Listar usuários cadastrados (paginado) | ADMIN |
| `GET` | `/auth/medicos-disponiveis` | Listar médicos ativos ainda sem usuário vinculado (paginado, busca opcional `?q=` por nome ou CRM, projeção mínima `id`/`nome`/`crm`) | ADMIN |

---

## Especialidades

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/especialidades` | Cadastrar especialidade | FUNCIONARIO |
| `GET` | `/especialidades` | Listar especialidades ativas (paginado) | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `GET` | `/especialidades/{id}` | Detalhar especialidade | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `PUT` | `/especialidades/{id}` | Atualizar nome | FUNCIONARIO |
| `DELETE` | `/especialidades/{id}` | Inativar (soft delete) | FUNCIONARIO |

---

## Médicos

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/medicos` | Cadastrar médico | FUNCIONARIO |
| `GET` | `/medicos` | Listar médicos ativos (paginado; filtros opcionais `?q=` e `?especialidadeId=`) | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `GET` | `/medicos/{id}` | Detalhar médico | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `PUT` | `/medicos` | Atualizar médico (ID no body) | FUNCIONARIO |
| `DELETE` | `/medicos/{id}` | Inativar médico (exclusão lógica; retorna `409 Conflict` se houver consultas futuras ou em atendimento vinculadas) | FUNCIONARIO |
| `POST` | `/medicos/{id}/disponibilidade` | Cadastrar horários de disponibilidade | FUNCIONARIO |
| `GET` | `/medicos/{id}/disponibilidade` | Listar horários de disponibilidade | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `DELETE` | `/medicos/{id}/disponibilidade/{dispId}` | Remover horário de disponibilidade | FUNCIONARIO |

---

## Pacientes

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/pacientes` | Cadastrar paciente (CPF com validação matemática `@CpfValido` e `dataNascimento` opcional) | FUNCIONARIO |
| `GET` | `/pacientes` | Listar pacientes ativos (paginado; busca opcional `?q=` por nome, CPF ou e-mail; inclui `dataNascimento` e `idade`) | FUNCIONARIO, AUDITOR/GESTOR; MEDICO apenas pacientes vinculados |
| `GET` | `/pacientes/{id}` | Detalhar paciente (inclui `dataNascimento` e `idade`) | FUNCIONARIO, AUDITOR/GESTOR; MEDICO apenas pacientes vinculados |
| `PUT` | `/pacientes` | Atualizar paciente (ID no body, incluindo `dataNascimento`) | FUNCIONARIO |
| `DELETE` | `/pacientes/{id}` | Inativar paciente (exclusão lógica) | FUNCIONARIO |
| `GET` | `/pacientes/{pacienteId}/alergias` | Listar alergias e alertas clínicos ativos ordenados por gravidade (oculto para recepção — LGPD) | MEDICO (vinculado), AUDITOR, GESTOR |
| `POST` | `/pacientes/{pacienteId}/alergias` | Registrar alergia estruturada (`tipo`, `substancia`, `gravidade`, `observacoes`) | MEDICO (vinculado) |
| `DELETE` | `/pacientes/{pacienteId}/alergias/{alergiaId}` | Inativar alerta de alergia (exclusão lógica) | MEDICO (vinculado) |

---

## Consultas

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/consultas` | Agendar consulta ou retorno (intervalo `[início, fim)` com duração padrão do médico ou `duracaoMinutos` opcional; lock pessimista) | FUNCIONARIO |
| `GET` | `/consultas` | Listar consultas paginadas (filtros opcionais `?q=`, `?status=`, `?incluirEncerradas=true`, `?medicoId=`, `?especialidadeId=`, `?pacienteId=`, `?dataInicio=`, `?dataFim=`) | FUNCIONARIO, AUDITOR/GESTOR, MEDICO* |
| `GET` | `/consultas/horarios-disponiveis` | Calcular grade de horários (*slots*) livres, ocupados e bloqueados de um médico na data (`?medicoId=&data=&duracaoMinutos=&consultaIgnoradaId=`) | FUNCIONARIO, AUDITOR/GESTOR, MEDICO |
| `GET` | `/consultas/agenda` | Consultar agenda operacional por período (diária/semanal, máx. 14 dias: `?dataInicio=&dataFim=&medicoId=&especialidadeId=&incluirEncerradas=`) com consultas e bloqueios | FUNCIONARIO, AUDITOR/GESTOR, MEDICO* |
| `GET` | `/consultas/{id}` | Detalhar consulta para acompanhamento ou abertura do Workspace de Atendimento | FUNCIONARIO, AUDITOR/GESTOR, MEDICO* |
| `GET` | `/consultas/{id}/historico` | Listar trilha cronológica de transições de status (quem, quando e motivo) | FUNCIONARIO, AUDITOR/GESTOR, MEDICO* |
| `PATCH` | `/consultas/{id}/confirmar` | Confirmar consulta (`AGENDADA → CONFIRMADA`) | FUNCIONARIO |
| `PATCH` | `/consultas/{id}/check-in` | Registrar chegada (`AGENDADA \| CONFIRMADA → CHECK_IN`) | FUNCIONARIO |
| `PATCH` | `/consultas/{id}/iniciar` | Iniciar atendimento (`CHECK_IN → EM_ATENDIMENTO`) | MEDICO (da consulta) |
| `PATCH` | `/consultas/{id}/concluir` | Concluir atendimento (`EM_ATENDIMENTO → CONCLUIDA`) | MEDICO (da consulta) |
| `PATCH` | `/consultas/{id}/ausencia` | Registrar falta/no-show (`AGENDADA \| CONFIRMADA → AUSENTE`, data `<= hoje`) | FUNCIONARIO |
| `POST` | `/consultas/{id}/reagendar` | Marcar atual como `REAGENDADA` e criar nova consulta vinculada (`consultaReagendadaDeId`) | FUNCIONARIO |
| `DELETE` | `/consultas` | Cancelar consulta (`AGENDADA \| CONFIRMADA \| CHECK_IN → CANCELADA`; 24h apenas para `PACIENTE`) | FUNCIONARIO |

---

## Bloqueios Pontuais de Agenda e Feriados

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/bloqueios-agenda` | Cadastrar bloqueio pontual de médico ou feriado global (`medicoId=null` somente recepção). Retorna `409 Conflict` se houver consultas ativas no intervalo | FUNCIONARIO, MEDICO (própria agenda) |
| `GET` | `/bloqueios-agenda` | Listar bloqueios ativos paginados (`?medicoId=&dataInicio=&dataFim=&apenasGlobais=`) | FUNCIONARIO, MEDICO*, AUDITOR/GESTOR |
| `DELETE` | `/bloqueios-agenda/{id}` | Remover bloqueio de agenda (exclusão lógica) | FUNCIONARIO, MEDICO (própria agenda) |

> *MEDICO vê apenas suas próprias consultas e históricos.

### Campos do agendamento (`POST /consultas`)
```json
{
  "idPaciente": 1,
  "idMedico": 2,              // opcional — sistema escolhe aleatório com disponibilidade real se omitido

  "data": "2025-01-15T10:00",
  "prioridade": "ROTINA",     // ROTINA (30 min) | PRIORITARIO (10 min) | URGENCIA (sem restrição). Padrão: ROTINA
  "consultaOrigemId": null,   // ID da consulta original CONCLUIDA, para agendar retorno
  "convenioId": null          // opcional, quando a consulta usa convênio/plano
}
```

### Campos do reagendamento (`POST /consultas/{id}/reagendar`)
```json
{
  "novaData": "2026-12-10T10:00:00",
  "idMedico": 2,              // opcional — mantém o médico atual se omitido (obrigatório manter no retorno)
  "solicitadoPor": "CLINICA", // PACIENTE (exige 24h) | CLINICA (sem trava de 24h)
  "motivo": "Remanejamento de agenda médica"
}
```

### Campos do cancelamento (`DELETE /consultas`)
```json
{
  "idConsulta": 1,
  "motivo": "PACIENTE_DESISTIU",
  "canceladoPor": "PACIENTE"  // PACIENTE (exige 24h) | CLINICA (sem trava de 24h; assumido em MEDICO_CANCELOU)
}
```

---

## Dashboard (Indicadores Agregados)

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `GET` | `/dashboard/recepcao` | Resumo diário da recepção por status, próxima consulta e agenda do dia (`?data=YYYY-MM-DD` opcional) | FUNCIONARIO |
| `GET` | `/dashboard/medico` | Indicadores reais da agenda do médico logado (fila de check-in, urgências, próximos 7 dias, pacientes, prontuários e agenda do dia) | MEDICO |
| `GET` | `/dashboard/gestor` | Indicadores gerenciais agregados (`?dias=30`, de 1 a 365): taxas de cancelamento/absenteísmo, distribuição por status e produção por especialidade, sem dados clínicos individuais | GESTOR, AUDITOR |

---

## Prontuários

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/prontuarios` | Criar prontuário vinculado a uma consulta (`rascunho=true` permite salvamento parcial; padrão `FINALIZADO`) | MEDICO (da consulta) |
| `GET` | `/prontuarios/consulta/{consultaId}` | Buscar prontuário ativo vinculado à consulta (com adendos imutáveis) | AUDITOR/GESTOR, MEDICO* |
| `GET` | `/prontuarios/{id}` | Detalhar prontuário (inclui `status`, `finalizadoEm`, `podeEditar` e `adendos`) | AUDITOR/GESTOR, MEDICO* |
| `GET` | `/prontuarios/paciente/{id}` | Histórico clínico do paciente | AUDITOR/GESTOR, MEDICO* |
| `GET` | `/prontuarios` | Listar prontuários ativos (paginado; busca opcional `?q=` por paciente, diagnóstico ou CID-10) | AUDITOR/GESTOR, MEDICO* |
| `PUT` | `/prontuarios` | Editar prontuário (livre em `RASCUNHO` ou dentro de 24h após finalização) | MEDICO (criador) |
| `PATCH` | `/prontuarios/{id}/finalizar` | Finalizar prontuário em `RASCUNHO` (exige anamnese e diagnóstico) | MEDICO (criador) |
| `POST` | `/prontuarios/{id}/adendos` | Adicionar adendo imutável a um prontuário `FINALIZADO` | MEDICO (criador) |
| `DELETE` | `/prontuarios/{id}` | Inativar prontuário | AUDITOR/GESTOR |

> *MEDICO vê apenas prontuários de suas próprias consultas. `ROLE_FUNCIONARIO` não tem acesso a prontuários (`403 Forbidden`).

---

## Prescrições

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/prescricoes` | Criar prescrição vinculada a um prontuário | MEDICO (do prontuário) |
| `GET` | `/prescricoes/{id}` | Detalhar prescrição | FUNCIONARIO (leitura operacional), AUDITOR/GESTOR, MEDICO* |
| `GET` | `/prescricoes/prontuario/{id}` | Listar prescrições de um prontuário | FUNCIONARIO (leitura operacional), AUDITOR/GESTOR, MEDICO* |
| `GET` | `/prescricoes/paciente/{pacienteId}` | Listar prescrições ativas do paciente sem expor prontuário (paginado) | FUNCIONARIO (leitura operacional), AUDITOR/GESTOR, MEDICO* |

> *MEDICO vê apenas prescrições de seus próprios prontuários.

### Campos da prescrição (`POST /prescricoes`)
```json
{
  "prontuarioId": 1,
  "tipo": "SIMPLES",         // SIMPLES (validade 30 dias) | ESPECIAL (60 dias)
  "itens": [
    {
      "medicamento": "Dipirona 500mg",
      "dosagem": "1 comprimido",
      "posologia": "A cada 8 horas",
      "duracao": "5 dias"
    }
  ]
}
```

---

## Atestados

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/atestados` | Emitir atestado vinculado a um prontuário | MEDICO (do prontuário) |
| `GET` | `/atestados/{id}` | Detalhar atestado | FUNCIONARIO (leitura operacional), AUDITOR/GESTOR, MEDICO* |
| `GET` | `/atestados/prontuario/{prontuarioId}` | Listar atestados ativos vinculados a um prontuário | FUNCIONARIO (leitura operacional), AUDITOR/GESTOR, MEDICO* |
| `GET` | `/atestados/paciente/{id}` | Histórico de atestados do paciente | FUNCIONARIO (leitura operacional), AUDITOR/GESTOR, MEDICO* |

> *MEDICO vê apenas atestados vinculados aos seus prontuários.

### Campos do atestado (`POST /atestados`)
```json
{
  "prontuarioId": 1,
  "diasAfastamento": 3,
  "cid10": "J11.1",         // opcional
  "observacoes": "Repouso recomendado." // opcional
}
```

---

## Convênios

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `POST` | `/convenios` | Cadastrar convênio | FUNCIONARIO |
| `GET` | `/convenios` | Listar convênios ativos (paginado) | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `GET` | `/convenios/{id}` | Detalhar convênio | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `PUT` | `/convenios/{id}` | Atualizar convênio | FUNCIONARIO |
| `DELETE` | `/convenios/{id}` | Inativar convênio | FUNCIONARIO |
| `POST` | `/medicos/{id}/convenios` | Vincular convênio aceito pelo médico | FUNCIONARIO |
| `GET` | `/medicos/{id}/convenios` | Listar convênios aceitos pelo médico | FUNCIONARIO, MEDICO, AUDITOR/GESTOR |
| `DELETE` | `/medicos/{id}/convenios/{convenioId}` | Desvincular convênio do médico | FUNCIONARIO |
| `POST` | `/pacientes/{id}/convenios` | Associar convênio ao paciente (reativa vínculo inativo existente) | FUNCIONARIO |
| `GET` | `/pacientes/{id}/convenios` | Listar convênios do paciente | FUNCIONARIO, AUDITOR/GESTOR |
| `DELETE` | `/pacientes/{id}/convenios/{vinculoId}` | Remover convênio do paciente | FUNCIONARIO |

---

## IA Clínica

> Todos os endpoints de IA exigem `ROLE_MEDICO`.

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| `POST` | `/ia/pre-diagnostico` | Hipóteses diagnósticas a partir de sintomas — `claude-opus-4-7` |
| `POST` | `/ia/gerar-laudo` | Laudo estruturado a partir de anotações livres — `claude-sonnet-4-6` |
| `GET` | `/ia/resumo-historico/{pacienteId}` | Resumo clínico consolidado do paciente — `claude-sonnet-4-6` |

### Campos do pré-diagnóstico (`POST /ia/pre-diagnostico`)
```json
{
  "consultaId": 1,
  "sintomas": "febre há 3 dias, dor no corpo, tosse seca"
}
```

### Campos do laudo (`POST /ia/gerar-laudo`)
```json
{
  "prontuarioId": 1,
  "anotacoes": "Paciente com queixa de cefaleia intensa há 2 dias, sem melhora com analgésicos comuns..."
}
```

### Resposta de todos os endpoints de IA
```json
{
  "resposta": "texto gerado pela IA..."
}
```

---

## Auditoria e Gestão

> Endpoints de auditoria e relatórios sensíveis são separados do `ROLE_ADMIN` técnico.

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `GET` | `/auditoria/prontuarios/{prontuarioId}` | Consultar trilha de acesso de um prontuário | AUDITOR/GESTOR |
| `GET` | `/auditoria/{recursoTipo}/{recursoId}` | Consultar trilha por recurso clínico (`PRONTUARIO`, `PRESCRICAO`, `ATESTADO`) | AUDITOR/GESTOR |

`ROLE_ADMIN` pode cadastrar usuários operacionais, mas não deve consultar conteúdo clínico, trilhas clínicas ou cadastros operacionais por padrão.

---

## Endereços e CEP

| Método | Endpoint | Descrição | Roles |
|--------|----------|-----------|-------|
| `GET` | `/enderecos/cep/{cep}` | Consultar endereço por CEP via integração com API externa | FUNCIONARIO, ADMIN |

### Parâmetros e Formatos
- Aceita CEP com 8 dígitos (`74000000`) ou com máscara (`74000-000`).
- O backend atua como gateway seguro (ACL), injetando o header `X-API-Key` na API externa (`Consultar-Cep`) sem expor credenciais ao frontend.

### Resposta de Sucesso (`HTTP 200 OK`)
```json
{
  "cep": "01001-000",
  "logradouro": "Praça da Sé",
  "bairro": "Sé",
  "cidade": "São Paulo",
  "uf": "SP",
  "complemento": "lado ímpar"
}
```

### Códigos de Retorno e Tratamento de Erros
- `HTTP 400 Bad Request`: Formato de CEP inválido (`{"campo": "cep", "mensagem": "CEP inválido. Deve conter 8 dígitos numéricos."}`).
- `HTTP 404 Not Found`: CEP não encontrado (`{"campo": "cep", "mensagem": "CEP não encontrado: ..."}`).
- `HTTP 502 Bad Gateway`: Resposta nula/incompleta da API externa de CEP ou erro de autenticação (`{"campo": "cep", "mensagem": "Resposta inválida ou incompleta da API de CEP."}`).
- `HTTP 503 Service Unavailable`: Falha de conexão ou timeout na comunicação com a API de CEP (`{"campo": "cep", "mensagem": "Serviço de consulta de CEP temporariamente indisponível."}`).

---

## Notas gerais

- Todos os endpoints paginados aceitam `?page=0&size=10&sort=campo,asc` (tamanho padrão `10`; `20` em `/especialidades` e `/auditoria/**`; `100` em `/auth/medicos-disponiveis`).
- Padrões de corpo de erro retornados pela API (`TratadorDeErros` e filtros de segurança):
  - **Bean Validation (`@Valid` — HTTP 400):** array JSON `[{ "campo": "...", "mensagem": "..." }]`.
  - **Regras de negócio, conflitos, JSON malformado, ordenação inválida, CEP e erro interno (HTTP 400 / 404 / 409 / 500 / 502 / 503):** objeto JSON único `{ "campo": "...", "mensagem": "..." }`.
  - **Credenciais inválidas / falha de autenticação (HTTP 401), conta inativa no login (`DisabledException` — HTTP 403) e acesso negado `@PreAuthorize` (HTTP 403):** texto simples (`"Credenciais inválidas"`, `"Falha na autenticação"`, `"Conta de usuário inativa"`, `"Acesso negado"`).
  - **Token inválido/expirado ou conta médica inativa no `SecurityFillter` (HTTP 401) e Rate Limit no `RateLimitFilter` (HTTP 429):** objeto JSON `{ "erro": "..." }`.
- Rate limiting ativo em `POST /auth/login`: máx. 10 tentativas **falhas** (`401`/`403`) por IP em 15 min + teto separado anti-flood de 100 req/IP em 15 min → HTTP 429 (logins bem-sucedidos não consomem a cota de falhas e rotas administrativas autenticadas sob `/auth/*` são isentas).
- Documentação interativa disponível em `/swagger-ui.html` em desenvolvimento (`springdoc.swagger-ui.enabled=true`); desabilitada em produção na VPS (`SPRINGDOC_SWAGGER_UI_ENABLED=false`).
