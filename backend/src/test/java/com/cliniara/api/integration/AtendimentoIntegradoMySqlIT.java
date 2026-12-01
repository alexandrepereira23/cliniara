package com.cliniara.api.integration;

import com.cliniara.api.domain.alergia.*;
import com.cliniara.api.domain.atestado.DadosCadastroAtestado;
import com.cliniara.api.domain.auditoria.AuditoriaProntuarioRepository;
import com.cliniara.api.domain.consulta.*;
import com.cliniara.api.domain.endereco.DadosEndereco;
import com.cliniara.api.domain.medico.*;
import com.cliniara.api.domain.paciente.*;
import com.cliniara.api.domain.prescricao.DadosCadastroItemPrescricao;
import com.cliniara.api.domain.prescricao.DadosCadastroPrescricao;
import com.cliniara.api.domain.prescricao.TipoPrescricao;
import com.cliniara.api.domain.prontuario.*;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.domain.usuario.UsuarioRepository;
import com.cliniara.api.service.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class AtendimentoIntegradoMySqlIT extends AbstractMySqlIntegrationTest {

    @Autowired EspecialidadeRepository especialidadeRepository;
    @Autowired MedicoRepository medicoRepository;
    @Autowired UsuarioRepository usuarioRepository;
    @Autowired DisponibilidadeMedicoRepository disponibilidadeRepository;
    @Autowired PacienteRepository pacienteRepository;
    @Autowired ConsultaService consultaService;
    @Autowired AlergiaPacienteService alergiaService;
    @Autowired ProntuarioService prontuarioService;
    @Autowired PrescricaoService prescricaoService;
    @Autowired AtestadoService atestadoService;
    @Autowired AuditoriaProntuarioRepository auditoriaRepository;

    @Test
    @DisplayName("fluxo completo no MySQL 8.0: alergia + rascunho de prontuário + prescrição/atestado + finalização + adendo imutável + auditoria")
    void deveExecutarFluxoAtendimentoIntegradoCompletoNoMySqlReal() {
        String tag = UUID.randomUUID().toString().substring(0, 6);
        var esp = especialidadeRepository.save(new EspecialidadeEntity("ClinicaIT_" + tag));
        var end = new DadosEndereco("Rua Clinica", "Centro", "74000000", "Goiania", "GO", "10", null);
        String crm = String.valueOf(300000 + Math.abs(tag.hashCode() % 699999));

        var userMedico = new Usuario();
        userMedico.setLogin("med.it." + tag + "@cliniara.com");
        userMedico.setSenha("encoded");
        userMedico.setRole(Perfil.ROLE_MEDICO);
        userMedico = usuarioRepository.save(userMedico);

        var medico = new Medico(
                new DadosCadastroMedico("Dr. Integrado " + tag, "dr.it." + tag + "@cliniara.com",
                        "62999991111", crm, esp.getId(), end, 30),
                esp
        );
        medico.setUsuario(userMedico);
        medico = medicoRepository.save(medico);

        disponibilidadeRepository.save(new DisponibilidadeMedico(
                medico, DayOfWeek.WEDNESDAY, LocalTime.of(8, 0), LocalTime.of(18, 0)));

        var paciente = pacienteRepository.save(new Paciente(new DadosCadastroPaciente(
                "Paciente IT " + tag,
                "pac.it." + tag + "@cliniara.com",
                "62999992222",
                gerarCpfValido(Math.abs(tag.hashCode())),
                end,
                LocalDate.of(1990, 5, 15)
        )));

        assertThat(paciente.getIdade()).isGreaterThanOrEqualTo(30);

        LocalDateTime horario = LocalDateTime.now()
                .with(TemporalAdjusters.next(DayOfWeek.WEDNESDAY))
                .withHour(10).withMinute(0).withSecond(0).withNano(0);

        var consulta = consultaService.agendar(
                new DadosAgendamentoConsulta(paciente.getId(), medico.getId(), horario, PrioridadeConsulta.ROTINA, null, null, 30),
                userMedico
        );
        consultaService.registrarCheckIn(consulta.id(), userMedico);
        consultaService.iniciarAtendimento(consulta.id(), userMedico);

        // 1. Alergia estruturada
        var alergia = alergiaService.registrar(
                paciente.getId(),
                new DadosCadastroAlergiaPaciente(TipoAlergia.MEDICAMENTO, "Dipirona", GravidadeAlergia.GRAVE, "Edema de glote"),
                userMedico
        );
        assertThat(alergiaService.listarPorPaciente(paciente.getId(), userMedico)).hasSize(1);

        // 2. Prontuário em RASCUNHO (sem diagnóstico ainda)
        var rascunho = prontuarioService.criar(
                new DadosCadastroProntuario(consulta.id(), "Cefaleia frontal há 2 dias", null, null, "Aguardando exame", true),
                userMedico
        );
        assertThat(rascunho.status()).isEqualTo(StatusProntuario.RASCUNHO);
        assertThat(rascunho.finalizadoEm()).isNull();
        assertThat(rascunho.podeEditar()).isTrue();

        // 3. Emitir prescrição e atestado ainda em RASCUNHO
        var prescricao = prescricaoService.criar(new DadosCadastroPrescricao(
                rascunho.id(),
                TipoPrescricao.SIMPLES,
                List.of(new DadosCadastroItemPrescricao("Paracetamol", "500mg", "1 comprimido a cada 8 horas", "3 dias"))
        ), userMedico);
        var atestado = atestadoService.emitir(new DadosCadastroAtestado(
                rascunho.id(), 1, "R51", "Repouso domiciliar"
        ), userMedico);
        assertThat(prescricao.id()).isNotNull();
        assertThat(atestadoService.listarPorProntuario(rascunho.id(), PageRequest.of(0, 10), userMedico).getTotalElements()).isEqualTo(1);

        // 4. Atualizar rascunho com diagnóstico e finalizar
        prontuarioService.atualizar(new DadosAtualizacaoProntuario(
                rascunho.id(), null, "Cefaleia tensional", "G44.2", "Manter hidratação"), userMedico);
        var finalizado = prontuarioService.finalizar(rascunho.id(), userMedico);
        assertThat(finalizado.status()).isEqualTo(StatusProntuario.FINALIZADO);
        assertThat(finalizado.finalizadoEm()).isNotNull();

        // 5. Adicionar adendo imutável e consultar por consultaId
        var comAdendo = prontuarioService.adicionarAdendo(
                finalizado.id(),
                new DadosCadastroAdendoProntuario("Paciente retornou com melhora parcial; orientada reavaliação em 48h."),
                userMedico
        );
        assertThat(comAdendo.adendos()).hasSize(1);

        var viaConsulta = prontuarioService.buscarPorConsulta(consulta.id(), userMedico);
        assertThat(viaConsulta.id()).isEqualTo(finalizado.id());
        assertThat(viaConsulta.adendos()).hasSize(1);

        // 6. Inativar alergia (soft delete) e concluir consulta
        alergiaService.inativar(paciente.getId(), alergia.id(), userMedico);
        assertThat(alergiaService.listarPorPaciente(paciente.getId(), userMedico)).isEmpty();

        var concluida = consultaService.concluirAtendimento(consulta.id(), userMedico);
        assertThat(concluida.status()).isEqualTo(StatusConsulta.CONCLUIDA);

        // 7. Auditoria LGPD gravada
        var auditoria = auditoriaRepository.findAllByProntuarioIdOrderByDataHoraDesc(finalizado.id(), PageRequest.of(0, 20));
        assertThat(auditoria.getTotalElements()).isGreaterThanOrEqualTo(4);
    }

    private String gerarCpfValido(int seed) {
        int base = (seed % 899999999) + 100000000;
        String baseStr = String.format("%09d", base);
        int[] d = new int[11];
        for (int i = 0; i < 9; i++) {
            d[i] = baseStr.charAt(i) - '0';
        }
        int s1 = 0;
        for (int i = 0; i < 9; i++) s1 += d[i] * (10 - i);
        int r1 = (s1 * 10) % 11;
        d[9] = r1 == 10 ? 0 : r1;

        int s2 = 0;
        for (int i = 0; i < 10; i++) s2 += d[i] * (11 - i);
        int r2 = (s2 * 10) % 11;
        d[10] = r2 == 10 ? 0 : r2;

        var sb = new StringBuilder(11);
        for (int digit : d) sb.append(digit);
        return sb.toString();
    }
}
