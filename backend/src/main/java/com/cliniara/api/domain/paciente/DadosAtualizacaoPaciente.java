package com.cliniara.api.domain.paciente;

import com.cliniara.api.domain.endereco.DadosEndereco;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;

import java.time.LocalDate;

public record DadosAtualizacaoPaciente(
        @NotNull
        @Schema(example = "1")
        Long id,
        String nome,
        String telefone,
        DadosEndereco endereco,
        @Past(message = "Data de nascimento deve estar no passado")
        LocalDate dataNascimento
) {
    public DadosAtualizacaoPaciente(Long id, String nome, String telefone, DadosEndereco endereco) {
        this(id, nome, telefone, endereco, null);
    }
}
