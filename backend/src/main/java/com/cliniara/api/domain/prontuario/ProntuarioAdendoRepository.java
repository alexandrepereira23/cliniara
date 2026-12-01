package com.cliniara.api.domain.prontuario;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProntuarioAdendoRepository extends JpaRepository<ProntuarioAdendo, Long> {

    @Query("""
            SELECT a FROM ProntuarioAdendo a
            JOIN FETCH a.medico m
            WHERE a.prontuario.id = :prontuarioId
            ORDER BY a.criadoEm ASC, a.id ASC
            """)
    List<ProntuarioAdendo> findAllByProntuarioIdOrdenados(@Param("prontuarioId") Long prontuarioId);
}
