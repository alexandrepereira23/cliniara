package com.cliniara.api.controller;

import com.cliniara.api.domain.agenda.DadosCadastroBloqueioAgenda;
import com.cliniara.api.domain.agenda.DadosListagemBloqueioAgenda;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.service.BloqueioAgendaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.LocalDate;

@RestController
@RequestMapping("bloqueios-agenda")
@Tag(name = "Bloqueios de Agenda", description = "Endpoints para gerenciamento de bloqueios pontuais de médicos e feriados da clínica")
public class BloqueioAgendaController {

    private final BloqueioAgendaService bloqueioAgendaService;

    public BloqueioAgendaController(BloqueioAgendaService bloqueioAgendaService) {
        this.bloqueioAgendaService = bloqueioAgendaService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ROLE_FUNCIONARIO', 'ROLE_MEDICO')")
    @Operation(summary = "Cadastrar bloqueio de agenda", description = "Cadastra férias, congresso, ausência médica ou feriado global. Retorna 409 se houver consultas ativas no período.")
    public ResponseEntity<DadosListagemBloqueioAgenda> cadastrar(
            @RequestBody @Valid DadosCadastroBloqueioAgenda dados,
            @AuthenticationPrincipal Usuario usuario,
            UriComponentsBuilder uriBuilder
    ) {
        var bloqueio = bloqueioAgendaService.cadastrar(dados, usuario);
        var uri = uriBuilder.path("/bloqueios-agenda/{id}").buildAndExpand(bloqueio.id()).toUri();
        return ResponseEntity.created(uri).body(bloqueio);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ROLE_FUNCIONARIO', 'ROLE_MEDICO', 'ROLE_AUDITOR', 'ROLE_GESTOR')")
    @Operation(summary = "Listar bloqueios de agenda", description = "Lista bloqueios ativos com filtros opcionais por médico, período e escopo global")
    public ResponseEntity<Page<DadosListagemBloqueioAgenda>> listar(
            @ParameterObject @PageableDefault(size = 20, sort = {"inicio"}) Pageable paginacao,
            @RequestParam(required = false) Long medicoId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
            @RequestParam(defaultValue = "false") boolean apenasGlobais,
            @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(
                bloqueioAgendaService.listar(paginacao, usuario, medicoId, dataInicio, dataFim, apenasGlobais)
        );
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ROLE_FUNCIONARIO', 'ROLE_MEDICO')")
    @Operation(summary = "Remover bloqueio de agenda", description = "Inativa um bloqueio pontual de agenda")
    public ResponseEntity<Void> remover(
            @PathVariable Long id,
            @AuthenticationPrincipal Usuario usuario
    ) {
        bloqueioAgendaService.remover(id, usuario);
        return ResponseEntity.noContent().build();
    }
}
