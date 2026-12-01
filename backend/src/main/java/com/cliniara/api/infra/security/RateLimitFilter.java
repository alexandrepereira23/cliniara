package com.cliniara.api.infra.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.LinkedList;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int LIMITE_PADRAO = 10;
    private static final long JANELA_SEGUNDOS = 15 * 60L; // 15 minutos

    private final int limiteTentativas;
    private final Map<String, LinkedList<Instant>> registros = new ConcurrentHashMap<>();

    public RateLimitFilter() {
        this(LIMITE_PADRAO);
    }

    @Autowired
    public RateLimitFilter(@Value("${api.security.rate-limit.max-tentativas:10}") int limiteTentativas) {
        this.limiteTentativas = limiteTentativas;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!"POST".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String uri = request.getRequestURI();
        return !("/auth/login".equals(uri) || "/auth/login/".equals(uri));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        var ip = request.getRemoteAddr();
        var agora = Instant.now();
        var limite = agora.minusSeconds(JANELA_SEGUNDOS);

        var tentativas = registros.computeIfAbsent(ip, k -> new LinkedList<>());

        synchronized (tentativas) {
            tentativas.removeIf(t -> t.isBefore(limite));

            if (tentativas.size() >= limiteTentativas) {
                response.setStatus(429);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                response.getWriter().write(
                        "{\"erro\":\"Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.\"}");
                return;
            }

            tentativas.add(agora);
        }

        chain.doFilter(request, response);
    }
}
