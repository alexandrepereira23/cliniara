package com.cliniara.api.domain.prontuario;

import java.time.LocalDateTime;

public record DadosListagemProntuario(
        Long id,
        Long consultaId,
        String nomePaciente,
        String diagnostico,
        LocalDateTime dataRegistro,
        StatusProntuario status
) {
    public DadosListagemProntuario(Long id, Long consultaId, String nomePaciente, String diagnostico, LocalDateTime dataRegistro) {
        this(id, consultaId, nomePaciente, diagnostico, dataRegistro, StatusProntuario.FINALIZADO);
    }

    public DadosListagemProntuario(Prontuario p) {
        this(
                p.getId(),
                p.getConsulta().getId(),
                p.getPaciente().getNome(),
                p.getDiagnostico(),
                p.getDataRegistro(),
                p.getStatus() != null ? p.getStatus() : StatusProntuario.FINALIZADO
        );
    }
}
