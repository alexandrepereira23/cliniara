package com.cliniara.api.domain.consulta;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDateTime;

public record DadosDetalhamentoConsulta(
        @Schema(description = "ID da consulta") Long id,
        @Schema(description = "ID do médico") Long idMedico,
        @Schema(description = "ID do paciente") Long idPaciente,
        @Schema(description = "Data e hora da consulta") LocalDateTime data,
        @Schema(description = "Duração da consulta em minutos") Integer duracaoMinutos,
        @Schema(description = "Data e hora prevista de término da consulta") LocalDateTime dataHoraFim,
        @Schema(description = "Prioridade: ROTINA, PRIORITARIO ou URGENCIA") PrioridadeConsulta prioridade,
        @Schema(description = "Tipo: NORMAL ou RETORNO") TipoConsulta tipo,
        @Schema(description = "Status atual da consulta") StatusConsulta status,
        @Schema(description = "ID da consulta original (preenchido apenas quando tipo = RETORNO)") Long consultaOrigemId,
        @Schema(description = "ID da consulta anterior quando resultante de reagendamento") Long consultaReagendadaDeId,
        @Schema(description = "ID do convênio utilizado na consulta") Long convenioId
) {
    public DadosDetalhamentoConsulta(Long id, Long idMedico, Long idPaciente, LocalDateTime data,
                                     PrioridadeConsulta prioridade, TipoConsulta tipo, StatusConsulta status,
                                     Long consultaOrigemId, Long consultaReagendadaDeId, Long convenioId) {
        this(id, idMedico, idPaciente, data, 30, data != null ? data.plusMinutes(30) : null,
                prioridade, tipo, status, consultaOrigemId, consultaReagendadaDeId, convenioId);
    }

    public DadosDetalhamentoConsulta(Consulta consulta) {
        this(
                consulta.getId(),
                consulta.getMedico().getId(),
                consulta.getPaciente().getId(),
                consulta.getDataHora(),
                consulta.getDuracaoMinutosEfetiva(),
                consulta.getDataHoraFimEfetiva(),
                consulta.getPrioridade(),
                consulta.getTipo(),
                consulta.getStatus(),
                consulta.getConsultaOrigem() != null ? consulta.getConsultaOrigem().getId() : null,
                consulta.getConsultaReagendadaDe() != null ? consulta.getConsultaReagendadaDe().getId() : null,
                consulta.getConvenio() != null ? consulta.getConvenio().getId() : null
        );
    }
}
