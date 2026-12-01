package com.cliniara.api.domain.medico;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

public interface DisponibilidadeMedicoRepository extends JpaRepository<DisponibilidadeMedico, Long> {

    List<DisponibilidadeMedico> findAllByMedicoIdAndAtivoTrue(Long medicoId);

    List<DisponibilidadeMedico> findAllByMedicoIdAndDiaSemanaAndAtivoTrueOrderByHoraInicioAsc(
            Long medicoId, DayOfWeek diaSemana);

    boolean existsByMedicoIdAndDiaSemanaAndHoraInicioLessThanEqualAndHoraFimGreaterThanAndAtivoTrue(
            Long medicoId, DayOfWeek diaSemana, LocalTime horaInicio, LocalTime horaFim);

    boolean existsByMedicoIdAndDiaSemanaAndHoraInicioLessThanEqualAndHoraFimGreaterThanEqualAndAtivoTrue(
            Long medicoId, DayOfWeek diaSemana, LocalTime horaInicio, LocalTime horaFim);

    boolean existsByMedicoIdAndDiaSemanaAndAtivoTrueAndHoraInicioLessThanAndHoraFimGreaterThan(
            Long medicoId, DayOfWeek diaSemana, LocalTime horaFim, LocalTime horaInicio);
}
