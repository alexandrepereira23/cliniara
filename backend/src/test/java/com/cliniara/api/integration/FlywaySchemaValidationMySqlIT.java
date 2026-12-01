package com.cliniara.api.integration;

import com.cliniara.api.domain.endereco.DadosEndereco;
import com.cliniara.api.domain.medico.*;
import com.cliniara.api.service.BuscaUtil;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class FlywaySchemaValidationMySqlIT extends AbstractMySqlIntegrationTest {

    @Autowired Flyway flyway;
    @Autowired EspecialidadeRepository especialidadeRepository;
    @Autowired MedicoRepository medicoRepository;
    @Autowired DisponibilidadeMedicoRepository disponibilidadeRepository;

    @Test
    @DisplayName("deve aplicar todas as migrations Flyway V1-V28 em MySQL 8.0 real e validar schema JPA")
    void deveAplicarMigrationsEValidarSchemaReal() {
        var applied = flyway.info().applied();
        assertThat(applied).hasSizeGreaterThanOrEqualTo(28);
        assertThat(applied[applied.length - 1].getVersion().getVersion()).isEqualTo("28");
    }

    @Test
    @DisplayName("deve executar busca com ESCAPE '!' e query nativa de médico livre no intervalo no MySQL 8.0")
    void deveExecutarQueriesCriticasNoMySqlReal() {
        String sufixo = UUID.randomUUID().toString().substring(0, 6);
        var especialidade = especialidadeRepository.save(new EspecialidadeEntity("Esp_" + sufixo));
        var endereco = new DadosEndereco("Rua Teste", "Centro", "74000000", "Goiania", "GO", "10", null);
        String crm = String.valueOf(100000 + Math.abs(sufixo.hashCode() % 899999));

        var medico = medicoRepository.save(new Medico(
                new DadosCadastroMedico("Dr. Schema_" + sufixo, "schema." + sufixo + "@cliniara.com",
                        "62999990000", crm, especialidade.getId(), endereco, 45),
                especialidade
        ));

        disponibilidadeRepository.save(new DisponibilidadeMedico(
                medico, DayOfWeek.TUESDAY, LocalTime.of(8, 0), LocalTime.of(12, 0)));

        var busca = medicoRepository.findAllDisponiveisParaVinculoComBusca(
                BuscaUtil.paraLikeContendo("Schema_" + sufixo), PageRequest.of(0, 10));
        assertThat(busca.getContent()).extracting(Medico::getId).contains(medico.getId());

        LocalDateTime inicio = LocalDateTime.now()
                .with(TemporalAdjusters.next(DayOfWeek.TUESDAY))
                .withHour(9).withMinute(0).withSecond(0).withNano(0);

        var livre = medicoRepository.escolherMedicoAleatorioLivreNoIntervalo(
                inicio, inicio.plusMinutes(45), DayOfWeek.TUESDAY.name(),
                inicio.toLocalTime(), inicio.plusMinutes(45).toLocalTime(), null);
        assertThat(livre).isPresent();
    }
}
