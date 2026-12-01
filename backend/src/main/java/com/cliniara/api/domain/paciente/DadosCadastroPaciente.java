package com.cliniara.api.domain.paciente;

import com.cliniara.api.domain.endereco.DadosEndereco;
import com.cliniara.api.domain.paciente.validation.CpfValido;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;

import java.time.LocalDate;

public record DadosCadastroPaciente(
        @NotBlank
        String nome,
        @NotBlank
        @Email
        String email,
        @NotBlank
        String telefone,
        @NotBlank
        @CpfValido
        String cpf,
        @NotNull
        @Valid
        DadosEndereco endereco,
        @Past(message = "Data de nascimento deve estar no passado")
        LocalDate dataNascimento
) {
    public DadosCadastroPaciente(String nome, String email, String telefone, String cpf, DadosEndereco endereco) {
        this(nome, email, telefone, cpf, endereco, null);
    }
}
