package com.cliniara.api.domain.agenda;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDateTime;

public record DadosListagemBloqueioAgenda(
        @Schema(description = "ID do bloqueio") Long id,
        @Schema(description = "ID do médico (nulo para feriado/bloqueio global da clínica)") Long medicoId,
        @Schema(description = "Nome do médico (nulo para bloqueio global)") String nomeMedico,
        @Schema(description = "Indica se o bloqueio se aplica a toda a clínica") boolean global,
        @Schema(description = "Data e hora de início do bloqueio") LocalDateTime inicio,
        @Schema(description = "Data e hora de fim do bloqueio") LocalDateTime fim,
        @Schema(description = "Tipo do bloqueio") TipoBloqueioAgenda tipo,
        @Schema(description = "Motivo/descrição do bloqueio") String motivo
) {
    public DadosListagemBloqueioAgenda(BloqueioAgenda bloqueio) {
        this(
                bloqueio.getId(),
                bloqueio.getMedico() != null ? bloqueio.getMedico().getId() : null,
                bloqueio.getMedico() != null ? bloqueio.getMedico().getNome() : null,
                bloqueio.isGlobal(),
                bloqueio.getInicio(),
                bloqueio.getFim(),
                bloqueio.getTipo(),
                bloqueio.getMotivo()
        );
    }
}
