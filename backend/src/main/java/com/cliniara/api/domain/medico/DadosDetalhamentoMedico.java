package com.cliniara.api.domain.medico;

import com.cliniara.api.domain.endereco.Endereco;

public record DadosDetalhamentoMedico(
        Long id,
        String nome,
        String email,
        String crm,
        String telefone,
        String especialidade,
        Endereco endereco,
        Integer duracaoConsultaMinutos) {

    public DadosDetalhamentoMedico(Long id, String nome, String email, String crm,
                                   String telefone, String especialidade, Endereco endereco) {
        this(id, nome, email, crm, telefone, especialidade, endereco, 30);
    }

    public DadosDetalhamentoMedico(Medico medico) {
        this(medico.getId(), medico.getNome(), medico.getEmail(), medico.getCrm(), medico.getTelefone(),
                medico.getEspecialidade().getNome(), medico.getEndereco(), medico.getDuracaoConsultaMinutosEfetiva());
    }
}
