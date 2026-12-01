package com.cliniara.api.controller;

import com.cliniara.api.config.MethodSecurityTestConfig;
import com.cliniara.api.domain.agenda.DadosCadastroBloqueioAgenda;
import com.cliniara.api.domain.agenda.DadosListagemBloqueioAgenda;
import com.cliniara.api.domain.agenda.TipoBloqueioAgenda;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.domain.usuario.UsuarioRepository;
import com.cliniara.api.exception.ConflitoException;
import com.cliniara.api.infra.security.TokenService;
import com.cliniara.api.service.BloqueioAgendaService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.mapping.JpaMetamodelMappingContext;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(BloqueioAgendaController.class)
@Import(MethodSecurityTestConfig.class)
class BloqueioAgendaControllerTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;

    @MockBean BloqueioAgendaService bloqueioAgendaService;
    @MockBean TokenService tokenService;
    @MockBean UsuarioRepository usuarioRepository;
    @MockBean JpaMetamodelMappingContext jpaMetamodelMappingContext;

    private Usuario usuarioFuncionario() {
        return new Usuario(1L, "func@test.com", "senha", Perfil.ROLE_FUNCIONARIO, null);
    }

    private Usuario usuarioMedico() {
        return new Usuario(2L, "med@test.com", "senha", Perfil.ROLE_MEDICO, null);
    }

    private Usuario usuarioAdmin() {
        return new Usuario(3L, "admin@test.com", "senha", Perfil.ROLE_ADMIN, null);
    }

    private Usuario usuarioAuditor() {
        return new Usuario(4L, "auditor@test.com", "senha", Perfil.ROLE_AUDITOR, null);
    }

    @Test
    @DisplayName("ROLE_FUNCIONARIO deve cadastrar bloqueio de agenda e receber 201")
    void deveCadastrarBloqueioComFuncionario() throws Exception {
        var inicio = LocalDateTime.of(2026, 12, 24, 7, 0);
        var fim = LocalDateTime.of(2026, 12, 25, 19, 0);
        var resposta = new DadosListagemBloqueioAgenda(1L, null, null, true, inicio, fim, TipoBloqueioAgenda.FERIADO, "Natal");
        when(bloqueioAgendaService.cadastrar(any(), any())).thenReturn(resposta);

        var body = new DadosCadastroBloqueioAgenda(null, inicio, fim, TipoBloqueioAgenda.FERIADO, "Natal");

        mvc.perform(post("/bloqueios-agenda")
                        .with(user(usuarioFuncionario())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.global").value(true));
    }

    @Test
    @DisplayName("deve retornar 409 Conflict quando bloqueio colide com consultas ativas")
    void deveRetornar409QuandoHouverConflito() throws Exception {
        var inicio = LocalDateTime.of(2026, 12, 10, 8, 0);
        var fim = LocalDateTime.of(2026, 12, 10, 12, 0);
        when(bloqueioAgendaService.cadastrar(any(), any()))
                .thenThrow(new ConflitoException("Existem 1 consulta(s) ativa(s) neste período."));

        var body = new DadosCadastroBloqueioAgenda(1L, inicio, fim, TipoBloqueioAgenda.AUSENCIA, "Ausência");

        mvc.perform(post("/bloqueios-agenda")
                        .with(user(usuarioMedico())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.campo").value("conflito"));
    }

    @Test
    @DisplayName("ROLE_AUDITOR pode listar bloqueios (200), mas não pode cadastrar (403)")
    void auditorPodeListarMasNaoCadastrar() throws Exception {
        var item = new DadosListagemBloqueioAgenda(
                1L, 2L, "Dra. Ana", false,
                LocalDateTime.of(2026, 12, 10, 8, 0),
                LocalDateTime.of(2026, 12, 10, 18, 0),
                TipoBloqueioAgenda.FERIAS,
                "Férias"
        );
        when(bloqueioAgendaService.listar(any(Pageable.class), any(), any(), any(), any(), anyBoolean()))
                .thenReturn(new PageImpl<>(List.of(item)));

        mvc.perform(get("/bloqueios-agenda").with(user(usuarioAuditor())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].nomeMedico").value("Dra. Ana"));

        var body = new DadosCadastroBloqueioAgenda(2L, LocalDateTime.of(2026, 12, 10, 8, 0),
                LocalDateTime.of(2026, 12, 10, 18, 0), TipoBloqueioAgenda.FERIAS, "Férias");
        mvc.perform(post("/bloqueios-agenda")
                        .with(user(usuarioAuditor())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ROLE_ADMIN não pode listar nem remover bloqueios — deve receber 403")
    void adminNaoAcessaBloqueios() throws Exception {
        mvc.perform(get("/bloqueios-agenda").with(user(usuarioAdmin())))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/bloqueios-agenda/1").with(user(usuarioAdmin())).with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ROLE_FUNCIONARIO deve remover bloqueio e receber 204")
    void deveRemoverBloqueioComFuncionario() throws Exception {
        mvc.perform(delete("/bloqueios-agenda/1")
                        .with(user(usuarioFuncionario())).with(csrf()))
                .andExpect(status().isNoContent());
    }
}
