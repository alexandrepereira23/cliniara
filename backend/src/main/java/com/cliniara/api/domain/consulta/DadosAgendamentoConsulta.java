package com.cliniara.api.domain.consulta;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public record DadosAgendamentoConsulta(
        @NotNull
        @Schema(example = "1")
        Long idPaciente,

        @Schema(example = "1")
        Long idMedico,

        @NotNull
        @Future
        @Schema(example = "2024-12-20T10:00:00")
        LocalDateTime data,

        @Schema(example = "ROTINA", description = "ROTINA (30 min), PRIORITARIO (10 min) ou URGENCIA (sem restrição). Padrão: ROTINA")
        PrioridadeConsulta prioridade,

        @Schema(example = "1", description = "ID da consulta original. Quando informado, agenda um retorno")
        Long consultaOrigemId,

        @Schema(example = "1", description = "ID do convênio a ser utilizado na consulta (opcional)")
        Long convenioId,

        @Min(value = 15, message = "A duração da consulta deve ser de no mínimo 15 minutos")
        @Max(value = 120, message = "A duração da consulta deve ser de no máximo 120 minutos")
        @Schema(example = "30", description = "Duração da consulta em minutos (opcional; herda a duração padrão do médico se omitido)")
        Integer duracaoMinutos
) {
    public DadosAgendamentoConsulta(Long idPaciente, Long idMedico, LocalDateTime data,
                                    PrioridadeConsulta prioridade, Long consultaOrigemId, Long convenioId) {
        this(idPaciente, idMedico, data, prioridade, consultaOrigemId, convenioId, null);
    }
}
