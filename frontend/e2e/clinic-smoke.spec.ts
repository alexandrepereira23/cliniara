import { expect, test, type Page } from '@playwright/test'
import { createClinicRunData } from './support/testData'

const ADMIN_LOGIN = process.env.E2E_ADMIN_LOGIN ?? 'admin@cliniara.com'
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'admin123'

async function loginAs(page: Page, login: string, senha: string) {
  await page.goto('/login')
  await page.evaluate(() => window.localStorage.clear())
  await page.goto('/login')
  await page.locator('#login').fill(login)
  await page.locator('#senha').fill(senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

test.describe.serial('Jornada Clínica Smoke E2E (Usuários, CEP, Disponibilidade e Consulta)', () => {
  const run = createClinicRunData()

  test('1. ROLE_ADMIN cadastra novo usuário operacional ROLE_FUNCIONARIO', async ({ page }) => {
    await loginAs(page, ADMIN_LOGIN, ADMIN_PASSWORD)
    await expect(page).toHaveURL(/\/users$/)

    await page.getByRole('button', { name: 'Novo usuário' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    await dialog.locator('#login').fill(run.funcionarioLogin)
    await dialog.locator('#senha').fill(run.funcionarioSenha)
    await dialog.locator('#confirmarSenha').fill(run.funcionarioSenha)

    await dialog.locator('#role').click()
    await page.getByRole('option', { name: 'Funcionário', exact: true }).click()

    await dialog.getByRole('button', { name: 'Cadastrar' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText('Usuário cadastrado com sucesso')).toBeVisible()
  })

  test('2. ROLE_FUNCIONARIO navega pela clínica, cria especialidade e cadastra médico com busca de CEP', async ({ page }) => {
    await loginAs(page, run.funcionarioLogin, run.funcionarioSenha)
    await expect(page).toHaveURL(/\/$/)

    const sidebarNav = page.locator('aside nav')
    await expect(sidebarNav.getByRole('link', { name: 'Médicos' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Pacientes' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Consultas' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Prescrições' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Atestados' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Prontuários' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'Usuários' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'Auditoria LGPD' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'IA clínica' })).toHaveCount(0)

    // Garante especialidade exclusiva para esta execução
    await sidebarNav.getByRole('link', { name: 'Especialidades' }).click()
    await expect(page).toHaveURL(/\/specialties$/)
    await page.getByRole('button', { name: 'Nova especialidade' }).first().click()

    const specDialog = page.getByRole('dialog')
    await specDialog.locator('#nome').fill(run.especialidadeNome)
    await specDialog.getByRole('button', { name: 'Cadastrar' }).click()
    await expect(specDialog).toBeHidden()
    await expect(page.getByText('Especialidade cadastrada')).toBeVisible()

    // Cadastra médico com autopreenchimento via gateway backend de CEP
    await sidebarNav.getByRole('link', { name: 'Médicos' }).click()
    await expect(page).toHaveURL(/\/doctors$/)
    await page.getByRole('button', { name: 'Novo médico' }).first().click()

    const docDialog = page.getByRole('dialog')
    await docDialog.locator('#nome').fill(run.medicoNome)
    await docDialog.locator('#email').fill(run.medicoEmail)
    await docDialog.locator('#telefone').fill('62999991122')
    await docDialog.locator('#crm').fill(run.medicoCrm)

    await docDialog.locator('#especialidade').click()
    await page.getByRole('option', { name: run.especialidadeNome, exact: true }).click()

    await docDialog.locator('#cep').fill('74000000')
    await docDialog.getByRole('button', { name: 'Buscar CEP' }).click()

    await expect(docDialog.locator('#logradouro')).toHaveValue('Avenida Goiás')
    await expect(docDialog.locator('#bairro')).toHaveValue('Centro')
    await expect(docDialog.locator('#cidade')).toHaveValue('Goiânia')
    await expect(docDialog.locator('#uf')).toHaveValue('GO')
    await expect(docDialog.locator('#complemento')).toHaveValue('Setor Central')
    await docDialog.locator('#numero').fill('1000')

    await docDialog.getByRole('button', { name: 'Cadastrar' }).click()
    await expect(docDialog).toBeHidden()
    await expect(page.getByText('Médico cadastrado com sucesso')).toBeVisible()
  })

  test('3. ROLE_FUNCIONARIO registra disponibilidade do médico e cadastra paciente com busca de CEP', async ({ page }) => {
    await loginAs(page, run.funcionarioLogin, run.funcionarioSenha)
    await expect(page).toHaveURL(/\/$/)

    const sidebarNav = page.locator('aside nav')

    // Cadastra disponibilidade para o dia útil calculado
    await sidebarNav.getByRole('link', { name: 'Disponibilidade' }).click()
    await expect(page).toHaveURL(/\/availability$/)

    await page.getByRole('combobox').first().click()
    await page.getByRole('option', { name: new RegExp(run.medicoNome) }).click()

    await page.getByRole('button', { name: 'Novo horário' }).first().click()
    const dispDialog = page.getByRole('dialog')
    await dispDialog.getByRole('combobox').click()
    await page.getByRole('option', { name: run.slot.diaLabel, exact: true }).click()
    await dispDialog.locator('#horaInicio').fill('08:00')
    await dispDialog.locator('#horaFim').fill('18:00')
    await dispDialog.getByRole('button', { name: 'Cadastrar' }).click()

    await expect(dispDialog).toBeHidden()
    await expect(page.getByRole('cell', { name: run.slot.diaLabel })).toBeVisible()

    // Cadastra paciente com busca de CEP
    await sidebarNav.getByRole('link', { name: 'Pacientes' }).click()
    await expect(page).toHaveURL(/\/patients$/)
    await page.getByRole('button', { name: 'Novo paciente' }).first().click()

    const patDialog = page.getByRole('dialog')
    await patDialog.locator('#nome').fill(run.pacienteNome)
    await patDialog.locator('#email').fill(run.pacienteEmail)
    await patDialog.locator('#telefone').fill('62988883344')
    await patDialog.locator('#cpf').fill(run.pacienteCpf)
    await patDialog.locator('#dataNascimento').fill('1990-05-15')

    await patDialog.locator('#cep').fill('74000000')
    await patDialog.getByRole('button', { name: 'Buscar CEP' }).click()

    await expect(patDialog.locator('#logradouro')).toHaveValue('Avenida Goiás')
    await expect(patDialog.locator('#bairro')).toHaveValue('Centro')
    await expect(patDialog.locator('#cidade')).toHaveValue('Goiânia')
    await expect(patDialog.locator('#uf')).toHaveValue('GO')
    await expect(patDialog.locator('#complemento')).toHaveValue('Setor Central')
    await patDialog.locator('#numero').fill('250')

    await patDialog.getByRole('button', { name: 'Cadastrar' }).click()
    await expect(patDialog).toBeHidden()
    await expect(page.getByText('Paciente cadastrado com sucesso')).toBeVisible()

    // Abre a Ficha Longitudinal do Paciente como ROLE_FUNCIONARIO e valida RBAC/LGPD (sem Histórico Clínico)
    await page.getByRole('link', { name: run.pacienteNome, exact: true }).click()
    await expect(page).toHaveURL(/\/patients\/\d+$/)
    await expect(page.getByRole('heading', { name: run.pacienteNome })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Convênios/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Histórico Clínico/i })).toHaveCount(0)
  })

  test('4. ROLE_FUNCIONARIO valida bloqueio fora da disponibilidade e agenda consulta em horário válido', async ({ page }) => {
    await loginAs(page, run.funcionarioLogin, run.funcionarioSenha)
    await expect(page).toHaveURL(/\/$/)

    await page.locator('aside nav').getByRole('link', { name: 'Consultas' }).click()
    await expect(page).toHaveURL(/\/appointments$/)

    await page.getByRole('button', { name: 'Nova consulta' }).first().click()
    const apptDialog = page.getByRole('dialog')

    await apptDialog.locator('#idPaciente').click()
    await page.getByRole('option', { name: new RegExp(run.pacienteNome) }).click()

    await apptDialog.locator('#idMedico').click()
    await page.getByRole('option', { name: new RegExp(run.medicoNome) }).click()

    await apptDialog.locator('#dateInput').fill(run.slot.dateInput)

    // 07:00 está dentro do funcionamento da clínica (07h-19h), mas fora da disponibilidade do médico (08h-18h)
    await apptDialog.locator('#timeInput').fill('07:00')
    await apptDialog.getByRole('button', { name: 'Agendar Consulta' }).click()
    await expect(page.getByText(/Médico não possui disponibilidade cadastrada/i)).toBeVisible()
    await expect(apptDialog).toBeVisible()

    // Ajusta para 10:00 clicando no slot livre calculado pelo backend e confirma o agendamento
    await apptDialog.getByRole('button', { name: '10:00', exact: true }).click()
    await apptDialog.getByRole('button', { name: 'Agendar Consulta' }).click()

    await expect(apptDialog).toBeHidden()
    await expect(page.getByText('Consulta agendada com sucesso')).toBeVisible()

    // Valida alternância para visão Semana e retorno para Lista
    await page.getByRole('button', { name: 'Semana', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Hoje', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Lista', exact: true }).click()

    // Valida bloqueio 409 ao tentar cadastrar bloqueio pontual sobre a consulta ativa das 10:00–10:30
    await page.locator('aside nav').getByRole('link', { name: 'Disponibilidade' }).click()
    await expect(page).toHaveURL(/\/availability$/)
    await page.getByRole('tab', { name: /bloqueios pontuais/i }).click()
    await page.getByRole('button', { name: 'Novo bloqueio' }).first().click()
    const blockDialog = page.getByRole('dialog')
    await blockDialog.locator('#bloqueioMedico').click()
    await page.getByRole('option', { name: new RegExp(run.medicoNome) }).click()
    await blockDialog.locator('#bloqueioDataInicio').fill(run.slot.dateInput)
    await blockDialog.locator('#bloqueioHoraInicio').fill('09:30')
    await blockDialog.locator('#bloqueioDataFim').fill(run.slot.dateInput)
    await blockDialog.locator('#bloqueioHoraFim').fill('11:00')
    await blockDialog.locator('#bloqueioMotivo').fill('Tentativa de bloqueio em horário ocupado')
    await blockDialog.getByRole('button', { name: 'Cadastrar Bloqueio' }).click()
    await expect(page.getByText(/Não é possível criar o bloqueio pois existem 1 consulta\(s\) ativa\(s\)/i)).toBeVisible()
    await blockDialog.getByRole('button', { name: 'Cancelar' }).click()
    await expect(blockDialog).toBeHidden()

    await page.locator('aside nav').getByRole('link', { name: 'Consultas' }).click()
    await expect(page).toHaveURL(/\/appointments$/)

    // Recepção avança o ciclo da consulta: AGENDADA -> CONFIRMADA -> CHECK_IN e valida histórico
    const apptRow = page.getByRole('row').filter({ hasText: run.pacienteNome }).filter({ hasText: run.medicoNome })
    await expect(apptRow.getByText('Agendada')).toBeVisible()

    await apptRow.getByRole('button', { name: 'Confirmar consulta' }).click()
    await expect(page.getByText('Consulta confirmada com sucesso')).toBeVisible()
    await expect(apptRow.getByText('Confirmada')).toBeVisible()

    await apptRow.getByRole('button', { name: 'Registrar check-in' }).click()
    await expect(page.getByText('Check-in registrado com sucesso')).toBeVisible()
    await expect(apptRow.getByText('Check-in')).toBeVisible()

    await apptRow.getByRole('button', { name: 'Ver histórico' }).click()
    const historyDialog = page.getByRole('dialog')
    await expect(historyDialog.getByText('Consulta confirmada pela recepção')).toBeVisible()
    await expect(historyDialog.getByText('Check-in realizado na recepção')).toBeVisible()
    await historyDialog.getByRole('button', { name: 'Fechar' }).click()
    await expect(historyDialog).toBeHidden()

    // Valida proteção 409 ao tentar inativar médico que possui consulta futura pendente
    await page.locator('aside nav').getByRole('link', { name: 'Médicos' }).click()
    await expect(page).toHaveURL(/\/doctors$/)
    const doctorRow = page.getByRole('row').filter({ hasText: run.medicoNome })
    await doctorRow.getByRole('button', { name: 'Inativar médico' }).click()
    await expect(page.getByText(/Não é possível inativar o médico pois existem 1 consulta\(s\)/i)).toBeVisible()
    await expect(doctorRow).toBeVisible()
  })

  test('5. ROLE_ADMIN vincula usuário médico e ROLE_MEDICO visualiza sua agenda, inicia atendimento e vê IA clínica', async ({ page }) => {
    await loginAs(page, ADMIN_LOGIN, ADMIN_PASSWORD)
    await expect(page).toHaveURL(/\/users$/)

    await page.getByRole('button', { name: 'Novo usuário' }).first().click()
    const userDialog = page.getByRole('dialog')

    await userDialog.locator('#login').fill(run.medicoLogin)
    await userDialog.locator('#senha').fill(run.medicoSenha)
    await userDialog.locator('#confirmarSenha').fill(run.medicoSenha)

    await userDialog.locator('#role').click()
    await page.getByRole('option', { name: 'Médico', exact: true }).click()

    const medicoTrigger = userDialog.locator('#medicoId')
    await expect(medicoTrigger).toBeEnabled()
    await medicoTrigger.click()
    await page.getByRole('option', { name: new RegExp(run.medicoNome) }).click()

    await userDialog.getByRole('button', { name: 'Cadastrar' }).click()
    await expect(userDialog).toBeHidden()
    await expect(page.getByText('Usuário cadastrado com sucesso')).toBeVisible()

    // Autentica como o novo ROLE_MEDICO e valida escopo assistencial
    await loginAs(page, run.medicoLogin, run.medicoSenha)
    await expect(page).toHaveURL(/\/$/)

    const sidebarNav = page.locator('aside nav')
    await expect(sidebarNav.getByRole('link', { name: 'IA clínica' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Médicos' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'Usuários' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'Especialidades' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'Convênios' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'Auditoria LGPD' })).toHaveCount(0)

    // Tentativa direta de ROLE_MEDICO acessar /doctors deve exibir tela 403 e retornar para /
    await page.goto('/doctors')
    await expect(page.getByRole('heading', { name: 'Acesso Negado' })).toBeVisible()
    await page.getByRole('button', { name: 'Voltar para o início' }).click()
    await expect(page).toHaveURL(/\/$/)

    await sidebarNav.getByRole('link', { name: 'Consultas' }).click()
    await expect(page).toHaveURL(/\/appointments$/)
    const medicoApptRow = page.getByRole('row').filter({ hasText: run.pacienteNome }).filter({ hasText: run.medicoNome })
    await expect(medicoApptRow).toBeVisible()
    await expect(medicoApptRow.getByText('Check-in')).toBeVisible()

    // Médico inicia o atendimento (CHECK_IN -> EM_ATENDIMENTO)
    await medicoApptRow.getByRole('button', { name: 'Iniciar atendimento' }).click()
    await expect(page.getByText('Atendimento iniciado')).toBeVisible()
    await expect(medicoApptRow.getByText('Em atendimento')).toBeVisible()
  })

  test('6. ROLE_MEDICO usa Workspace de Atendimento (alergia, rascunho, prescrição, atestado, finalização, adendo) e conclui consulta', async ({ page }) => {
    await loginAs(page, run.medicoLogin, run.medicoSenha)
    await expect(page).toHaveURL(/\/$/)

    const sidebarNav = page.locator('aside nav')
    await sidebarNav.getByRole('link', { name: 'Consultas' }).click()
    await expect(page).toHaveURL(/\/appointments$/)

    const medicoRow = page.getByRole('row').filter({ hasText: run.pacienteNome }).filter({ hasText: run.medicoNome })
    await expect(medicoRow).toBeVisible()
    await medicoRow.getByRole('button', { name: 'Abrir atendimento' }).click()
    await expect(page).toHaveURL(/\/appointments\/\d+\/attend$/)
    await expect(page.getByRole('heading', { name: new RegExp(run.pacienteNome) })).toBeVisible()

    // 1. Registra alergia GRAVE no banner clínico
    await page.getByRole('button', { name: /Registrar alergia/i }).click()
    const alergiaDialog = page.getByRole('dialog')
    await alergiaDialog.locator('#alergia-substancia').fill('Dipirona')
    await alergiaDialog.locator('#alergia-gravidade').click()
    await page.getByRole('option', { name: 'Grave', exact: true }).click()
    await alergiaDialog.getByRole('button', { name: 'Salvar alerta' }).click()
    await expect(alergiaDialog).toBeHidden()
    await expect(page.getByText('Alergia registrada com sucesso')).toBeVisible()
    await expect(page.getByText('Dipirona')).toBeVisible()

    // 2. Salva prontuário como RASCUNHO parcial (sem diagnóstico ainda)
    await page.locator('#ws-anamnese').fill('Dor frontal bilateral há 2 dias')
    await page.getByRole('button', { name: /Salvar rascunho/i }).click()
    await expect(page.getByText('Rascunho salvo com sucesso')).toBeVisible()

    // 3. Emite prescrição e atestado diretamente no Workspace (liberado em rascunho)
    await page.getByRole('button', { name: /Nova prescrição/i }).click()
    const prescDialog = page.getByRole('dialog')
    await prescDialog.getByPlaceholder('Medicamento *').fill('Paracetamol')
    await prescDialog.getByPlaceholder('Dosagem * (ex: 500mg)').fill('500mg')
    await prescDialog.getByPlaceholder('Posologia * (ex: 1 comp 8/8h)').fill('1 comprimido a cada 8h')
    await prescDialog.getByPlaceholder('Duração * (ex: 7 dias)').fill('3 dias')
    await prescDialog.getByRole('button', { name: 'Emitir prescrição' }).click()
    await expect(prescDialog).toBeHidden()
    await expect(page.getByText('Prescrição emitida com sucesso')).toBeVisible()

    await page.getByRole('tab', { name: /Atestados/i }).click()
    await page.getByRole('button', { name: /Novo atestado/i }).click()
    const atestDialog = page.getByRole('dialog')
    await atestDialog.locator('#ws-atestado-dias').fill('2')
    await atestDialog.locator('#ws-atestado-obs').fill('Repouso domiciliar')
    await atestDialog.getByRole('button', { name: 'Emitir atestado' }).click()
    await expect(atestDialog).toBeHidden()
    await expect(page.getByText('Atestado emitido com sucesso')).toBeVisible()

    // 4. Preenche diagnóstico e finaliza prontuário
    await page.locator('#ws-diagnostico').fill('Cefaleia tensional revisada')
    await page.locator('#ws-cid10').fill('G44.2')
    await page.locator('#ws-observacoes').fill('Hidratação e acompanhamento')
    await page.getByRole('button', { name: /Finalizar prontuário/i }).click()
    await expect(page.getByText('Prontuário finalizado com sucesso')).toBeVisible()

    // 5. Adiciona adendo imutável
    await page.locator('#ws-adendo').fill('Evolução complementar: orientado retorno em 7 dias.')
    await page.getByRole('button', { name: /Adicionar adendo/i }).click()
    await expect(page.getByText('Adendo registrado com sucesso')).toBeVisible()
    await expect(page.getByText('Evolução complementar: orientado retorno em 7 dias.')).toBeVisible()

    // 6. Conclui a consulta no próprio workspace
    await page.getByRole('button', { name: /Concluir consulta/i }).click()
    await expect(page.getByText('Consulta concluída com sucesso')).toBeVisible()

    // 7. Abre a Ficha do Paciente e valida alergia + aba Histórico Clínico visíveis para ROLE_MEDICO
    await page.getByRole('link', { name: /Ficha do Paciente/i }).click()
    await expect(page).toHaveURL(/\/patients\/\d+$/)
    await expect(page.getByText('Dipirona')).toBeVisible()
    await expect(page.getByRole('tab', { name: /Histórico Clínico/i })).toBeVisible()
  })

  test('7. ROLE_ADMIN cria ROLE_AUDITOR que audita prontuário/prescrição e inativa prontuário', async ({ page }) => {
    await loginAs(page, ADMIN_LOGIN, ADMIN_PASSWORD)
    await expect(page).toHaveURL(/\/users$/)

    await page.getByRole('button', { name: 'Novo usuário' }).first().click()
    const userDialog = page.getByRole('dialog')
    await userDialog.locator('#login').fill(run.auditorLogin)
    await userDialog.locator('#senha').fill(run.auditorSenha)
    await userDialog.locator('#confirmarSenha').fill(run.auditorSenha)
    await userDialog.locator('#role').click()
    await page.getByRole('option', { name: 'Auditor', exact: true }).click()
    await userDialog.getByRole('button', { name: 'Cadastrar' }).click()

    await expect(userDialog).toBeHidden()
    await expect(page.getByText('Usuário cadastrado com sucesso')).toBeVisible()

    // Autentica como ROLE_AUDITOR (home em /audit + acesso de leitura às telas clínicas/operacionais)
    await loginAs(page, run.auditorLogin, run.auditorSenha)
    await expect(page).toHaveURL(/\/audit$/)

    const sidebarNav = page.locator('aside nav')
    await expect(sidebarNav.getByRole('link', { name: 'Auditoria LGPD' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Prontuários' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Consultas' })).toBeVisible()
    await expect(sidebarNav.getByRole('link', { name: 'Usuários' })).toHaveCount(0)
    await expect(sidebarNav.getByRole('link', { name: 'IA clínica' })).toHaveCount(0)

    // Abre trilha do prontuário e inspeciona o recurso PRESCRICAO vinculado
    await page.getByRole('row').filter({ hasText: run.pacienteNome }).click()
    await expect(page.getByText('Histórico de acessos', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Prescrição #\d+$/ }).first()).toBeVisible()

    await page.getByRole('button', { name: /^Prescrição #\d+$/ }).first().click()
    await expect(page.getByText(/Trilha de auditoria — Prescrição #\d+/)).toBeVisible()

    // Navega para Prontuários em modo governança e realiza inativação lógica
    await sidebarNav.getByRole('link', { name: 'Prontuários' }).click()
    await expect(page).toHaveURL(/\/medical-records$/)

    const pronRow = page.getByRole('row').filter({ hasText: run.pacienteNome })
    await expect(pronRow).toBeVisible()
    await expect(page.getByRole('button', { name: 'Novo Prontuário' })).toHaveCount(0)

    await pronRow.getByRole('button', { name: 'Inativar prontuário' }).click()
    const confirmDialog = page.getByRole('dialog')
    await confirmDialog.getByRole('button', { name: 'Confirmar Inativação' }).click()

    await expect(confirmDialog).toBeHidden()
    await expect(page.getByText('Prontuário inativado com sucesso')).toBeVisible()
  })
})
