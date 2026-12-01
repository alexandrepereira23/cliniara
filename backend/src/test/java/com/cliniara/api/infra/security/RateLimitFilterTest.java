package com.cliniara.api.infra.security;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class RateLimitFilterTest {

    @Test
    @DisplayName("POST /auth/login deve bloquear com 429 ao exceder o limite de tentativas")
    void deveBloquearPostAuthLoginAoExcederLimite() throws Exception {
        var filter = new RateLimitFilter(2);

        for (int i = 0; i < 2; i++) {
            var req = new MockHttpServletRequest("POST", "/auth/login");
            req.setRemoteAddr("192.168.0.10");
            var res = new MockHttpServletResponse();
            var chain = mock(FilterChain.class);

            filter.doFilter(req, res, chain);

            assertThat(res.getStatus()).isEqualTo(200);
            verify(chain).doFilter(req, res);
        }

        var reqExcedente = new MockHttpServletRequest("POST", "/auth/login");
        reqExcedente.setRemoteAddr("192.168.0.10");
        var resExcedente = new MockHttpServletResponse();
        var chainExcedente = mock(FilterChain.class);

        filter.doFilter(reqExcedente, resExcedente, chainExcedente);

        assertThat(resExcedente.getStatus()).isEqualTo(429);
        assertThat(resExcedente.getContentAsString()).contains("Muitas tentativas");
        verify(chainExcedente, never()).doFilter(any(), any());
    }

    @Test
    @DisplayName("POST /auth/login/ com barra final tambem deve contar no mesmo rate limit")
    void deveAplicarRateLimitEmPostAuthLoginComBarraFinal() throws Exception {
        var filter = new RateLimitFilter(1);

        var req1 = new MockHttpServletRequest("POST", "/auth/login");
        req1.setRemoteAddr("192.168.0.11");
        filter.doFilter(req1, new MockHttpServletResponse(), mock(FilterChain.class));

        var req2 = new MockHttpServletRequest("POST", "/auth/login/");
        req2.setRemoteAddr("192.168.0.11");
        var res2 = new MockHttpServletResponse();
        var chain2 = mock(FilterChain.class);

        filter.doFilter(req2, res2, chain2);

        assertThat(res2.getStatus()).isEqualTo(429);
        verify(chain2, never()).doFilter(any(), any());
    }

    @Test
    @DisplayName("rotas administrativas autenticadas sob /auth nao devem sofrer rate limit nem consumir cota do login")
    void naoDeveAplicarRateLimitEmRotasAdministrativasSobAuth() throws Exception {
        var filter = new RateLimitFilter(1);

        String[][] rotasIgnoradas = {
                {"GET", "/auth/medicos-disponiveis"},
                {"GET", "/auth/usuarios"},
                {"POST", "/auth/cadastro"},
                {"OPTIONS", "/auth/login"}
        };

        for (String[] rota : rotasIgnoradas) {
            for (int i = 0; i < 3; i++) {
                var req = new MockHttpServletRequest(rota[0], rota[1]);
                req.setRemoteAddr("192.168.0.12");
                var res = new MockHttpServletResponse();
                var chain = mock(FilterChain.class);

                filter.doFilter(req, res, chain);

                assertThat(res.getStatus()).isEqualTo(200);
                verify(chain).doFilter(req, res);
            }
        }

        // Cota do POST /auth/login continua intacta
        var loginReq = new MockHttpServletRequest("POST", "/auth/login");
        loginReq.setRemoteAddr("192.168.0.12");
        var loginRes = new MockHttpServletResponse();
        var loginChain = mock(FilterChain.class);

        filter.doFilter(loginReq, loginRes, loginChain);

        assertThat(loginRes.getStatus()).isEqualTo(200);
        verify(loginChain).doFilter(loginReq, loginRes);
    }
}
