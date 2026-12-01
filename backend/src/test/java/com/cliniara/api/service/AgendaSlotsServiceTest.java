package com.cliniara.api.service;

import com.cliniara.api.domain.agenda.BloqueioAgenda;
import com.cliniara.api.domain.agenda.BloqueioAgendaRepository;
import com.cliniara.api.domain.agenda.TipoBloqueioAgenda;
import com.cliniara.api.domain.consulta.Consulta;
import com.cliniara.api.domain.consulta.ConsultaRepository;
import com.cliniara.api.domain.consulta.MotivoIndisponibilidadeSlot;
import com.cliniara.api.domain.consulta.PrioridadeConsulta;
import com.cliniara.api.domain.medico.DisponibilidadeMedico;
import com.cliniara.api.domain.medico.DisponibilidadeMedicoRepository;
import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.paciente.Paciente;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AgendaSlotsServiceTest {

    @Mock MedicoRepository medicoRepository;
    @Mock DisponibilidadeMedicoRepository disponibilidadeRepository;
    @Mock ConsultaRepository consultaRepository;
    @Mock BloqueioAgendaRepository bloqueioRepository;

    @InjectMocks AgendaSlotsService service;

    private Medico medicoAtivo(int duracaoMinutos) {
        var medico = mock(Medico.class);
        when(medico.getId()).thenReturn(5L);
        when(medico.getNome()).thenReturn("Dra. Ana Paula");
        when(medico.isAtivo()).thenReturn(true);
        when(medico.getDuracaoConsultaMinutosEfetiva()).thenReturn(duracaoMinutos);
        return medico;
    }

    @Test
    @DisplayName("deve gerar slots distinguindo livre, ocupado, bloqueado e ignorando consulta em reagendamento")
    void deveCalcularSlotsComLivresOcupadosEBloqueados() {
        LocalDate proximaSegunda = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));
        var medico = medicoAtivo(30);
        var paciente = mock(Paciente.class);

        var janela = new DisponibilidadeMedico(medico, DayOfWeek.MONDAY, LocalTime.of(8, 0), LocalTime.of(10, 0));
        var consultaOcupada = new Consulta(medico, paciente, LocalDateTime.of(proximaSegunda, LocalTime.of(8, 30)), PrioridadeConsulta.ROTINA, 30);
        var consultaIgnorada = mock(Consulta.class);
        when(consultaIgnorada.getId()).thenReturn(99L);

        var bloqueio = new BloqueioAgenda(
                medico,
                LocalDateTime.of(proximaSegunda, LocalTime.of(9, 30)),
                LocalDateTime.of(proximaSegunda, LocalTime.of(10, 0)),
                TipoBloqueioAgenda.AUSENCIA,
                "Reunião clínica"
        );

        when(medicoRepository.findById(5L)).thenReturn(Optional.of(medico));
        when(disponibilidadeRepository.findAllByMedicoIdAndDiaSemanaAndAtivoTrueOrderByHoraInicioAsc(5L, DayOfWeek.MONDAY))
                .thenReturn(List.of(janela));
        when(bloqueioRepository.findAllAtivosNoIntervalo(eq(5L), any(), any()))
                .thenReturn(List.of(bloqueio));
        when(consultaRepository.findAllAtivasNoIntervaloByMedicoId(eq(5L), any(), any()))
                .thenReturn(List.of(consultaOcupada, consultaIgnorada));

        var resultado = service.calcularHorariosDisponiveis(5L, proximaSegunda, null, 99L);

        assertThat(resultado.duracaoMinutos()).isEqualTo(30);
        assertThat(resultado.bloqueado()).isFalse();
        assertThat(resultado.horarios()).hasSize(4);

        // 08:00-08:30 livre
        assertThat(resultado.horarios().get(0).inicio()).isEqualTo(LocalTime.of(8, 0));
        assertThat(resultado.horarios().get(0).disponivel()).isTrue();
        // 08:30-09:00 ocupado
        assertThat(resultado.horarios().get(1).inicio()).isEqualTo(LocalTime.of(8, 30));
        assertThat(resultado.horarios().get(1).disponivel()).isFalse();
        assertThat(resultado.horarios().get(1).motivoIndisponibilidade()).isEqualTo(MotivoIndisponibilidadeSlot.OCUPADO);
        // 09:00-09:30 livre
        assertThat(resultado.horarios().get(2).disponivel()).isTrue();
        // 09:30-10:00 bloqueado
        assertThat(resultado.horarios().get(3).disponivel()).isFalse();
        assertThat(resultado.horarios().get(3).motivoIndisponibilidade()).isEqualTo(MotivoIndisponibilidadeSlot.BLOQUEADO);
    }

    @Test
    @DisplayName("deve indicar dia bloqueado aos domingos")
    void deveIndicarDomingoBloqueado() {
        LocalDate proximoDomingo = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.SUNDAY));
        var medico = medicoAtivo(30);
        when(medicoRepository.findById(5L)).thenReturn(Optional.of(medico));

        var resultado = service.calcularHorariosDisponiveis(5L, proximoDomingo, null, null);

        assertThat(resultado.bloqueado()).isTrue();
        assertThat(resultado.motivoBloqueio()).contains("domingos");
        assertThat(resultado.horarios()).isEmpty();
    }
}
