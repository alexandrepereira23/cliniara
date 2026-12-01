package com.cliniara.api.domain.medico;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import com.cliniara.api.domain.endereco.DadosEndereco;

public record DadosCadastroMedico(

        @NotBlank
        String nome,
        @NotBlank
        @Email
        String email,
        @NotBlank
        String telefone,
        @NotBlank
        @Pattern(regexp = "\\d{4,6}", message = "CRM deve conter entre 4 e 6 dígitos")
        String crm,
        @NotNull
        Long especialidadeId,
        @NotNull
        @Valid
        DadosEndereco endereco,
        @Min(value = 15, message = "A duração da consulta deve ser de no mínimo 15 minutos")
        @Max(value = 120, message = "A duração da consulta deve ser de no máximo 120 minutos")
        Integer duracaoConsultaMinutos) {

    public DadosCadastroMedico(String nome, String email, String telefone, String crm,
                               Long especialidadeId, DadosEndereco endereco) {
        this(nome, email, telefone, crm, especialidadeId, endereco, null);
    }
}
