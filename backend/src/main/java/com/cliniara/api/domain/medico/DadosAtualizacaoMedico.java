package com.cliniara.api.domain.medico;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import com.cliniara.api.domain.endereco.DadosEndereco;

public record DadosAtualizacaoMedico(
        @NotNull
        @Schema(example = "1")
        Long id,
        String nome,
        String telefone,
        DadosEndereco endereco,
        @Min(value = 15, message = "A duração da consulta deve ser de no mínimo 15 minutos")
        @Max(value = 120, message = "A duração da consulta deve ser de no máximo 120 minutos")
        Integer duracaoConsultaMinutos) {

    public DadosAtualizacaoMedico(Long id, String nome, String telefone, DadosEndereco endereco) {
        this(id, nome, telefone, endereco, null);
    }
}
