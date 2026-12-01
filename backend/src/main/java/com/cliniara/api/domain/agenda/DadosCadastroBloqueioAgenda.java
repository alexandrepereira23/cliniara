package com.cliniara.api.domain.agenda;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record DadosCadastroBloqueioAgenda(
        @Schema(example = "1", description = "ID do médico (opcional; quando omitido por ROLE_FUNCIONARIO, cria bloqueio global da clínica/feriado)")
        Long medicoId,

        @NotNull
        @Schema(example = "2026-12-24T07:00:00")
        LocalDateTime inicio,

        @NotNull
        @Schema(example = "2026-12-25T19:00:00")
        LocalDateTime fim,

        @NotNull
        @Schema(example = "FERIADO")
        TipoBloqueioAgenda tipo,

        @NotBlank
        @Size(max = 255)
        @Schema(example = "Recesso de Natal")
        String motivo
) {
}
