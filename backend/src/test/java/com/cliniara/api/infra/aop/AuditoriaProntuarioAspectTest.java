package com.cliniara.api.infra.aop;

import com.cliniara.api.domain.atestado.DadosDetalhamentoAtestado;
import com.cliniara.api.domain.auditoria.AcaoAuditoria;
import com.cliniara.api.domain.auditoria.RecursoAuditoria;
import com.cliniara.api.domain.prescricao.DadosDetalhamentoPrescricao;
import com.cliniara.api.domain.prescricao.TipoPrescricao;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.service.AuditoriaProntuarioService;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.Signature;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDate;
import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuditoriaProntuarioAspectTest {

    @Mock AuditoriaProntuarioService auditoriaService;
    @Mock ProceedingJoinPoint joinPoint;
    @Mock Signature signature;

    AuditoriaProntuarioAspect aspect;

    @BeforeEach
    void setUp() {
        aspect = new AuditoriaProntuarioAspect(auditoriaService);
        var usuario = new Usuario(10L, "medico@test.com", "senha", Perfil.ROLE_MEDICO, null);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(usuario, null, usuario.getAuthorities()));

        var request = new MockHttpServletRequest();
        request.setRemoteAddr("127.0.0.1");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    @DisplayName("deve auditar detalhe de prescrição com tipo e recurso")
    void deveAuditarDetalheDePrescricao() throws Throwable {
        var retorno = new DadosDetalhamentoPrescricao(9L, 5L, TipoPrescricao.SIMPLES,
                LocalDate.now(), LocalDate.now().plusDays(30), List.of());

        when(joinPoint.getSignature()).thenReturn(signature);
        when(signature.getName()).thenReturn("detalhar");
        when(signature.getDeclaringTypeName()).thenReturn("com.cliniara.api.service.PrescricaoService");
        when(joinPoint.getArgs()).thenReturn(new Object[]{9L, null});
        when(joinPoint.proceed()).thenReturn(retorno);

        aspect.auditar(joinPoint);

        verify(auditoriaService).registrar(5L, RecursoAuditoria.PRESCRICAO, 9L,
                10L, AcaoAuditoria.VISUALIZOU, "127.0.0.1");
    }

    @Test
    @DisplayName("deve auditar emissão de atestado com tipo e recurso")
    void deveAuditarEmissaoDeAtestado() throws Throwable {
        var retorno = new DadosDetalhamentoAtestado(11L, 5L, 3, "J11.1", LocalDate.now(), "Repouso");

        when(joinPoint.getSignature()).thenReturn(signature);
        when(signature.getName()).thenReturn("emitir");
        when(signature.getDeclaringTypeName()).thenReturn("com.cliniara.api.service.AtestadoService");
        when(joinPoint.getArgs()).thenReturn(new Object[]{null, null});
        when(joinPoint.proceed()).thenReturn(retorno);

        aspect.auditar(joinPoint);

        verify(auditoriaService).registrar(5L, RecursoAuditoria.ATESTADO, 11L,
                10L, AcaoAuditoria.CRIOU, "127.0.0.1");
    }

    @Test
    @DisplayName("deve auditar finalização e adendo de prontuário como EDITOU")
    void deveAuditarAdendoDeProntuarioComoEditou() throws Throwable {
        var retorno = new com.cliniara.api.domain.prontuario.DadosDetalhamentoProntuario(
                7L, 3L, "Dr. Carlos", "Maria", "Anamnese", "Diag", null, null, java.time.LocalDateTime.now());

        when(joinPoint.getSignature()).thenReturn(signature);
        when(signature.getName()).thenReturn("adicionarAdendo");
        when(signature.getDeclaringTypeName()).thenReturn("com.cliniara.api.service.ProntuarioService");
        when(joinPoint.getArgs()).thenReturn(new Object[]{7L, null, null});
        when(joinPoint.proceed()).thenReturn(retorno);

        aspect.auditar(joinPoint);

        verify(auditoriaService).registrar(7L, RecursoAuditoria.PRONTUARIO, 7L,
                10L, AcaoAuditoria.EDITOU, "127.0.0.1");
    }

    @Test
    @DisplayName("deve auditar busca de prontuário por consulta como VISUALIZOU")
    void deveAuditarBuscaPorConsultaComoVisualizou() throws Throwable {
        var retorno = new com.cliniara.api.domain.prontuario.DadosDetalhamentoProntuario(
                7L, 3L, "Dr. Carlos", "Maria", "Anamnese", "Diag", null, null, java.time.LocalDateTime.now());

        when(joinPoint.getSignature()).thenReturn(signature);
        when(signature.getName()).thenReturn("buscarPorConsulta");
        when(signature.getDeclaringTypeName()).thenReturn("com.cliniara.api.service.ProntuarioService");
        when(joinPoint.getArgs()).thenReturn(new Object[]{3L, null});
        when(joinPoint.proceed()).thenReturn(retorno);

        aspect.auditar(joinPoint);

        verify(auditoriaService).registrar(7L, RecursoAuditoria.PRONTUARIO, 7L,
                10L, AcaoAuditoria.VISUALIZOU, "127.0.0.1");
    }
}
