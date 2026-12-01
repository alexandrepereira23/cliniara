package com.cliniara.api.domain.consulta;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalTime;

public record DadosSlotHorario(
        @Schema(example = "09:00") LocalTime inicio,
        @Schema(example = "09:30") LocalTime fim,
        @Schema(description = "Indica se o horário está livre para agendamento") boolean disponivel,
        @Schema(description = "Motivo de indisponibilidade quando disponivel=false") MotivoIndisponibilidadeSlot motivoIndisponibilidade
) {
}
