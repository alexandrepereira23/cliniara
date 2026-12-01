package com.cliniara.api.service;

import com.cliniara.api.domain.agenda.BloqueioAgendaRepository;
import com.cliniara.api.domain.agenda.DadosListagemBloqueioAgenda;
import com.cliniara.api.domain.consulta.*;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.exception.ValidacaoException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;

@Service
public class ConsultaService {

    private final AgendaDeConsultas agendaDeConsultas;
    private final ConsultaRepository consultaRepository;
    private final HistoricoStatusConsultaRepository historicoStatusRepository;
    private final MedicoRepository medicoRepository;
    private final AgendaSlotsService agendaSlotsService;
    private final BloqueioAgendaRepository bloqueioAgendaRepository;

    public ConsultaService(
            AgendaDeConsultas agendaDeConsultas,
            ConsultaRepository consultaRepository,
            HistoricoStatusConsultaRepository historicoStatusRepository,
            MedicoRepository medicoRepository,
            AgendaSlotsService agendaSlotsService,
            BloqueioAgendaRepository bloqueioAgendaRepository
    ) {
        this.agendaDeConsultas = agendaDeConsultas;
        this.consultaRepository = consultaRepository;
        this.historicoStatusRepository = historicoStatusRepository;
        this.medicoRepository = medicoRepository;
        this.agendaSlotsService = agendaSlotsService;
        this.bloqueioAgendaRepository = bloqueioAgendaRepository;
    }

    @Transactional
    public DadosDetalhamentoConsulta agendar(DadosAgendamentoConsulta dados, Usuario usuario) {
        return agendaDeConsultas.agendar(dados, usuario);
    }

    @Transactional
    public void cancelar(DadosCancelamentoConsulta dados, Usuario usuario) {
        agendaDeConsultas.cancelar(dados, usuario);
    }

    @Transactional
    public DadosDetalhamentoConsulta confirmar(Long id, Usuario usuario) {
        return agendaDeConsultas.confirmar(id, usuario);
    }

    @Transactional
    public DadosDetalhamentoConsulta registrarCheckIn(Long id, Usuario usuario) {
        return agendaDeConsultas.registrarCheckIn(id, usuario);
    }

    @Transactional
    public DadosDetalhamentoConsulta iniciarAtendimento(Long id, Usuario usuario) {
        return agendaDeConsultas.iniciarAtendimento(id, usuario);
    }

    @Transactional
    public DadosDetalhamentoConsulta concluirAtendimento(Long id, Usuario usuario) {
        return agendaDeConsultas.concluirAtendimento(id, usuario);
    }

    @Transactional
    public DadosDetalhamentoConsulta registrarAusencia(Long id, DadosAusenciaConsulta dados, Usuario usuario) {
        return agendaDeConsultas.registrarAusencia(id, dados, usuario);
    }

    @Transactional
    public DadosDetalhamentoConsulta reagendar(Long id, DadosReagendamentoConsulta dados, Usuario usuario) {
        return agendaDeConsultas.reagendar(id, dados, usuario);
    }

    @Transactional(readOnly = true)
    public DadosListagemConsulta detalhar(Long id, Usuario usuario) {
        var consulta = consultaRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Consulta não encontrada"));

        if (usuario.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medico = medicoRepository.findByUsuario(usuario)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));
            if (!Objects.equals(consulta.getMedico().getId(), medico.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso negado a esta consulta");
            }
        }

        return new DadosListagemConsulta(consulta);
    }

    @Transactional(readOnly = true)
    public Page<DadosListagemConsulta> listar(
            Pageable paginacao,
            Usuario usuario,
            StatusConsulta status,
            boolean incluirEncerradas
    ) {
        return listar(paginacao, usuario, status, incluirEncerradas, null, null, null, null, null, null);
    }

    @Transactional(readOnly = true)
    public Page<DadosListagemConsulta> listar(
            Pageable paginacao,
            Usuario usuario,
            StatusConsulta status,
            boolean incluirEncerradas,
            String q,
            Long medicoId,
            LocalDate dataInicio,
            LocalDate dataFim
    ) {
        return listar(paginacao, usuario, status, incluirEncerradas, q, medicoId, null, null, dataInicio, dataFim);
    }

    @Transactional(readOnly = true)
    public Page<DadosListagemConsulta> listar(
            Pageable paginacao,
            Usuario usuario,
            StatusConsulta status,
            boolean incluirEncerradas,
            String q,
            Long medicoId,
            Long especialidadeId,
            Long pacienteId,
            LocalDate dataInicio,
            LocalDate dataFim
    ) {
        if (dataInicio != null && dataFim != null && dataInicio.isAfter(dataFim)) {
            throw new ValidacaoException("A data inicial não pode ser posterior à data final.");
        }

        String termo = BuscaUtil.paraLikeContendo(q);
        LocalDateTime inicio = dataInicio != null ? dataInicio.atStartOfDay() : null;
        LocalDateTime fimExclusivo = dataFim != null ? dataFim.plusDays(1).atStartOfDay() : null;
        boolean isMedico = usuario.getAuthorities().contains(Perfil.ROLE_MEDICO);

        boolean semFiltros = status == null
                && !incluirEncerradas
                && termo == null
                && (isMedico || (medicoId == null && especialidadeId == null))
                && pacienteId == null
                && inicio == null
                && fimExclusivo == null;

        if (semFiltros) {
            if (isMedico) {
                return consultaRepository.findAllByAtivoTrueAndMedicoUsuarioId(paginacao, usuario.getId())
                        .map(DadosListagemConsulta::new);
            }
            return consultaRepository.findAllByAtivoTrue(paginacao).map(DadosListagemConsulta::new);
        }

        if (isMedico) {
            return consultaRepository
                    .findAllByMedicoUsuarioIdWithFilters(
                            usuario.getId(), status, incluirEncerradas, termo, pacienteId, inicio, fimExclusivo, paginacao)
                    .map(DadosListagemConsulta::new);
        }
        return consultaRepository
                .findAllWithFilters(status, incluirEncerradas, termo, medicoId, especialidadeId, pacienteId, inicio, fimExclusivo, paginacao)
                .map(DadosListagemConsulta::new);
    }

    @Transactional(readOnly = true)
    public DadosHorariosDisponiveisDia consultarHorariosDisponiveis(
            Long medicoId,
            LocalDate data,
            Integer duracaoMinutos,
            Long consultaIgnoradaId
    ) {
        return agendaSlotsService.calcularHorariosDisponiveis(medicoId, data, duracaoMinutos, consultaIgnoradaId);
    }

    @Transactional(readOnly = true)
    public DadosAgendaPeriodo consultarAgendaPeriodo(
            LocalDate dataInicio,
            LocalDate dataFim,
            Long medicoId,
            Long especialidadeId,
            boolean incluirEncerradas,
            Usuario usuario
    ) {
        if (dataInicio == null || dataFim == null) {
            throw new ValidacaoException("Informe dataInicio e dataFim para consultar a agenda.");
        }
        if (dataInicio.isAfter(dataFim)) {
            throw new ValidacaoException("A data inicial não pode ser posterior à data final.");
        }
        if (ChronoUnit.DAYS.between(dataInicio, dataFim) > 13) {
            throw new ValidacaoException("A consulta de agenda por período suporta no máximo 14 dias.");
        }

        Long medicoFiltro = medicoId;
        Long especialidadeFiltro = especialidadeId;

        if (usuario != null && usuario.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medicoLogado = medicoRepository.findByUsuario(usuario)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico."));
            medicoFiltro = medicoLogado.getId();
            especialidadeFiltro = null;
        }

        LocalDateTime inicio = dataInicio.atStartOfDay();
        LocalDateTime fimExclusivo = dataFim.plusDays(1).atStartOfDay();

        var consultas = consultaRepository
                .findAgendaNoPeriodo(medicoFiltro, especialidadeFiltro, incluirEncerradas, inicio, fimExclusivo)
                .stream()
                .map(DadosListagemConsulta::new)
                .toList();

        var bloqueios = bloqueioAgendaRepository
                .findAllAtivosNoIntervalo(medicoFiltro, inicio, fimExclusivo)
                .stream()
                .map(DadosListagemBloqueioAgenda::new)
                .toList();

        return new DadosAgendaPeriodo(dataInicio, dataFim, consultas, bloqueios);
    }

    @Transactional(readOnly = true)
    public List<DadosHistoricoStatusConsulta> listarHistorico(Long consultaId, Usuario usuario) {
        var consulta = consultaRepository.findById(consultaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Consulta não encontrada."));

        if (usuario.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medico = medicoRepository.findByUsuario(usuario)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico."));
            if (!Objects.equals(consulta.getMedico().getId(), medico.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso negado ao histórico desta consulta.");
            }
        }

        return historicoStatusRepository.findAllByConsultaIdOrderByAlteradoEmAscIdAsc(consultaId)
                .stream()
                .map(DadosHistoricoStatusConsulta::new)
                .toList();
    }
}
