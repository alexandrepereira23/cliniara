package com.cliniara.api.integration;

import com.cliniara.api.domain.agenda.DadosCadastroBloqueioAgenda;
import com.cliniara.api.domain.agenda.TipoBloqueioAgenda;
import com.cliniara.api.domain.consulta.DadosAgendamentoConsulta;
import com.cliniara.api.domain.consulta.PrioridadeConsulta;
import com.cliniara.api.domain.endereco.DadosEndereco;
import com.cliniara.api.domain.medico.*;
import com.cliniara.api.domain.paciente.DadosCadastroPaciente;
import com.cliniara.api.domain.paciente.Paciente;
import com.cliniara.api.domain.paciente.PacienteRepository;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.domain.usuario.UsuarioRepository;
import com.cliniara.api.exception.ConflitoException;
import com.cliniara.api.exception.ValidacaoException;
import com.cliniara.api.service.AgendaSlotsService;
import com.cliniara.api.service.BloqueioAgendaService;
import com.cliniara.api.service.ConsultaService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AgendaOperacionalMySqlIT extends AbstractMySqlIntegrationTest {

    @Autowired EspecialidadeRepository especialidadeRepository;
    @Autowired MedicoRepository medicoRepository;
    @Autowired PacienteRepository pacienteRepository;
    @Autowired DisponibilidadeMedicoRepository disponibilidadeRepository;
    @Autowired UsuarioRepository usuarioRepository;
    @Autowired ConsultaService consultaService;
    @Autowired BloqueioAgendaService bloqueioAgendaService;
    @Autowired AgendaSlotsService agendaSlotsService;

    private DadosEndereco enderecoPadrao() {
        return new DadosEndereco("Rua Central", "Setor Bueno", "74210000", "Goiania", "GO", "100", null);
    }

    private String digitosUnicos(int tamanho) {
        String raw = String.valueOf(Math.abs(UUID.randomUUID().getMostSignificantBits())) + "123456789012";
        return raw.substring(0, tamanho);
    }

    private Usuario criarRecepcao() {
        String tag = UUID.randomUUID().toString().substring(0, 8);
        var u = new Usuario();
        u.setLogin("recepcao." + tag + "@cliniara.com");
        u.setSenha("$2a$10$dummyhashdummyhashdummyhashdummyhashdummyhashdummyha");
        u.setRole(Perfil.ROLE_FUNCIONARIO);
        return usuarioRepository.save(u);
    }

    private Medico criarMedicoComDisponibilidade(int duracaoMinutos, DayOfWeek dia) {
        String tag = UUID.randomUUID().toString().substring(0, 6);
        var esp = especialidadeRepository.save(new EspecialidadeEntity("Esp_" + tag));
        var medico = medicoRepository.save(new Medico(
                new DadosCadastroMedico("Dr. Agenda " + tag, "med." + tag + "@cliniara.com",
                        "62999990001", digitosUnicos(6), esp.getId(), enderecoPadrao(), duracaoMinutos),
                esp
        ));
        disponibilidadeRepository.save(new DisponibilidadeMedico(
                medico, dia, LocalTime.of(8, 0), LocalTime.of(18, 0)));
        return medico;
    }

    private Paciente criarPaciente() {
        String tag = UUID.randomUUID().toString().substring(0, 6);
        return pacienteRepository.save(new Paciente(new DadosCadastroPaciente(
                "Paciente " + tag, "pac." + tag + "@email.com", "62988880001", digitosUnicos(11), enderecoPadrao())));
    }

    @Test
    @DisplayName("deve detectar sobreposição parcial, permitir horários adjacentes, liberar 2 consultas sem sobreposição no dia e proteger bloqueio com 409")
    void deveValidarIntervalosMultiplasConsultasEBloqueiosNoMySqlReal() {
        var recepcao = criarRecepcao();
        var dia = DayOfWeek.WEDNESDAY;
        var medicoA = criarMedicoComDisponibilidade(30, dia);
        var medicoB = criarMedicoComDisponibilidade(30, dia);
        var paciente1 = criarPaciente();
        var paciente2 = criarPaciente();

        LocalDateTime base = LocalDateTime.now()
                .with(TemporalAdjusters.next(dia))
                .withHour(10).withMinute(0).withSecond(0).withNano(0);

        // 1. Agenda 10:00–10:30 com Medico A para Paciente 1
        var c1 = consultaService.agendar(
                new DadosAgendamentoConsulta(paciente1.getId(), medicoA.getId(), base, PrioridadeConsulta.ROTINA, null, null),
                recepcao);
        assertThat(c1.duracaoMinutos()).isEqualTo(30);
        assertThat(c1.dataHoraFim()).isEqualTo(base.plusMinutes(30));

        // 2. Sobreposição parcial 10:15–10:45 no mesmo médico -> deve falhar
        assertThatThrownBy(() -> consultaService.agendar(
                new DadosAgendamentoConsulta(paciente2.getId(), medicoA.getId(), base.plusMinutes(15), PrioridadeConsulta.ROTINA, null, null),
                recepcao))
                .isInstanceOf(ValidacaoException.class)
                .hasMessageContaining("sobreposta");

        // 3. Horário adjacente 10:30–11:00 no mesmo médico -> deve funcionar
        var c2 = consultaService.agendar(
                new DadosAgendamentoConsulta(paciente2.getId(), medicoA.getId(), base.plusMinutes(30), PrioridadeConsulta.ROTINA, null, null),
                recepcao);
        assertThat(c2.dataHoraFim()).isEqualTo(base.plusMinutes(60));

        // 4. Mesmo paciente (paciente1) no mesmo dia com Medico B às 14:00–14:30 -> deve funcionar (sem sobreposição)
        var c3 = consultaService.agendar(
                new DadosAgendamentoConsulta(paciente1.getId(), medicoB.getId(), base.withHour(14), PrioridadeConsulta.ROTINA, null, null),
                recepcao);
        assertThat(c3.idMedico()).isEqualTo(medicoB.getId());

        // 5. Tentar criar bloqueio de agenda colidindo com 10:00–10:30 -> deve retornar 409 (ConflitoException)
        assertThatThrownBy(() -> bloqueioAgendaService.cadastrar(
                new DadosCadastroBloqueioAgenda(medicoA.getId(), base.minusMinutes(30), base.plusMinutes(30),
                        TipoBloqueioAgenda.AUSENCIA, "Imprevisto"),
                recepcao))
                .isInstanceOf(ConflitoException.class);

        // 6. Criar bloqueio livre das 15:00–17:00 e conferir slots
        bloqueioAgendaService.cadastrar(
                new DadosCadastroBloqueioAgenda(medicoA.getId(), base.withHour(15), base.withHour(17),
                        TipoBloqueioAgenda.CONGRESSO, "Palestra"),
                recepcao);

        var slots = agendaSlotsService.calcularHorariosDisponiveis(medicoA.getId(), base.toLocalDate(), null, null);
        assertThat(slots.horarios()).anyMatch(s -> s.inicio().equals(LocalTime.of(10, 0)) && !s.disponivel());
        assertThat(slots.horarios()).anyMatch(s -> s.inicio().equals(LocalTime.of(15, 0)) && !s.disponivel());
        assertThat(slots.horarios()).anyMatch(s -> s.inicio().equals(LocalTime.of(11, 0)) && s.disponivel());
    }

    @Test
    @DisplayName("concorrência real no MySQL 8.0: apenas 1 de 2 agendamentos sobrepostos simultâneos no mesmo médico deve persistir")
    void deveSerializarAgendamentosConcorrentesNoMesmoMedico() throws Exception {
        var recepcao = criarRecepcao();
        var dia = DayOfWeek.THURSDAY;
        var medico = criarMedicoComDisponibilidade(30, dia);
        var pac1 = criarPaciente();
        var pac2 = criarPaciente();

        LocalDateTime horario1 = LocalDateTime.now()
                .with(TemporalAdjusters.next(dia))
                .withHour(11).withMinute(0).withSecond(0).withNano(0);
        LocalDateTime horario2 = horario1.plusMinutes(15); // 11:15–11:45 sobrepõe 11:00–11:30

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger sucessos = new AtomicInteger();
        AtomicInteger conflitos = new AtomicInteger();

        Callable<Void> tarefa1 = () -> {
            ready.countDown();
            start.await(5, TimeUnit.SECONDS);
            try {
                consultaService.agendar(
                        new DadosAgendamentoConsulta(pac1.getId(), medico.getId(), horario1, PrioridadeConsulta.ROTINA, null, null),
                        recepcao);
                sucessos.incrementAndGet();
            } catch (ValidacaoException ex) {
                conflitos.incrementAndGet();
            }
            return null;
        };

        Callable<Void> tarefa2 = () -> {
            ready.countDown();
            start.await(5, TimeUnit.SECONDS);
            try {
                consultaService.agendar(
                        new DadosAgendamentoConsulta(pac2.getId(), medico.getId(), horario2, PrioridadeConsulta.ROTINA, null, null),
                        recepcao);
                sucessos.incrementAndGet();
            } catch (ValidacaoException ex) {
                conflitos.incrementAndGet();
            }
            return null;
        };

        List<Future<Void>> futures = List.of(pool.submit(tarefa1), pool.submit(tarefa2));
        assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
        start.countDown();

        for (Future<Void> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }
        pool.shutdownNow();

        assertThat(sucessos.get()).isEqualTo(1);
        assertThat(conflitos.get()).isEqualTo(1);
    }
}
