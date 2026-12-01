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

    private static final int LIMITE_FALHAS_PADRAO = 10;
    private static final int LIMITE_FLOOD_PADRAO = 100;
    private static final long JANELA_SEGUNDOS = 15 * 60L; // 15 minutos

    private final int limiteTentativasFalhas;
    private final int limiteRequisicoesFlood;
    private final Map<String, BucketIp> registros = new ConcurrentHashMap<>();

    public RateLimitFilter() {
        this(LIMITE_FALHAS_PADRAO, LIMITE_FLOOD_PADRAO);
    }

    public RateLimitFilter(int limiteTentativasFalhas) {
        this(limiteTentativasFalhas, LIMITE_FLOOD_PADRAO);
    }

    @Autowired
    public RateLimitFilter(
            @Value("${api.security.rate-limit.max-tentativas:10}") int limiteTentativasFalhas,
            @Value("${api.security.rate-limit.max-flood-tentativas:100}") int limiteRequisicoesFlood
    ) {
        this.limiteTentativasFalhas = limiteTentativasFalhas;
        this.limiteRequisicoesFlood = Math.max(limiteRequisicoesFlood, limiteTentativasFalhas);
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
        var limiteJanela = agora.minusSeconds(JANELA_SEGUNDOS);

        var bucket = registros.computeIfAbsent(ip, k -> new BucketIp());

        synchronized (bucket) {
            bucket.falhas.removeIf(t -> t.isBefore(limiteJanela));
            bucket.requisicoes.removeIf(t -> t.isBefore(limiteJanela));

            if (bucket.falhas.size() >= limiteTentativasFalhas || bucket.requisicoes.size() >= limiteRequisicoesFlood) {
                response.setStatus(429);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                response.getWriter().write(
                        "{\"erro\":\"Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.\"}");
                return;
            }

            bucket.requisicoes.add(agora);
        }

        chain.doFilter(request, response);

        int status = response.getStatus();
        if (status == HttpServletResponse.SC_UNAUTHORIZED || status == HttpServletResponse.SC_FORBIDDEN) {
            synchronized (bucket) {
                bucket.falhas.add(Instant.now());
            }
        }
    }

    private static final class BucketIp {
        private final LinkedList<Instant> falhas = new LinkedList<>();
        private final LinkedList<Instant> requisicoes = new LinkedList<>();
    }
}
