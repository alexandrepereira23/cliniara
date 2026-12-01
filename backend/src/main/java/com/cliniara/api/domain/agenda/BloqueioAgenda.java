package com.cliniara.api.domain.agenda;

import com.cliniara.api.domain.medico.Medico;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Table(name = "bloqueios_agenda")
@Entity(name = "BloqueioAgenda")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class BloqueioAgenda {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medico_id")
    private Medico medico;

    @Column(nullable = false)
    private LocalDateTime inicio;

    @Column(nullable = false)
    private LocalDateTime fim;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private TipoBloqueioAgenda tipo;

    @Column(nullable = false, length = 255)
    private String motivo;

    @Column(nullable = false)
    private boolean ativo = true;

    @CreatedDate
    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @LastModifiedDate
    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    public BloqueioAgenda(Medico medico, LocalDateTime inicio, LocalDateTime fim, TipoBloqueioAgenda tipo, String motivo) {
        this.medico = medico;
        this.inicio = inicio;
        this.fim = fim;
        this.tipo = tipo;
        this.motivo = motivo;
        this.ativo = true;
    }

    public boolean isGlobal() {
        return this.medico == null;
    }

    public void inativar() {
        this.ativo = false;
    }
}
