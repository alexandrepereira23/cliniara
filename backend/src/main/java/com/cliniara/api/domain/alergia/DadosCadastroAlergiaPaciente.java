package com.cliniara.api.domain.alergia;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DadosCadastroAlergiaPaciente(
        @NotNull(message = "Tipo da alergia é obrigatório")
        TipoAlergia tipo,

        @NotBlank(message = "Substância é obrigatória")
        @Size(max = 150, message = "Substância deve ter no máximo 150 caracteres")
        String substancia,

        @NotNull(message = "Gravidade é obrigatória")
        GravidadeAlergia gravidade,

        @Size(max = 500, message = "Observações devem ter no máximo 500 caracteres")
        String observacoes
) {}
