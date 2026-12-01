package com.cliniara.api.domain.paciente;

import com.cliniara.api.domain.endereco.Endereco;

import java.time.LocalDate;

public record DadosDetalhamentoPaciente(
        Long id,
        String nome,
        String email,
        String telefone,
        String cpf,
        LocalDate dataNascimento,
        Integer idade,
        Endereco endereco,
        Boolean ativo
) {
    public DadosDetalhamentoPaciente(Long id, String nome, String email, String telefone, String cpf, Endereco endereco, Boolean ativo) {
        this(id, nome, email, telefone, cpf, null, null, endereco, ativo);
    }

    public DadosDetalhamentoPaciente(Paciente paciente) {
        this(
                paciente.getId(),
                paciente.getNome(),
                paciente.getEmail(),
                paciente.getTelefone(),
                paciente.getCpf(),
                paciente.getDataNascimento(),
                paciente.getIdade(),
                paciente.getEndereco(),
                paciente.isAtivo()
        );
    }
}
