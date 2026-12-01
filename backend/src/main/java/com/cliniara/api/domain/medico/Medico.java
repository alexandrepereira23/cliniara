package com.cliniara.api.domain.medico;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import lombok.*;
import com.cliniara.api.domain.endereco.Endereco;
import com.cliniara.api.domain.usuario.Usuario;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Table(name = "medicos")
@Entity(name = "Medico")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Medico {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;
    private String nome;
    private String email;

    private String telefone;
    private String crm;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "especialidade_id")
    private EspecialidadeEntity especialidade;

    @Embedded
    private Endereco endereco;

    private boolean ativo;

    @Column(name = "duracao_consulta_minutos", nullable = false)
    private Integer duracaoConsultaMinutos = 30;

    @OneToOne
    @JoinColumn(name = "usuario_id", unique = true)
    @Setter
    private Usuario usuario;

    @CreatedDate
    @Column(updatable = false)
    private LocalDateTime criadoEm;

    @LastModifiedDate
    private LocalDateTime atualizadoEm;

    public Medico(long id, String nome, String email, String telefone, String crm,
                  EspecialidadeEntity especialidade, Endereco endereco, boolean ativo,
                  Usuario usuario, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {
        this(id, nome, email, telefone, crm, especialidade, endereco, ativo, 30, usuario, criadoEm, atualizadoEm);
    }

    public Medico(DadosCadastroMedico dados, EspecialidadeEntity especialidade) {
        this.ativo = true;
        this.nome = dados.nome();
        this.email = dados.email();
        this.telefone = dados.telefone();
        this.crm = dados.crm();
        this.especialidade = especialidade;
        this.endereco = new Endereco(dados.endereco());
        this.duracaoConsultaMinutos = dados.duracaoConsultaMinutos() != null ? dados.duracaoConsultaMinutos() : 30;
    }

    public int getDuracaoConsultaMinutosEfetiva() {
        return this.duracaoConsultaMinutos != null ? this.duracaoConsultaMinutos : 30;
    }

    public void atualizarInformacoes(@Valid DadosAtualizacaoMedico dados) {
        if (dados.nome() != null) {
            this.nome = dados.nome();
        }
        if (dados.telefone() != null) {
            this.telefone = dados.telefone();
        }
        if (dados.endereco() != null) {
            this.endereco.atualizarInformacoes(dados.endereco());
        }
        if (dados.duracaoConsultaMinutos() != null) {
            this.duracaoConsultaMinutos = dados.duracaoConsultaMinutos();
        }
    }

    public void excluir() {
        this.ativo= false;
    }
}
