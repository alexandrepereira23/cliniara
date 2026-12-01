package com.cliniara.api.domain.prontuario;

import java.time.LocalDateTime;

public record DadosAdendoProntuario(
        Long id,
        Long medicoId,
        String nomeMedico,
        String conteudo,
        LocalDateTime criadoEm
) {
    public DadosAdendoProntuario(ProntuarioAdendo a) {
        this(
                a.getId(),
                a.getMedico().getId(),
                a.getMedico().getNome(),
                a.getConteudo(),
                a.getCriadoEm()
        );
    }
}
