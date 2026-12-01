package com.cliniara.api.domain.alergia;

import java.time.LocalDateTime;

public record DadosDetalhamentoAlergiaPaciente(
        Long id,
        Long pacienteId,
        Long medicoId,
        String nomeMedico,
        TipoAlergia tipo,
        String substancia,
        GravidadeAlergia gravidade,
        String observacoes,
        LocalDateTime criadoEm
) {
    public DadosDetalhamentoAlergiaPaciente(AlergiaPaciente a) {
        this(
                a.getId(),
                a.getPaciente().getId(),
                a.getMedico().getId(),
                a.getMedico().getNome(),
                a.getTipo(),
                a.getSubstancia(),
                a.getGravidade(),
                a.getObservacoes(),
                a.getCriadoEm()
        );
    }
}
