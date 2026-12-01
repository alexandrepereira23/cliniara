package com.cliniara.api.controller;

import com.cliniara.api.domain.alergia.DadosCadastroAlergiaPaciente;
import com.cliniara.api.domain.alergia.DadosDetalhamentoAlergiaPaciente;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.service.AlergiaPacienteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.List;

@RestController
@RequestMapping("pacientes/{pacienteId}/alergias")
@Tag(name = "Alergias do Paciente", description = "Alertas clínicos e alergias do paciente protegidos por RBAC e LGPD")
public class AlergiaPacienteController {

    private final AlergiaPacienteService alergiaPacienteService;

    public AlergiaPacienteController(AlergiaPacienteService alergiaPacienteService) {
        this.alergiaPacienteService = alergiaPacienteService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ROLE_MEDICO', 'ROLE_AUDITOR', 'ROLE_GESTOR')")
    @Operation(summary = "Listar alergias ativas do paciente", description = "Retorna alergias ativas ordenadas por gravidade. Oculto para recepção por sigilo LGPD")
    public ResponseEntity<List<DadosDetalhamentoAlergiaPaciente>> listar(
            @PathVariable Long pacienteId,
            @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(alergiaPacienteService.listarPorPaciente(pacienteId, usuario));
    }

    @PostMapping
    @PreAuthorize("hasRole('ROLE_MEDICO')")
    @Operation(summary = "Registrar alergia do paciente", description = "Registra uma nova alergia ou alerta clínico para paciente vinculado ao médico")
    public ResponseEntity<DadosDetalhamentoAlergiaPaciente> registrar(
            @PathVariable Long pacienteId,
            @RequestBody @Valid DadosCadastroAlergiaPaciente dados,
            @AuthenticationPrincipal Usuario usuario,
            UriComponentsBuilder uriBuilder
    ) {
        var alergia = alergiaPacienteService.registrar(pacienteId, dados, usuario);
        var uri = uriBuilder.path("/pacientes/{pacienteId}/alergias/{id}")
                .buildAndExpand(pacienteId, alergia.id())
                .toUri();
        return ResponseEntity.created(uri).body(alergia);
    }

    @DeleteMapping("/{alergiaId}")
    @PreAuthorize("hasRole('ROLE_MEDICO')")
    @Operation(summary = "Inativar alergia do paciente", description = "Realiza exclusão lógica de uma alergia do paciente")
    public ResponseEntity<Void> inativar(
            @PathVariable Long pacienteId,
            @PathVariable Long alergiaId,
            @AuthenticationPrincipal Usuario usuario
    ) {
        alergiaPacienteService.inativar(pacienteId, alergiaId, usuario);
        return ResponseEntity.noContent().build();
    }
}
