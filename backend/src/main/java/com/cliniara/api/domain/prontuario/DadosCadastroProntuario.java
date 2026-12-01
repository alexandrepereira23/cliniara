package com.cliniara.api.domain.prontuario;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;

public record DadosCadastroProntuario(

        @NotNull
        @Schema(example = "1", description = "ID da consulta realizada à qual o prontuário será vinculado")
        Long consultaId,

        @Schema(example = "Paciente relata dor de cabeça há 3 dias, associada a febre e coriza.", description = "Anamnese: queixa principal e histórico relatado pelo paciente")
        String anamnese,

        @Schema(example = "Sinusite aguda", description = "Diagnóstico do médico (texto livre)")
        String diagnostico,

        @Schema(example = "J01.9", description = "Código CID-10 correspondente ao diagnóstico (opcional)")
        String cid10,

        @Schema(example = "Repouso, hidratação e uso de analgésico conforme prescrição.", description = "Observações e conduta médica (opcional)")
        String observacoes,

        @Schema(example = "false", description = "Quando true, salva como rascunho permitindo preenchimento parcial")
        Boolean rascunho
) {
    public DadosCadastroProntuario(Long consultaId, String anamnese, String diagnostico, String cid10, String observacoes) {
        this(consultaId, anamnese, diagnostico, cid10, observacoes, false);
    }

    @JsonIgnore
    @AssertTrue(message = "Anamnese é obrigatória ao criar prontuário finalizado")
    public boolean isAnamneseValidaParaStatus() {
        return Boolean.TRUE.equals(rascunho) || (anamnese != null && !anamnese.isBlank());
    }

    @JsonIgnore
    @AssertTrue(message = "Diagnóstico é obrigatório ao criar prontuário finalizado")
    public boolean isDiagnosticoValidoParaStatus() {
        return Boolean.TRUE.equals(rascunho) || (diagnostico != null && !diagnostico.isBlank());
    }
}
