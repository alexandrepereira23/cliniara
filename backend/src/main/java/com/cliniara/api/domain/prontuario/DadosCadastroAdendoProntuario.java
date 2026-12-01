package com.cliniara.api.domain.prontuario;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DadosCadastroAdendoProntuario(
        @NotBlank(message = "Conteúdo do adendo é obrigatório")
        @Size(max = 5000, message = "Adendo deve ter no máximo 5000 caracteres")
        String conteudo
) {}
