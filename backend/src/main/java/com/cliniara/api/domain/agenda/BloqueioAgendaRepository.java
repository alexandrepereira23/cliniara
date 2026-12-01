package com.cliniara.api.domain.agenda;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface BloqueioAgendaRepository extends JpaRepository<BloqueioAgenda, Long> {

    @Query("""
        SELECT COUNT(b) > 0 FROM BloqueioAgenda b
        WHERE b.ativo = true
          AND (b.medico IS NULL OR b.medico.id = :medicoId)
          AND b.inicio < :fim
          AND b.fim > :inicio
        """)
    boolean existsBloqueioAtivoNoIntervalo(
            @Param("medicoId") Long medicoId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim
    );

    @Query("""
        SELECT b FROM BloqueioAgenda b
        LEFT JOIN FETCH b.medico m
        WHERE b.ativo = true
          AND (:medicoId IS NULL OR b.medico IS NULL OR m.id = :medicoId)
          AND b.inicio < :fim
          AND b.fim > :inicio
        ORDER BY b.inicio ASC
        """)
    List<BloqueioAgenda> findAllAtivosNoIntervalo(
            @Param("medicoId") Long medicoId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim
    );

    @Query(
            value = """
                SELECT b FROM BloqueioAgenda b
                LEFT JOIN FETCH b.medico m
                WHERE b.ativo = true
                  AND (:apenasGlobais = false OR b.medico IS NULL)
                  AND (:medicoId IS NULL OR b.medico IS NULL OR m.id = :medicoId)
                  AND (:inicio IS NULL OR b.fim > :inicio)
                  AND (:fimExclusivo IS NULL OR b.inicio < :fimExclusivo)
                """,
            countQuery = """
                SELECT COUNT(b) FROM BloqueioAgenda b
                LEFT JOIN b.medico m
                WHERE b.ativo = true
                  AND (:apenasGlobais = false OR b.medico IS NULL)
                  AND (:medicoId IS NULL OR b.medico IS NULL OR m.id = :medicoId)
                  AND (:inicio IS NULL OR b.fim > :inicio)
                  AND (:fimExclusivo IS NULL OR b.inicio < :fimExclusivo)
                """
    )
    Page<BloqueioAgenda> findAllAtivosComFiltros(
            @Param("medicoId") Long medicoId,
            @Param("apenasGlobais") boolean apenasGlobais,
            @Param("inicio") LocalDateTime inicio,
            @Param("fimExclusivo") LocalDateTime fimExclusivo,
            Pageable paginacao
    );
}
