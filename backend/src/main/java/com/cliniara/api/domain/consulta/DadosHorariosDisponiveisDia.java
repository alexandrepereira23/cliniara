package com.cliniara.api.domain.consulta;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.util.List;

public record DadosHorariosDisponiveisDia(
        @Schema(description = "ID do médico") Long medicoId,
        @Schema(description = "Nome do médico") String nomeMedico,
        @Schema(description = "Data consultada") LocalDate data,
        @Schema(description = "Duração aplicada no cálculo dos slots (minutos)") int duracaoMinutos,
        @Schema(description = "Indica se o dia inteiro está bloqueado ou fora de funcionamento") boolean bloqueado,
        @Schema(description = "Motivo quando o dia está indisponível") String motivoBloqueio,
        @Schema(description = "Lista ordenada de horários do dia") List<DadosSlotHorario> horarios
) {
}
