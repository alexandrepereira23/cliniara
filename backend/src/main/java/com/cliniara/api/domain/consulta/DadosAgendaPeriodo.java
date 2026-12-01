package com.cliniara.api.domain.consulta;

import com.cliniara.api.domain.agenda.DadosListagemBloqueioAgenda;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.util.List;

public record DadosAgendaPeriodo(
        @Schema(description = "Data inicial do período") LocalDate dataInicio,
        @Schema(description = "Data final do período") LocalDate dataFim,
        @Schema(description = "Consultas ordenadas cronologicamente no período") List<DadosListagemConsulta> consultas,
        @Schema(description = "Bloqueios e feriados que intersectam o período") List<DadosListagemBloqueioAgenda> bloqueios
) {
}
