package com.cliniara.api.service;

import com.cliniara.api.domain.agenda.BloqueioAgenda;
import com.cliniara.api.domain.agenda.BloqueioAgendaRepository;
import com.cliniara.api.domain.consulta.*;
import com.cliniara.api.domain.medico.DisponibilidadeMedico;
import com.cliniara.api.domain.medico.DisponibilidadeMedicoRepository;
import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.exception.ValidacaoException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Service
public class AgendaSlotsService {

    private static final LocalTime ABERTURA_CLINICA = LocalTime.of(7, 0);
    private static final LocalTime FECHAMENTO_CLINICA = LocalTime.of(19, 0);

    private final MedicoRepository medicoRepository;
    private final DisponibilidadeMedicoRepository disponibilidadeRepository;
    private final ConsultaRepository consultaRepository;
    private final BloqueioAgendaRepository bloqueioRepository;

    public AgendaSlotsService(
            MedicoRepository medicoRepository,
            DisponibilidadeMedicoRepository disponibilidadeRepository,
            ConsultaRepository consultaRepository,
            BloqueioAgendaRepository bloqueioRepository
    ) {
        this.medicoRepository = medicoRepository;
        this.disponibilidadeRepository = disponibilidadeRepository;
        this.consultaRepository = consultaRepository;
        this.bloqueioRepository = bloqueioRepository;
    }

    @Transactional(readOnly = true)
    public DadosHorariosDisponiveisDia calcularHorariosDisponiveis(
            Long medicoId,
            LocalDate data,
            Integer duracaoMinutosParam,
            Long consultaIgnoradaId
    ) {
        if (medicoId == null || data == null) {
            throw new ValidacaoException("Informe o médico e a data para consultar os horários disponíveis.");
        }

        Medico medico = medicoRepository.findById(medicoId)
                .filter(Medico::isAtivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Médico não encontrado ou inativo."));

        int duracao = duracaoMinutosParam != null ? duracaoMinutosParam : medico.getDuracaoConsultaMinutosEfetiva();
        if (duracao < 15 || duracao > 120) {
            throw new ValidacaoException("A duração da consulta deve estar entre 15 e 120 minutos.");
        }

        if (data.getDayOfWeek() == DayOfWeek.SUNDAY) {
            return new DadosHorariosDisponiveisDia(
                    medico.getId(),
                    medico.getNome(),
                    data,
                    duracao,
                    true,
                    "Clínica não funciona aos domingos.",
                    List.of()
            );
        }

        List<DisponibilidadeMedico> janelas = disponibilidadeRepository
                .findAllByMedicoIdAndDiaSemanaAndAtivoTrueOrderByHoraInicioAsc(medico.getId(), data.getDayOfWeek());

        if (janelas.isEmpty()) {
            return new DadosHorariosDisponiveisDia(
                    medico.getId(),
                    medico.getNome(),
                    data,
                    duracao,
                    true,
                    "Médico não possui disponibilidade cadastrada neste dia da semana.",
                    List.of()
            );
        }

        LocalDateTime inicioDia = data.atStartOfDay();
        LocalDateTime fimDia = data.plusDays(1).atStartOfDay();

        List<BloqueioAgenda> bloqueios = bloqueioRepository.findAllAtivosNoIntervalo(medico.getId(), inicioDia, fimDia);
        List<Consulta> consultas = consultaRepository.findAllAtivasNoIntervaloByMedicoId(medico.getId(), inicioDia, fimDia)
                .stream()
                .filter(c -> consultaIgnoradaId == null || !Objects.equals(c.getId(), consultaIgnoradaId))
                .toList();

        LocalDateTime agora = LocalDateTime.now();
        List<DadosSlotHorario> slots = new ArrayList<>();

        for (DisponibilidadeMedico janela : janelas) {
            LocalTime inicioEfetivo = janela.getHoraInicio().isBefore(ABERTURA_CLINICA)
                    ? ABERTURA_CLINICA
                    : janela.getHoraInicio();
            LocalTime fimEfetivo = janela.getHoraFim().isAfter(FECHAMENTO_CLINICA)
                    ? FECHAMENTO_CLINICA
                    : janela.getHoraFim();

            LocalDateTime cursor = LocalDateTime.of(data, inicioEfetivo);
            LocalDateTime limiteJanela = LocalDateTime.of(data, fimEfetivo);

            while (!cursor.plusMinutes(duracao).isAfter(limiteJanela)) {
                LocalDateTime slotFim = cursor.plusMinutes(duracao);
                MotivoIndisponibilidadeSlot motivo = avaliarMotivoIndisponibilidade(cursor, slotFim, agora, bloqueios, consultas);
                slots.add(new DadosSlotHorario(
                        cursor.toLocalTime(),
                        slotFim.toLocalTime(),
                        motivo == null,
                        motivo
                ));
                cursor = slotFim;
            }
        }

        boolean todosBloqueados = !slots.isEmpty()
                && slots.stream().allMatch(s -> s.motivoIndisponibilidade() == MotivoIndisponibilidadeSlot.BLOQUEADO);
        String motivoDiaBloqueado = todosBloqueados && !bloqueios.isEmpty()
                ? bloqueios.get(0).getMotivo()
                : null;

        return new DadosHorariosDisponiveisDia(
                medico.getId(),
                medico.getNome(),
                data,
                duracao,
                todosBloqueados,
                motivoDiaBloqueado,
                slots
        );
    }

    private MotivoIndisponibilidadeSlot avaliarMotivoIndisponibilidade(
            LocalDateTime inicio,
            LocalDateTime fim,
            LocalDateTime agora,
            List<BloqueioAgenda> bloqueios,
            List<Consulta> consultas
    ) {
        if (!inicio.isAfter(agora)) {
            return MotivoIndisponibilidadeSlot.PASSADO;
        }
        boolean bloqueado = bloqueios.stream()
                .anyMatch(b -> b.getInicio().isBefore(fim) && b.getFim().isAfter(inicio));
        if (bloqueado) {
            return MotivoIndisponibilidadeSlot.BLOQUEADO;
        }
        boolean ocupado = consultas.stream()
                .anyMatch(c -> c.getDataHora().isBefore(fim) && c.getDataHoraFimEfetiva().isAfter(inicio));
        if (ocupado) {
            return MotivoIndisponibilidadeSlot.OCUPADO;
        }
        return null;
    }
}
