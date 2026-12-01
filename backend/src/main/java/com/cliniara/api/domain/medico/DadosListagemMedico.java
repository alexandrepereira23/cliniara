package com.cliniara.api.domain.medico;


public record DadosListagemMedico(
        Long id,
        String nome,
        String email,
        String crm,
        String especialidade,
        Integer duracaoConsultaMinutos) {

    public DadosListagemMedico(Long id, String nome, String email, String crm, String especialidade) {
        this(id, nome, email, crm, especialidade, 30);
    }

    public DadosListagemMedico(Medico medico) {
        this(medico.getId(), medico.getNome(), medico.getEmail(), medico.getCrm(),
                medico.getEspecialidade().getNome(), medico.getDuracaoConsultaMinutosEfetiva());
    }
}
