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
    @DisplayName("POST /auth/login deve bloquear com 429 ao exceder o limite de tentativas falhas (401/403)")
    void deveBloquearPostAuthLoginAoExcederLimiteDeFalhas() throws Exception {
        var filter = new RateLimitFilter(2, 100);

        for (int i = 0; i < 2; i++) {
            var req = new MockHttpServletRequest("POST", "/auth/login");
            req.setRemoteAddr("192.168.0.10");
            var res = new MockHttpServletResponse();
            FilterChain chain = (r, resp) -> ((MockHttpServletResponse) resp).setStatus(401);

            filter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(401);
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
    @DisplayName("logins bem-sucedidos (200) não devem consumir a cota de falhas")
    void loginsBemSucedidosNaoDevemConsumirCotaDeFalhas() throws Exception {
        var filter = new RateLimitFilter(2, 100);

        for (int i = 0; i < 15; i++) {
            var req = new MockHttpServletRequest("POST", "/auth/login");
            req.setRemoteAddr("192.168.0.15");
            var res = new MockHttpServletResponse();
            var chain = mock(FilterChain.class);

            filter.doFilter(req, res, chain);

            assertThat(res.getStatus()).isEqualTo(200);
            verify(chain).doFilter(req, res);
        }
    }

    @Test
    @DisplayName("teto separado anti-flood deve bloquear com 429 mesmo em logins 200 OK ao exceder limite de flood")
    void deveBloquearPorTetoAntiFloodMesmoComLoginsValidos() throws Exception {
        var filter = new RateLimitFilter(2, 5);

        for (int i = 0; i < 5; i++) {
            var req = new MockHttpServletRequest("POST", "/auth/login");
            req.setRemoteAddr("192.168.0.16");
            var res = new MockHttpServletResponse();
            filter.doFilter(req, res, mock(FilterChain.class));
            assertThat(res.getStatus()).isEqualTo(200);
        }

        var reqFlood = new MockHttpServletRequest("POST", "/auth/login");
        reqFlood.setRemoteAddr("192.168.0.16");
        var resFlood = new MockHttpServletResponse();
        var chainFlood = mock(FilterChain.class);

        filter.doFilter(reqFlood, resFlood, chainFlood);

        assertThat(resFlood.getStatus()).isEqualTo(429);
        verify(chainFlood, never()).doFilter(any(), any());
    }

    @Test
    @DisplayName("POST /auth/login/ com barra final também deve contar no mesmo rate limit de falhas")
    void deveAplicarRateLimitEmPostAuthLoginComBarraFinal() throws Exception {
        var filter = new RateLimitFilter(1, 100);

        var req1 = new MockHttpServletRequest("POST", "/auth/login");
        req1.setRemoteAddr("192.168.0.11");
        filter.doFilter(req1, new MockHttpServletResponse(),
                (r, resp) -> ((MockHttpServletResponse) resp).setStatus(403));

        var req2 = new MockHttpServletRequest("POST", "/auth/login/");
        req2.setRemoteAddr("192.168.0.11");
        var res2 = new MockHttpServletResponse();
        var chain2 = mock(FilterChain.class);

        filter.doFilter(req2, res2, chain2);

        assertThat(res2.getStatus()).isEqualTo(429);
        verify(chain2, never()).doFilter(any(), any());
    }

    @Test
    @DisplayName("rotas administrativas autenticadas sob /auth não devem sofrer rate limit nem consumir cota do login")
    void naoDeveAplicarRateLimitEmRotasAdministrativasSobAuth() throws Exception {
        var filter = new RateLimitFilter(1, 2);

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
