package com.cliniara.api.domain.prontuario;

import com.cliniara.api.domain.medico.Medico;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Table(name = "prontuario_adendos")
@Entity(name = "ProntuarioAdendo")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(of = "id")
public class ProntuarioAdendo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "prontuario_id", nullable = false)
    private Prontuario prontuario;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medico_id", nullable = false)
    private Medico medico;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String conteudo;

    @CreatedDate
    @Column(name = "criado_em", updatable = false, nullable = false)
    private LocalDateTime criadoEm;

    public ProntuarioAdendo(Prontuario prontuario, Medico medico, String conteudo) {
        this.prontuario = prontuario;
        this.medico = medico;
        this.conteudo = conteudo.trim();
        this.criadoEm = LocalDateTime.now();
    }
}
