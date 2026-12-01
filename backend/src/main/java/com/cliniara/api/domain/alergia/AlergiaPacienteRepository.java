package com.cliniara.api.domain.alergia;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AlergiaPacienteRepository extends JpaRepository<AlergiaPaciente, Long> {

    @Query("""
            SELECT a FROM AlergiaPaciente a
            JOIN FETCH a.medico m
            WHERE a.paciente.id = :pacienteId
              AND a.ativo = true
            ORDER BY CASE a.gravidade
                        WHEN com.cliniara.api.domain.alergia.GravidadeAlergia.GRAVE THEN 0
                        WHEN com.cliniara.api.domain.alergia.GravidadeAlergia.MODERADA THEN 1
                        ELSE 2
                     END,
                     a.substancia ASC
            """)
    List<AlergiaPaciente> findAllAtivasByPacienteIdOrdenadas(@Param("pacienteId") Long pacienteId);

    Optional<AlergiaPaciente> findByIdAndPacienteIdAndAtivoTrue(Long id, Long pacienteId);
}
