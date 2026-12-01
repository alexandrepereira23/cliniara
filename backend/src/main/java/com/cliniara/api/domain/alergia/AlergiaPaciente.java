package com.cliniara.api.domain.alergia;

import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.paciente.Paciente;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Table(name = "alergias_paciente")
@Entity(name = "AlergiaPaciente")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class AlergiaPaciente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paciente_id", nullable = false)
    private Paciente paciente;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medico_id", nullable = false)
    private Medico medico;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private TipoAlergia tipo;

    @Column(nullable = false, length = 150)
    private String substancia;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private GravidadeAlergia gravidade;

    @Column(length = 500)
    private String observacoes;

    @Column(nullable = false)
    private boolean ativo = true;

    @CreatedDate
    @Column(name = "criado_em", updatable = false, nullable = false)
    private LocalDateTime criadoEm;

    @LastModifiedDate
    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    public AlergiaPaciente(Paciente paciente, Medico medico, DadosCadastroAlergiaPaciente dados) {
        this.paciente = paciente;
        this.medico = medico;
        this.tipo = dados.tipo();
        this.substancia = dados.substancia().trim();
        this.gravidade = dados.gravidade();
        this.observacoes = dados.observacoes() != null && !dados.observacoes().isBlank()
                ? dados.observacoes().trim()
                : null;
        this.ativo = true;
    }

    public void inativar() {
        this.ativo = false;
    }
}
