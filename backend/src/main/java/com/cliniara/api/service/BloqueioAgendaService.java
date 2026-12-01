package com.cliniara.api.service;

import com.cliniara.api.domain.agenda.*;
import com.cliniara.api.domain.consulta.ConsultaRepository;
import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.exception.ConflitoException;
import com.cliniara.api.exception.ValidacaoException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Objects;

@Service
public class BloqueioAgendaService {

    private final BloqueioAgendaRepository bloqueioRepository;
    private final MedicoRepository medicoRepository;
    private final ConsultaRepository consultaRepository;

    public BloqueioAgendaService(
            BloqueioAgendaRepository bloqueioRepository,
            MedicoRepository medicoRepository,
            ConsultaRepository consultaRepository
    ) {
        this.bloqueioRepository = bloqueioRepository;
        this.medicoRepository = medicoRepository;
        this.consultaRepository = consultaRepository;
    }

    @Transactional
    public DadosListagemBloqueioAgenda cadastrar(DadosCadastroBloqueioAgenda dados, Usuario usuario) {
        if (!dados.inicio().isBefore(dados.fim())) {
            throw new ValidacaoException("A data/hora de início do bloqueio deve ser anterior à data/hora de fim.");
        }

        boolean isMedico = usuario != null && usuario.getAuthorities().contains(Perfil.ROLE_MEDICO);
        Medico medicoAlvo = null;

        if (isMedico) {
            var medicoLogado = medicoRepository.findByUsuario(usuario)
                    .filter(Medico::isAtivo)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário médico não possui cadastro ativo."));

            if (dados.medicoId() != null && !Objects.equals(dados.medicoId(), medicoLogado.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Médicos só podem cadastrar bloqueios para a própria agenda.");
            }
            if (dados.tipo() == TipoBloqueioAgenda.FERIADO || dados.tipo() == TipoBloqueioAgenda.BLOQUEIO_CLINICA) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas a recepção pode cadastrar feriados ou bloqueios globais da clínica.");
            }
            medicoAlvo = medicoRepository.findByIdComBloqueio(medicoLogado.getId())
                    .filter(Medico::isAtivo)
                    .orElseThrow(() -> new ValidacaoException("Médico não encontrado ou inativo."));
        } else if (dados.medicoId() != null) {
            medicoAlvo = medicoRepository.findByIdComBloqueio(dados.medicoId())
                    .filter(Medico::isAtivo)
                    .orElseThrow(() -> new ValidacaoException("Médico não encontrado ou inativo."));
        }

        Long medicoIdFiltro = medicoAlvo != null ? medicoAlvo.getId() : null;
        long consultasPendentes = consultaRepository.countConsultasPendentesNoIntervalo(
                medicoIdFiltro, dados.inicio(), dados.fim());

        if (consultasPendentes > 0) {
            String escopo = medicoAlvo != null ? "na agenda de " + medicoAlvo.getNome() : "na agenda da clínica";
            throw new ConflitoException(
                    "Não é possível criar o bloqueio pois existem " + consultasPendentes
                            + " consulta(s) ativa(s) " + escopo + " neste período. "
                            + "Reagende ou cancele as consultas antes de bloquear.");
        }

        var bloqueio = new BloqueioAgenda(
                medicoAlvo,
                dados.inicio(),
                dados.fim(),
                dados.tipo(),
                dados.motivo().trim()
        );
        bloqueioRepository.save(bloqueio);
        return new DadosListagemBloqueioAgenda(bloqueio);
    }

    @Transactional(readOnly = true)
    public Page<DadosListagemBloqueioAgenda> listar(
            Pageable paginacao,
            Usuario usuario,
            Long medicoId,
            LocalDate dataInicio,
            LocalDate dataFim,
            boolean apenasGlobais
    ) {
        if (dataInicio != null && dataFim != null && dataInicio.isAfter(dataFim)) {
            throw new ValidacaoException("A data inicial não pode ser posterior à data final.");
        }

        Long medicoFiltro = medicoId;
        boolean filtroGlobais = apenasGlobais;

        if (usuario != null && usuario.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medicoLogado = medicoRepository.findByUsuario(usuario)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico."));
            medicoFiltro = medicoLogado.getId();
            filtroGlobais = false;
        }

        LocalDateTime inicio = dataInicio != null ? dataInicio.atStartOfDay() : null;
        LocalDateTime fimExclusivo = dataFim != null ? dataFim.plusDays(1).atStartOfDay() : null;

        return bloqueioRepository
                .findAllAtivosComFiltros(medicoFiltro, filtroGlobais, inicio, fimExclusivo, paginacao)
                .map(DadosListagemBloqueioAgenda::new);
    }

    @Transactional
    public void remover(Long id, Usuario usuario) {
        var bloqueio = bloqueioRepository.findById(id)
                .filter(BloqueioAgenda::isAtivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bloqueio de agenda não encontrado."));

        if (usuario != null && usuario.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medicoLogado = medicoRepository.findByUsuario(usuario)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico."));
            if (bloqueio.isGlobal() || !Objects.equals(bloqueio.getMedico().getId(), medicoLogado.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Médicos só podem remover bloqueios da própria agenda.");
            }
        }

        bloqueio.inativar();
        bloqueioRepository.save(bloqueio);
    }
}
