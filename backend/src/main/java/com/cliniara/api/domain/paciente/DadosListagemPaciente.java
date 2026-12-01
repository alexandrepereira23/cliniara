package com.cliniara.api.domain.paciente;

import java.time.LocalDate;

public record DadosListagemPaciente(
        Long id,
        String nome,
        String email,
        String cpf,
        LocalDate dataNascimento,
        Integer idade
) {
    public DadosListagemPaciente(Long id, String nome, String email, String cpf) {
        this(id, nome, email, cpf, null, null);
    }

    public DadosListagemPaciente(Paciente paciente) {
        this(
                paciente.getId(),
                paciente.getNome(),
                paciente.getEmail(),
                paciente.getCpf(),
                paciente.getDataNascimento(),
                paciente.getIdade()
        );
    }
}
