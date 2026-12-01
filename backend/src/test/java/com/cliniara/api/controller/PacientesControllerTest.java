package com.cliniara.api.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.cliniara.api.config.MethodSecurityTestConfig;
import com.cliniara.api.domain.endereco.DadosEndereco;
import com.cliniara.api.domain.endereco.Endereco;
import com.cliniara.api.domain.paciente.*;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.domain.usuario.UsuarioRepository;
import com.cliniara.api.infra.security.TokenService;
import com.cliniara.api.service.PacienteService;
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

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(PacientesController.class)
@Import(MethodSecurityTestConfig.class)
class PacientesControllerTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;

    @MockBean PacienteService pacienteService;
    @MockBean TokenService tokenService;
    @MockBean UsuarioRepository usuarioRepository;
    @MockBean JpaMetamodelMappingContext jpaMetamodelMappingContext;

    private Usuario usuarioFuncionario() {
        return new Usuario(1L, "func@test.com", "senha", Perfil.ROLE_FUNCIONARIO, null);
    }

    private Usuario usuarioMedico() {
        return new Usuario(2L, "medico@test.com", "senha", Perfil.ROLE_MEDICO, null);
    }

    private Usuario usuarioAdmin() {
        return new Usuario(3L, "admin@test.com", "senha", Perfil.ROLE_ADMIN, null);
    }

    private DadosCadastroPaciente dadosCadastro() {
        var endereco = new DadosEndereco("Rua A", "Bairro B", "01310100", "São Paulo", "SP", null, null);
        return new DadosCadastroPaciente("Maria Silva", "maria@email.com", "11999999999", "52998224725", endereco);
    }

    private DadosDetalhamentoPaciente detalhamento() {
        var endereco = new Endereco("Rua A", "Bairro B", "01310100", "São Paulo", "SP", null, null);
        return new DadosDetalhamentoPaciente(1L, "Maria Silva", "maria@email.com", "11999999999", "52998224725",
                java.time.LocalDate.of(1992, 3, 10), 34, endereco, true);
    }

    @Test
    @DisplayName("ROLE_FUNCIONARIO deve cadastrar paciente e receber 201")
    void deveCadastrarPacienteComFuncionario() throws Exception {
        when(pacienteService.cadastrar(any())).thenReturn(detalhamento());

        mvc.perform(post("/pacientes")
                        .with(user(usuarioFuncionario())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dadosCadastro())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nome").value("Maria Silva"));
    }

    @Test
    @DisplayName("ROLE_MEDICO não deve cadastrar paciente — deve receber 403")
    void naoDeveCadastrarPacienteComRoleMedico() throws Exception {
        mvc.perform(post("/pacientes")
                        .with(user(usuarioMedico())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dadosCadastro())))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("deve listar pacientes com ROLE_FUNCIONARIO e receber 200")
    void deveListarPacientesComFuncionario() throws Exception {
        when(pacienteService.listarAtivos(any(Pageable.class), any(Usuario.class), isNull())).thenReturn(new PageImpl<>(List.of()));

        mvc.perform(get("/pacientes")
                        .with(user(usuarioFuncionario())))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("deve repassar termo de busca q em GET /pacientes")
    void deveListarPacientesComBusca() throws Exception {
        when(pacienteService.listarAtivos(any(Pageable.class), any(Usuario.class), eq("Maria"))).thenReturn(new PageImpl<>(List.of()));

        mvc.perform(get("/pacientes")
                        .param("q", "Maria")
                        .with(user(usuarioFuncionario())))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("ROLE_MEDICO deve listar pacientes vinculados e receber 200")
    void deveListarPacientesVinculadosComMedico() throws Exception {
        when(pacienteService.listarAtivos(any(Pageable.class), any(Usuario.class), isNull())).thenReturn(new PageImpl<>(List.of()));

        mvc.perform(get("/pacientes")
                        .with(user(usuarioMedico())))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("ROLE_ADMIN não deve listar pacientes — deve receber 403")
    void naoDeveListarPacientesComAdmin() throws Exception {
        mvc.perform(get("/pacientes")
                        .with(user(usuarioAdmin())))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ROLE_MEDICO deve detalhar paciente vinculado e receber 200")
    void deveDetalharPaciente() throws Exception {
        when(pacienteService.detalhar(any(), any(Usuario.class))).thenReturn(detalhamento());

        mvc.perform(get("/pacientes/1")
                        .with(user(usuarioMedico())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cpf").value("52998224725"))
                .andExpect(jsonPath("$.dataNascimento").value("1992-03-10"))
                .andExpect(jsonPath("$.idade").value(34));
    }

    @Test
    @DisplayName("deve rejeitar cadastro de paciente com CPF matematicamente inválido (400)")
    void deveRejeitarCadastroComCpfInvalido() throws Exception {
        var endereco = new DadosEndereco("Rua A", "Bairro B", "01310100", "São Paulo", "SP", null, null);
        var dadosInvalidos = new DadosCadastroPaciente("Maria Silva", "maria@email.com", "11999999999", "12345678901", endereco);

        mvc.perform(post("/pacientes")
                        .with(user(usuarioFuncionario())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dadosInvalidos)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$[0].campo").value("cpf"));
    }

    @Test
    @DisplayName("ROLE_ADMIN não deve detalhar paciente — deve receber 403")
    void naoDeveDetalharPacienteComAdmin() throws Exception {
        mvc.perform(get("/pacientes/1")
                        .with(user(usuarioAdmin())))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ROLE_FUNCIONARIO deve atualizar paciente e receber 200")
    void deveAtualizarPacienteComFuncionario() throws Exception {
        when(pacienteService.atualizar(any())).thenReturn(detalhamento());

        var dados = new DadosAtualizacaoPaciente(1L, "Maria S.", null, null);

        mvc.perform(put("/pacientes")
                        .with(user(usuarioFuncionario())).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dados)))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("ROLE_FUNCIONARIO deve excluir paciente e receber 204")
    void deveExcluirPacienteComFuncionario() throws Exception {
        mvc.perform(delete("/pacientes/1")
                        .with(user(usuarioFuncionario())).with(csrf()))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("deve rejeitar requisição não autenticada com 401")
    void deveRejeitarRequisicaoNaoAutenticada() throws Exception {
        mvc.perform(get("/pacientes"))
                .andExpect(status().isUnauthorized());
    }
}
