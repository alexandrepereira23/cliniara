package com.cliniara.api.controller;

import com.cliniara.api.config.MethodSecurityTestConfig;
import com.cliniara.api.domain.alergia.*;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.domain.usuario.UsuarioRepository;
import com.cliniara.api.infra.security.TokenService;
import com.cliniara.api.service.AlergiaPacienteService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.jpa.mapping.JpaMetamodelMappingContext;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(AlergiaPacienteController.class)
@Import(MethodSecurityTestConfig.class)
class AlergiaPacienteControllerTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;

    @MockBean AlergiaPacienteService service;
    @MockBean TokenService tokenService;
    @MockBean UsuarioRepository usuarioRepository;
    @MockBean JpaMetamodelMappingContext jpaMetamodelMappingContext;

    private Usuario medico() {
        return new Usuario(1L, "medico@test.com", "senha", Perfil.ROLE_MEDICO, null);
    }

    private Usuario funcionario() {
        return new Usuario(2L, "func@test.com", "senha", Perfil.ROLE_FUNCIONARIO, null);
    }

    private Usuario auditor() {
        return new Usuario(3L, "auditor@test.com", "senha", Perfil.ROLE_AUDITOR, null);
    }

    private DadosDetalhamentoAlergiaPaciente detalhamento() {
        return new DadosDetalhamentoAlergiaPaciente(
                10L, 5L, 2L, "Dr. Carlos",
                TipoAlergia.MEDICAMENTO, "Dipirona", GravidadeAlergia.GRAVE, "Anafilaxia",
                LocalDateTime.now()
        );
    }

    @Test
    @DisplayName("ROLE_MEDICO deve listar alergias do paciente e receber 200")
    void deveListarAlergiasComMedico() throws Exception {
        when(service.listarPorPaciente(eq(5L), any())).thenReturn(List.of(detalhamento()));

        mvc.perform(get("/pacientes/5/alergias").with(user(medico())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].substancia").value("Dipirona"));
    }

    @Test
    @DisplayName("ROLE_AUDITOR deve consultar alergias em modo leitura e receber 200")
    void deveListarAlergiasComAuditor() throws Exception {
        when(service.listarPorPaciente(eq(5L), any())).thenReturn(List.of(detalhamento()));

        mvc.perform(get("/pacientes/5/alergias").with(user(auditor())))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("ROLE_FUNCIONARIO não deve acessar alergias do paciente — deve receber 403 (LGPD)")
    void naoDevePermitirFuncionarioListarAlergias() throws Exception {
        mvc.perform(get("/pacientes/5/alergias").with(user(funcionario())))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ROLE_MEDICO deve registrar alergia e receber 201")
    void deveRegistrarAlergiaComMedico() throws Exception {
        when(service.registrar(eq(5L), any(), any())).thenReturn(detalhamento());
        var dados = new DadosCadastroAlergiaPaciente(TipoAlergia.MEDICAMENTO, "Dipirona", GravidadeAlergia.GRAVE, "Anafilaxia");

        mvc.perform(post("/pacientes/5/alergias")
                        .with(user(medico())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dados)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.gravidade").value("GRAVE"));
    }

    @Test
    @DisplayName("ROLE_AUDITOR não deve registrar alergia — deve receber 403")
    void naoDevePermitirAuditorRegistrarAlergia() throws Exception {
        var dados = new DadosCadastroAlergiaPaciente(TipoAlergia.MEDICAMENTO, "Dipirona", GravidadeAlergia.GRAVE, null);

        mvc.perform(post("/pacientes/5/alergias")
                        .with(user(auditor())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dados)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ROLE_MEDICO deve inativar alergia e receber 204")
    void deveInativarAlergiaComMedico() throws Exception {
        mvc.perform(delete("/pacientes/5/alergias/10").with(user(medico())).with(csrf()))
                .andExpect(status().isNoContent());
    }
}
