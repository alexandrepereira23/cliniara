package com.cliniara.api.domain.prontuario;

import java.time.LocalDateTime;
import java.util.List;

public record DadosDetalhamentoProntuario(
        Long id,
        Long consultaId,
        String nomeMedico,
        String nomePaciente,
        String anamnese,
        String diagnostico,
        String cid10,
        String observacoes,
        LocalDateTime dataRegistro,
        StatusProntuario status,
        LocalDateTime finalizadoEm,
        boolean podeEditar,
        List<DadosAdendoProntuario> adendos
) {
    public DadosDetalhamentoProntuario(Long id, Long consultaId, String nomeMedico, String nomePaciente,
                                       String anamnese, String diagnostico, String cid10, String observacoes,
                                       LocalDateTime dataRegistro) {
        this(id, consultaId, nomeMedico, nomePaciente, anamnese, diagnostico, cid10, observacoes,
                dataRegistro, StatusProntuario.FINALIZADO, dataRegistro, true, List.of());
    }

    public DadosDetalhamentoProntuario(Prontuario p) {
        this(p, List.of());
    }

    public DadosDetalhamentoProntuario(Prontuario p, List<DadosAdendoProntuario> adendos) {
        this(
                p.getId(),
                p.getConsulta().getId(),
                p.getMedico().getNome(),
                p.getPaciente().getNome(),
                p.getAnamnese(),
                p.getDiagnostico(),
                p.getCid10(),
                p.getObservacoes(),
                p.getDataRegistro(),
                p.getStatus() != null ? p.getStatus() : StatusProntuario.FINALIZADO,
                p.getFinalizadoEm(),
                p.podeEditar(),
                adendos != null ? adendos : List.of()
        );
    }
}
