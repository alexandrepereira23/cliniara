package com.cliniara.api.integration;

import com.cliniara.api.domain.endereco.DadosEndereco;
import com.cliniara.api.domain.medico.*;
import com.cliniara.api.domain.usuario.DadosCadastroUsuario;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.exception.ConflitoException;
import com.cliniara.api.service.UsuarioService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class VinculoMedicoUsuarioConcorrenciaMySqlIT extends AbstractMySqlIntegrationTest {

    @Autowired EspecialidadeRepository especialidadeRepository;
    @Autowired MedicoRepository medicoRepository;
    @Autowired UsuarioService usuarioService;

    @Test
    @DisplayName("concorrência real no MySQL 8.0: apenas 1 de 2 cadastros simultâneos para o mesmo médico deve vincular usuário")
    void deveGarantirUnicidadeNoVinculoMedicoUsuarioSobConcorrencia() throws Exception {
        String tag = UUID.randomUUID().toString().substring(0, 6);
        var esp = especialidadeRepository.save(new EspecialidadeEntity("EspLock_" + tag));
        var endereco = new DadosEndereco("Rua Lock", "Centro", "74000000", "Goiania", "GO", "5", null);
        String crm = String.valueOf(200000 + Math.abs(tag.hashCode() % 799999));

        var medico = medicoRepository.save(new Medico(
                new DadosCadastroMedico("Dr. Lock " + tag, "lock." + tag + "@cliniara.com",
                        "62999990009", crm, esp.getId(), endereco, 30),
                esp
        ));

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger sucessos = new AtomicInteger();
        AtomicInteger conflitos = new AtomicInteger();

        Callable<Void> t1 = () -> {
            ready.countDown();
            start.await(5, TimeUnit.SECONDS);
            try {
                usuarioService.cadastrar(new DadosCadastroUsuario(
                        "med1." + tag + "@cliniara.com", "senha1234", Perfil.ROLE_MEDICO, medico.getId()));
                sucessos.incrementAndGet();
            } catch (ConflitoException ex) {
                conflitos.incrementAndGet();
            }
            return null;
        };

        Callable<Void> t2 = () -> {
            ready.countDown();
            start.await(5, TimeUnit.SECONDS);
            try {
                usuarioService.cadastrar(new DadosCadastroUsuario(
                        "med2." + tag + "@cliniara.com", "senha1234", Perfil.ROLE_MEDICO, medico.getId()));
                sucessos.incrementAndGet();
            } catch (ConflitoException ex) {
                conflitos.incrementAndGet();
            }
            return null;
        };

        List<Future<Void>> futures = List.of(pool.submit(t1), pool.submit(t2));
        assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
        start.countDown();

        for (Future<Void> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }
        pool.shutdownNow();

        assertThat(sucessos.get()).isEqualTo(1);
        assertThat(conflitos.get()).isEqualTo(1);

        var medicoAtualizado = medicoRepository.findById(medico.getId()).orElseThrow();
        assertThat(medicoAtualizado.getUsuario()).isNotNull();
        assertThat(medicoAtualizado.getUsuario().getLogin())
                .isIn("med1." + tag + "@cliniara.com", "med2." + tag + "@cliniara.com");
    }
}
