package com.cliniara.api.domain.paciente;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import lombok.*;
import com.cliniara.api.domain.endereco.Endereco;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;

@Table(name = "pacientes")
@Entity(name = "Paciente")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Paciente {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;
    private String nome;
    private String email;
    private String telefone;
    private String cpf;

    @Column(name = "data_nascimento")
    private LocalDate dataNascimento;

    @Embedded
    private Endereco endereco;

    private boolean ativo;

    @CreatedDate
    @Column(updatable = false)
    private LocalDateTime criadoEm;

    @LastModifiedDate
    private LocalDateTime atualizadoEm;

    public Paciente(long id, String nome, String email, String telefone, String cpf,
                    Endereco endereco, boolean ativo, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {
        this(id, nome, email, telefone, cpf, null, endereco, ativo, criadoEm, atualizadoEm);
    }

    public Paciente(DadosCadastroPaciente dados) {
        this.ativo = true;
        this.nome = dados.nome();
        this.email = dados.email();
        this.telefone = dados.telefone();
        this.cpf = dados.cpf();
        this.dataNascimento = dados.dataNascimento();
        this.endereco = new Endereco(dados.endereco());
    }

    public Integer getIdade() {
        if (this.dataNascimento == null) {
            return null;
        }
        LocalDate hoje = LocalDate.now();
        if (this.dataNascimento.isAfter(hoje)) {
            return 0;
        }
        return Period.between(this.dataNascimento, hoje).getYears();
    }

    public void atualizarInformacoes(@Valid DadosAtualizacaoPaciente dados) {
        if (dados.nome() != null) {
            this.nome = dados.nome();
        }
        if (dados.telefone() != null) {
            this.telefone = dados.telefone();
        }
        if (dados.dataNascimento() != null) {
            this.dataNascimento = dados.dataNascimento();
        }
        if (dados.endereco() != null) {
            this.endereco.atualizarInformacoes(dados.endereco());
        }
    }

    public void excluir() {
        this.ativo = false;
    }
}
