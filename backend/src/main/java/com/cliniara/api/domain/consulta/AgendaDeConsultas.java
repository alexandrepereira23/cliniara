package com.cliniara.api.domain.consulta;

import com.cliniara.api.domain.agenda.BloqueioAgendaRepository;
import com.cliniara.api.domain.convenio.Convenio;
import com.cliniara.api.domain.convenio.ConvenioRepository;
import com.cliniara.api.domain.convenio.TipoConvenio;
import com.cliniara.api.domain.medico.DisponibilidadeMedicoRepository;
import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.medico.MedicoConvenioRepository;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.paciente.ConvenioPaciente;
import com.cliniara.api.domain.paciente.ConvenioPacienteRepository;
import com.cliniara.api.domain.paciente.PacienteRepository;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.exception.ValidacaoException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Objects;
import java.util.Optional;

@Service
public class AgendaDeConsultas {

    private static final LocalTime ABERTURA_CLINICA = LocalTime.of(7, 0);
    private static final LocalTime FECHAMENTO_CLINICA = LocalTime.of(19, 0);

    private final ConsultaRepository consultaRepository;
    private final MedicoRepository medicoRepository;
    private final PacienteRepository pacienteRepository;
    private final DisponibilidadeMedicoRepository disponibilidadeRepository;
    private final ConvenioRepository convenioRepository;
    private final MedicoConvenioRepository medicoConvenioRepository;
    private final ConvenioPacienteRepository convenioPacienteRepository;
    private final HistoricoStatusConsultaRepository historicoStatusRepository;
    private final BloqueioAgendaRepository bloqueioAgendaRepository;

    public AgendaDeConsultas(ConsultaRepository consultaRepository,
                             MedicoRepository medicoRepository,
                             PacienteRepository pacienteRepository,
                             DisponibilidadeMedicoRepository disponibilidadeRepository,
                             ConvenioRepository convenioRepository,
                             MedicoConvenioRepository medicoConvenioRepository,
                             ConvenioPacienteRepository convenioPacienteRepository,
                             HistoricoStatusConsultaRepository historicoStatusRepository,
                             BloqueioAgendaRepository bloqueioAgendaRepository) {
        this.consultaRepository = consultaRepository;
        this.medicoRepository = medicoRepository;
        this.pacienteRepository = pacienteRepository;
        this.disponibilidadeRepository = disponibilidadeRepository;
        this.convenioRepository = convenioRepository;
        this.medicoConvenioRepository = medicoConvenioRepository;
        this.convenioPacienteRepository = convenioPacienteRepository;
        this.historicoStatusRepository = historicoStatusRepository;
        this.bloqueioAgendaRepository = bloqueioAgendaRepository;
    }

    public DadosDetalhamentoConsulta agendar(DadosAgendamentoConsulta dados) {
        return agendar(dados, null);
    }

    public DadosDetalhamentoConsulta agendar(DadosAgendamentoConsulta dados, Usuario usuario) {

        // 1. Lock pessimista do médico (quando especificado) antes de abrir snapshot de conflitos no MySQL InnoDB
        Medico medico = null;
        if (dados.idMedico() != null) {
            var medicoOptional = medicoRepository.findByIdComBloqueio(dados.idMedico());
            if (medicoOptional.isEmpty() || !medicoOptional.get().isAtivo()) {
                throw new ValidacaoException("Médico não existe ou está inativo no sistema!");
            }
            medico = medicoOptional.get();
        }

        // 2. Validação de existência/atividade do paciente
        var paciente = pacienteRepository.findById(dados.idPaciente());
        if (paciente.isEmpty() || !paciente.get().isAtivo()) {
            throw new ValidacaoException("Paciente não existe ou está inativo no sistema!");
        }

        // 3. Retorno (se houver) e resolução do médico de origem com lock pessimista
        Consulta consultaOrigem = null;
        if (dados.consultaOrigemId() != null) {
            consultaOrigem = validarRetorno(dados.consultaOrigemId(), dados.idPaciente(), dados.idMedico(), dados.data());
            if (medico == null) {
                var medicoOrigem = consultaOrigem.getMedico();
                if (medicoOrigem == null || !medicoOrigem.isAtivo()) {
                    throw new ValidacaoException("O médico da consulta original está inativo no sistema!");
                }
                medico = medicoRepository.findByIdComBloqueio(medicoOrigem.getId())
                        .filter(Medico::isAtivo)
                        .orElseThrow(() -> new ValidacaoException("O médico da consulta original está inativo no sistema!"));
            }
        }

        // 4. Duração efetiva e validações temporais
        int duracaoMinutos = resolverDuracao(dados.duracaoMinutos(), medico);
        LocalDateTime dataHoraInicio = dados.data();
        LocalDateTime dataHoraFim = dataHoraInicio.plusMinutes(duracaoMinutos);

        var prioridade = dados.prioridade() != null ? dados.prioridade() : PrioridadeConsulta.ROTINA;
        validarHorarioFuncionamento(dataHoraInicio, dataHoraFim);
        validarAntecedenciaMinima(dataHoraInicio, prioridade);
        validarPacienteComConflitoNoIntervalo(dados.idPaciente(), dataHoraInicio, dataHoraFim);

        // 5. Escolha automática do médico ou validação de disponibilidade/bloqueios/conflito do médico escolhido
        if (medico == null) {
            Medico candidato = escolherMedicoAleatorio(dataHoraInicio, dataHoraFim, dados.convenioId());
            if (candidato != null) {
                medico = medicoRepository.findByIdComBloqueio(candidato.getId())
                        .filter(Medico::isAtivo)
                        .orElse(null);
            }
            if (medico == null) {
                throw new ValidacaoException("Não existe médico disponível na data e horário informados!");
            }
            validarDisponibilidadeMedico(medico.getId(), dataHoraInicio, dataHoraFim);
            validarBloqueioAgenda(medico.getId(), dataHoraInicio, dataHoraFim);
            validarMedicoOcupado(medico.getId(), dataHoraInicio, dataHoraFim);
        } else {
            validarDisponibilidadeMedico(medico.getId(), dataHoraInicio, dataHoraFim);
            validarBloqueioAgenda(medico.getId(), dataHoraInicio, dataHoraFim);
            validarMedicoOcupado(medico.getId(), dataHoraInicio, dataHoraFim);
        }

        // 6. Persistência e elegibilidade de convênio
        var consulta = consultaOrigem != null
                ? new Consulta(medico, paciente.get(), dataHoraInicio, prioridade, consultaOrigem, duracaoMinutos)
                : new Consulta(medico, paciente.get(), dataHoraInicio, prioridade, duracaoMinutos);

        if (dados.convenioId() != null) {
            Convenio convenio = validarConvenio(dados.convenioId(), medico.getId(), dados.idPaciente(), dataHoraInicio);
            consulta.setConvenio(convenio);
        }

        consultaRepository.save(consulta);

        String motivoInicial = consultaOrigem != null
                ? "Retorno agendado a partir da consulta #" + consultaOrigem.getId()
                : "Consulta agendada";
        registrarHistorico(consulta, null, StatusConsulta.AGENDADA, usuario, motivoInicial);

        // 7. Retorno
        return new DadosDetalhamentoConsulta(consulta);
    }

    // ------------------ TRANSIÇÕES DO CICLO DA CONSULTA ------------------

    public DadosDetalhamentoConsulta confirmar(Long idConsulta, Usuario usuario) {
        var consulta = buscarConsultaOuErro(idConsulta);
        var statusAnterior = consulta.getStatus();
        consulta.confirmar();
        registrarHistorico(consulta, statusAnterior, consulta.getStatus(), usuario, "Consulta confirmada pela recepção");
        return new DadosDetalhamentoConsulta(consulta);
    }

    public DadosDetalhamentoConsulta registrarCheckIn(Long idConsulta, Usuario usuario) {
        var consulta = buscarConsultaOuErro(idConsulta);
        var statusAnterior = consulta.getStatus();
        consulta.registrarCheckIn();
        registrarHistorico(consulta, statusAnterior, consulta.getStatus(), usuario, "Check-in realizado na recepção");
        return new DadosDetalhamentoConsulta(consulta);
    }

    public DadosDetalhamentoConsulta iniciarAtendimento(Long idConsulta, Usuario usuario) {
        var consulta = buscarConsultaOuErro(idConsulta);
        validarMedicoResponsavel(consulta, usuario);
        var statusAnterior = consulta.getStatus();
        consulta.iniciarAtendimento();
        registrarHistorico(consulta, statusAnterior, consulta.getStatus(), usuario, "Atendimento iniciado pelo médico");
        return new DadosDetalhamentoConsulta(consulta);
    }

    public DadosDetalhamentoConsulta concluirAtendimento(Long idConsulta, Usuario usuario) {
        var consulta = buscarConsultaOuErro(idConsulta);
        validarMedicoResponsavel(consulta, usuario);
        var statusAnterior = consulta.getStatus();
        consulta.concluirAtendimento();
        registrarHistorico(consulta, statusAnterior, consulta.getStatus(), usuario, "Atendimento concluído pelo médico");
        return new DadosDetalhamentoConsulta(consulta);
    }

    public DadosDetalhamentoConsulta registrarAusencia(Long idConsulta, DadosAusenciaConsulta dados, Usuario usuario) {
        var consulta = buscarConsultaOuErro(idConsulta);
        if (consulta.getDataHora().toLocalDate().isAfter(LocalDate.now())) {
            throw new ValidacaoException("Ausência só pode ser registrada na data da consulta ou após o horário agendado.");
        }
        var statusAnterior = consulta.getStatus();
        consulta.registrarAusencia();
        String motivo = (dados != null && dados.observacao() != null && !dados.observacao().isBlank())
                ? dados.observacao().trim()
                : "Paciente ausente";
        registrarHistorico(consulta, statusAnterior, consulta.getStatus(), usuario, motivo);
        return new DadosDetalhamentoConsulta(consulta);
    }

    public DadosDetalhamentoConsulta reagendar(Long idConsulta, DadosReagendamentoConsulta dados, Usuario usuario) {
        var consultaAtual = buscarConsultaOuErro(idConsulta);

        if (!consultaAtual.getStatus().permiteCancelamentoOuReagendamento()) {
            throw new ValidacaoException("A consulta no status " + consultaAtual.getStatus() + " não pode ser reagendada.");
        }

        if (dados.solicitadoPor() == CanceladoPor.PACIENTE
                && consultaAtual.getDataHora().isBefore(LocalDateTime.now().plusHours(24))) {
            throw new ValidacaoException("Reagendamento solicitado pelo paciente exige antecedência mínima de 24 horas.");
        }

        var paciente = consultaAtual.getPaciente();
        if (paciente == null || !paciente.isAtivo()) {
            throw new ValidacaoException("Paciente não existe ou está inativo no sistema!");
        }

        Long medicoDestinoId = dados.idMedico() != null ? dados.idMedico() : consultaAtual.getMedico().getId();
        var medicoDestino = medicoRepository.findByIdComBloqueio(medicoDestinoId)
                .filter(Medico::isAtivo)
                .orElseThrow(() -> new ValidacaoException("Médico não existe ou está inativo no sistema!"));

        int duracaoMinutos = dados.duracaoMinutos() != null
                ? resolverDuracao(dados.duracaoMinutos(), medicoDestino)
                : consultaAtual.getDuracaoMinutosEfetiva();

        if (Objects.equals(medicoDestino.getId(), consultaAtual.getMedico().getId())
                && Objects.equals(dados.novaData(), consultaAtual.getDataHora())
                && duracaoMinutos == consultaAtual.getDuracaoMinutosEfetiva()) {
            throw new ValidacaoException("A nova data/horário ou médico deve ser diferente do agendamento atual.");
        }

        LocalDateTime novaDataFim = dados.novaData().plusMinutes(duracaoMinutos);
        var prioridade = consultaAtual.getPrioridade() != null ? consultaAtual.getPrioridade() : PrioridadeConsulta.ROTINA;
        validarHorarioFuncionamento(dados.novaData(), novaDataFim);
        validarAntecedenciaMinima(dados.novaData(), prioridade);

        var statusAnterior = consultaAtual.getStatus();
        consultaAtual.marcarComoReagendada();
        consultaRepository.saveAndFlush(consultaAtual);

        Consulta consultaOrigem = consultaAtual.getConsultaOrigem();
        if (consultaOrigem != null) {
            validarRetorno(consultaOrigem.getId(), paciente.getId(), medicoDestino.getId(), dados.novaData());
        }
        validarPacienteComConflitoNoIntervalo(paciente.getId(), dados.novaData(), novaDataFim);

        validarDisponibilidadeMedico(medicoDestino.getId(), dados.novaData(), novaDataFim);
        validarBloqueioAgenda(medicoDestino.getId(), dados.novaData(), novaDataFim);
        validarMedicoOcupado(medicoDestino.getId(), dados.novaData(), novaDataFim);

        var novaConsulta = consultaOrigem != null
                ? new Consulta(medicoDestino, paciente, dados.novaData(), prioridade, consultaOrigem, duracaoMinutos)
                : new Consulta(medicoDestino, paciente, dados.novaData(), prioridade, duracaoMinutos);
        novaConsulta.setConsultaReagendadaDe(consultaAtual);

        if (consultaAtual.getConvenio() != null) {
            Convenio convenioValidado = validarConvenio(
                    consultaAtual.getConvenio().getId(),
                    medicoDestino.getId(),
                    paciente.getId(),
                    dados.novaData()
            );
            novaConsulta.setConvenio(convenioValidado);
        }

        consultaRepository.save(novaConsulta);

        String motivoBase = (dados.motivo() != null && !dados.motivo().isBlank())
                ? dados.motivo().trim()
                : "Reagendamento solicitado por " + dados.solicitadoPor().name();
        String motivoOriginal = novaConsulta.getId() != null
                ? motivoBase + " (nova consulta #" + novaConsulta.getId() + ")"
                : motivoBase;
        registrarHistorico(consultaAtual, statusAnterior, StatusConsulta.REAGENDADA, usuario, motivoOriginal);

        String motivoNova = consultaAtual.getId() != null
                ? "Reagendada a partir da consulta #" + consultaAtual.getId() + " — " + motivoBase
                : "Reagendada — " + motivoBase;
        registrarHistorico(novaConsulta, null, StatusConsulta.AGENDADA, usuario, motivoNova);

        return new DadosDetalhamentoConsulta(novaConsulta);
    }

    // ------------------ MÉTODO DE CANCELAMENTO ------------------

    public void cancelar(DadosCancelamentoConsulta dados) {
        cancelar(dados, null);
    }

    public void cancelar(DadosCancelamentoConsulta dados, Usuario usuario) {
        var consulta = consultaRepository.findById(dados.idConsulta())
                .orElseThrow(() -> new ValidacaoException("ID da consulta informado não existe!"));

        if (!consulta.getStatus().permiteCancelamentoOuReagendamento()) {
            throw new ValidacaoException("A consulta no status " + consulta.getStatus() + " não pode ser cancelada.");
        }

        if (dados.motivo() == MotivoCancelamento.MEDICO_CANCELOU && dados.canceladoPor() == CanceladoPor.PACIENTE) {
            throw new ValidacaoException("Cancelamento por indisponibilidade médica não pode ser atribuído ao paciente.");
        }

        CanceladoPor canceladoPorEfetivo = resolverCanceladoPor(dados);
        if (canceladoPorEfetivo == CanceladoPor.PACIENTE
                && consulta.getDataHora().isBefore(LocalDateTime.now().plusHours(24))) {
            throw new ValidacaoException("Consulta somente pode ser cancelada pelo paciente com antecedência mínima de 24 horas.");
        }

        var statusAnterior = consulta.getStatus();
        consulta.cancelar(dados.motivo(), canceladoPorEfetivo);
        registrarHistorico(
                consulta,
                statusAnterior,
                StatusConsulta.CANCELADA,
                usuario,
                dados.motivo().name() + " (" + canceladoPorEfetivo.name() + ")"
        );
    }

    // ------------------ MÉTODOS DE VALIDAÇÃO DE REGRA DE NEGÓCIO ------------------

    private Consulta buscarConsultaOuErro(Long idConsulta) {
        return consultaRepository.findById(idConsulta)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Consulta não encontrada."));
    }

    private void validarMedicoResponsavel(Consulta consulta, Usuario usuario) {
        if (usuario == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário médico não identificado.");
        }
        var medicoLogado = medicoRepository.findByUsuario(usuario)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico."));
        if (!Objects.equals(consulta.getMedico().getId(), medicoLogado.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas o médico responsável pela consulta pode executar esta ação.");
        }
    }

    private CanceladoPor resolverCanceladoPor(DadosCancelamentoConsulta dados) {
        if (dados.motivo() == MotivoCancelamento.MEDICO_CANCELOU) {
            return CanceladoPor.CLINICA;
        }
        if (dados.canceladoPor() != null) {
            return dados.canceladoPor();
        }
        return CanceladoPor.PACIENTE;
    }

    private void registrarHistorico(
            Consulta consulta,
            StatusConsulta statusAnterior,
            StatusConsulta statusNovo,
            Usuario usuario,
            String motivo
    ) {
        if (historicoStatusRepository != null) {
            historicoStatusRepository.save(new HistoricoStatusConsulta(consulta, statusAnterior, statusNovo, usuario, motivo));
        }
    }

    private Convenio validarConvenio(Long convenioId, Long medicoId, Long pacienteId, LocalDateTime dataConsulta) {
        Convenio convenio = convenioRepository.findById(convenioId)
                .orElseThrow(() -> new ValidacaoException("Convênio informado não encontrado."));
        if (!convenio.isAtivo()) {
            throw new ValidacaoException("Convênio informado está inativo.");
        }
        if (!medicoConvenioRepository.existsByMedicoIdAndConvenioIdAndAtivoTrue(medicoId, convenioId)) {
            throw new ValidacaoException("Médico não aceita o convênio informado.");
        }
        if (convenio.getTipo() == TipoConvenio.PLANO) {
            var vinculoPaciente = convenioPacienteRepository
                    .findByPacienteIdAndConvenioId(pacienteId, convenioId)
                    .filter(ConvenioPaciente::isAtivo)
                    .orElseThrow(() -> new ValidacaoException("Paciente não possui vínculo ativo com o convênio informado."));
            if (vinculoPaciente.getValidade() != null
                    && vinculoPaciente.getValidade().isBefore(dataConsulta.toLocalDate())) {
                throw new ValidacaoException("A carteirinha do paciente neste convênio está vencida para a data da consulta.");
            }
        }
        return convenio;
    }

    private int resolverDuracao(Integer duracaoInformada, Medico medico) {
        int duracao = duracaoInformada != null
                ? duracaoInformada
                : (medico != null ? medico.getDuracaoConsultaMinutosEfetiva() : 30);
        if (duracao < 15 || duracao > 120) {
            throw new ValidacaoException("A duração da consulta deve estar entre 15 e 120 minutos.");
        }
        return duracao;
    }

    private void validarHorarioFuncionamento(LocalDateTime inicio, LocalDateTime fim) {
        var diaDaSemana = inicio.getDayOfWeek();

        if (diaDaSemana == DayOfWeek.SUNDAY) {
            throw new ValidacaoException("Clínica não funciona aos domingos.");
        }

        if (inicio.toLocalTime().isBefore(ABERTURA_CLINICA) || !inicio.toLocalTime().isBefore(FECHAMENTO_CLINICA)) {
            throw new ValidacaoException("Horário de agendamento fora do funcionamento da clínica.");
        }

        if (!fim.toLocalDate().equals(inicio.toLocalDate()) || fim.toLocalTime().isAfter(FECHAMENTO_CLINICA)) {
            throw new ValidacaoException("O horário de término da consulta excede o funcionamento da clínica (19:00).");
        }
    }

    private void validarAntecedenciaMinima(LocalDateTime data, PrioridadeConsulta prioridade) {
        if (prioridade == PrioridadeConsulta.URGENCIA) {
            return;
        }
        var agora = LocalDateTime.now();
        int minutosMinimos = prioridade == PrioridadeConsulta.PRIORITARIO ? 10 : 30;
        if (data.isBefore(agora.plusMinutes(minutosMinimos))) {
            throw new ValidacaoException(
                    "Consulta deve ser agendada com antecedência mínima de " + minutosMinimos + " minutos.");
        }
    }

    private void validarPacienteComConflitoNoIntervalo(Long idPaciente, LocalDateTime inicio, LocalDateTime fim) {
        var conflitos = consultaRepository.findConflitosIntervaloPacienteComBloqueio(idPaciente, inicio, fim);
        if (!conflitos.isEmpty()) {
            throw new ValidacaoException("Paciente já possui outra consulta ativa sobreposta neste horário.");
        }
    }

    private void validarMedicoOcupado(Long idMedico, LocalDateTime inicio, LocalDateTime fim) {
        var conflitos = consultaRepository.findConflitosIntervaloMedicoComBloqueio(idMedico, inicio, fim);
        if (!conflitos.isEmpty()) {
            throw new ValidacaoException("Médico já possui outra consulta ATIVA sobreposta neste intervalo.");
        }
    }

    private void validarBloqueioAgenda(Long medicoId, LocalDateTime inicio, LocalDateTime fim) {
        if (bloqueioAgendaRepository != null
                && bloqueioAgendaRepository.existsBloqueioAtivoNoIntervalo(medicoId, inicio, fim)) {
            throw new ValidacaoException("Existe um bloqueio de agenda ou feriado cadastrado para este período.");
        }
    }

    private void validarDisponibilidadeMedico(long medicoId, LocalDateTime inicio, LocalDateTime fim) {
        var diaSemana = inicio.getDayOfWeek();
        boolean temDisponibilidade = disponibilidadeRepository
                .existsByMedicoIdAndDiaSemanaAndHoraInicioLessThanEqualAndHoraFimGreaterThanEqualAndAtivoTrue(
                        medicoId, diaSemana, inicio.toLocalTime(), fim.toLocalTime());
        if (!temDisponibilidade) {
            throw new ValidacaoException("Médico não possui disponibilidade cadastrada para todo o intervalo solicitado.");
        }
    }

    private Consulta validarRetorno(Long consultaOrigemId, Long idPaciente, Long idMedicoInformado, LocalDateTime dataRetorno) {
        var origem = consultaRepository.findById(consultaOrigemId)
                .orElseThrow(() -> new ValidacaoException("Consulta de origem não encontrada!"));

        if (!origem.isAtivo() || origem.getStatus() != StatusConsulta.CONCLUIDA) {
            throw new ValidacaoException("O retorno só pode ser agendado para uma consulta já concluída.");
        }

        if (!Objects.equals(origem.getPaciente().getId(), idPaciente)) {
            throw new ValidacaoException("O retorno deve pertencer ao mesmo paciente da consulta original.");
        }

        if (!dataRetorno.isAfter(origem.getDataHora())) {
            throw new ValidacaoException("O retorno deve ocorrer após a data e horário da consulta original.");
        }

        if (dataRetorno.isAfter(origem.getDataHora().plusDays(30))) {
            throw new ValidacaoException("Retorno deve ocorrer em até 30 dias após a consulta original.");
        }

        if (consultaRepository.existsByConsultaOrigemIdAndAtivoTrue(consultaOrigemId)) {
            throw new ValidacaoException("Já existe um retorno ativo agendado para esta consulta.");
        }

        if (idMedicoInformado != null && !Objects.equals(idMedicoInformado, origem.getMedico().getId())) {
            throw new ValidacaoException("O retorno deve ser agendado com o mesmo médico da consulta original.");
        }

        return origem;
    }

    private Medico escolherMedicoAleatorio(LocalDateTime inicio, LocalDateTime fim, Long convenioId) {
        var diaSemana = inicio.getDayOfWeek().name();
        Optional<Medico> medicoOptional = medicoRepository.escolherMedicoAleatorioLivreNoIntervalo(
                inicio, fim, diaSemana, inicio.toLocalTime(), fim.toLocalTime(), convenioId);
        return medicoOptional.orElse(null);
    }
}
