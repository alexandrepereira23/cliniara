package com.cliniara.api.domain.prontuario;

import jakarta.persistence.*;
import lombok.*;
import com.cliniara.api.domain.consulta.Consulta;
import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.paciente.Paciente;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Table(name = "prontuarios")
@Entity(name = "Prontuario")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class Prontuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "consulta_id")
    private Consulta consulta;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medico_id")
    private Medico medico;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paciente_id")
    private Paciente paciente;

    @Column(columnDefinition = "TEXT")
    private String anamnese;

    private String diagnostico;

    private String cid10;

    @Column(columnDefinition = "TEXT")
    private String observacoes;

    private LocalDateTime dataRegistro;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatusProntuario status = StatusProntuario.FINALIZADO;

    @Column(name = "finalizado_em")
    private LocalDateTime finalizadoEm;

    private boolean ativo;

    @CreatedDate
    @Column(updatable = false)
    private LocalDateTime criadoEm;

    @LastModifiedDate
    private LocalDateTime atualizadoEm;

    public Prontuario(Long id, Consulta consulta, Medico medico, Paciente paciente,
                      String anamnese, String diagnostico, String cid10, String observacoes,
                      LocalDateTime dataRegistro, boolean ativo, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {
        this(id, consulta, medico, paciente, anamnese, diagnostico, cid10, observacoes,
                dataRegistro, StatusProntuario.FINALIZADO, dataRegistro, ativo, criadoEm, atualizadoEm);
    }

    public Prontuario(Consulta consulta, Medico medico, Paciente paciente,
                      String anamnese, String diagnostico, String cid10, String observacoes) {
        this(consulta, medico, paciente, anamnese, diagnostico, cid10, observacoes, false);
    }

    public Prontuario(Consulta consulta, Medico medico, Paciente paciente,
                      String anamnese, String diagnostico, String cid10, String observacoes, boolean rascunho) {
        this.consulta = consulta;
        this.medico = medico;
        this.paciente = paciente;
        this.anamnese = anamnese;
        this.diagnostico = diagnostico;
        this.cid10 = cid10;
        this.observacoes = observacoes;
        this.dataRegistro = LocalDateTime.now();
        this.status = rascunho ? StatusProntuario.RASCUNHO : StatusProntuario.FINALIZADO;
        this.finalizadoEm = rascunho ? null : this.dataRegistro;
        this.ativo = true;
    }

    public boolean isRascunho() {
        return this.status == StatusProntuario.RASCUNHO;
    }

    public boolean podeEditar() {
        if (this.status == StatusProntuario.RASCUNHO) {
            return true;
        }
        LocalDateTime referencia = this.finalizadoEm != null ? this.finalizadoEm : this.dataRegistro;
        return referencia != null && LocalDateTime.now().isBefore(referencia.plusHours(24));
    }

    public void atualizar(DadosAtualizacaoProntuario dados) {
        if (dados.anamnese() != null) this.anamnese = dados.anamnese();
        if (dados.diagnostico() != null) this.diagnostico = dados.diagnostico();
        if (dados.cid10() != null) this.cid10 = dados.cid10();
        if (dados.observacoes() != null) this.observacoes = dados.observacoes();
    }

    public void finalizar() {
        this.status = StatusProntuario.FINALIZADO;
        this.finalizadoEm = LocalDateTime.now();
    }

    public void inativar() {
        this.ativo = false;
    }
}
