package com.cliniara.api.service;

import com.cliniara.api.domain.agenda.*;
import com.cliniara.api.domain.consulta.ConsultaRepository;
import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import com.cliniara.api.exception.ConflitoException;
import com.cliniara.api.exception.ValidacaoException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BloqueioAgendaServiceTest {

    @Mock BloqueioAgendaRepository bloqueioRepository;
    @Mock MedicoRepository medicoRepository;
    @Mock ConsultaRepository consultaRepository;

    @InjectMocks BloqueioAgendaService service;

    private Usuario recepcao() {
        return new Usuario(1L, "func@cliniara.com", "senha", Perfil.ROLE_FUNCIONARIO, null);
    }

    private Usuario usuarioMedico() {
        return new Usuario(2L, "med@cliniara.com", "senha", Perfil.ROLE_MEDICO, null);
    }

    private Medico medicoAtivo(long id) {
        var m = mock(Medico.class);
        when(m.getId()).thenReturn(id);
        when(m.getNome()).thenReturn("Dr. Carlos");
        when(m.isAtivo()).thenReturn(true);
        return m;
    }

    @Test
    @DisplayName("deve retornar 409 Conflict ao tentar criar bloqueio com consultas ativas no período")
    void deveRetornar409QuandoExistemConsultasAtivasNoIntervalo() {
        var medico = medicoAtivo(10L);
        var inicio = LocalDateTime.now().plusDays(5).withHour(8).withMinute(0);
        var fim = inicio.plusHours(4);

        when(medicoRepository.findByIdComBloqueio(10L)).thenReturn(Optional.of(medico));
        when(consultaRepository.countConsultasPendentesNoIntervalo(10L, inicio, fim)).thenReturn(2L);

        var dados = new DadosCadastroBloqueioAgenda(10L, inicio, fim, TipoBloqueioAgenda.CONGRESSO, "Congresso de Cardiologia");

        assertThatThrownBy(() -> service.cadastrar(dados, recepcao()))
                .isInstanceOf(ConflitoException.class)
                .hasMessageContaining("2 consulta(s) ativa(s)");

        verify(bloqueioRepository, never()).save(any());
    }

    @Test
    @DisplayName("ROLE_FUNCIONARIO deve criar feriado global quando medicoId for omitido e não houver consultas")
    void deveCriarFeriadoGlobalPelaRecepcao() {
        var inicio = LocalDateTime.now().plusDays(10).withHour(7).withMinute(0);
        var fim = inicio.withHour(19);
        when(consultaRepository.countConsultasPendentesNoIntervalo(null, inicio, fim)).thenReturn(0L);

        var dados = new DadosCadastroBloqueioAgenda(null, inicio, fim, TipoBloqueioAgenda.FERIADO, "Feriado Municipal");
        var resultado = service.cadastrar(dados, recepcao());

        assertThat(resultado.global()).isTrue();
        assertThat(resultado.medicoId()).isNull();
        assertThat(resultado.tipo()).isEqualTo(TipoBloqueioAgenda.FERIADO);
        verify(bloqueioRepository).save(any(BloqueioAgenda.class));
    }

    @Test
    @DisplayName("ROLE_MEDICO não pode criar bloqueio para outro médico — deve retornar 403")
    void medicoNaoPodeCriarBloqueioParaOutroMedico() {
        var medicoLogado = mock(Medico.class);
        when(medicoLogado.getId()).thenReturn(10L);
        when(medicoLogado.isAtivo()).thenReturn(true);

        var userMed = usuarioMedico();
        when(medicoRepository.findByUsuario(userMed)).thenReturn(Optional.of(medicoLogado));

        var inicio = LocalDateTime.now().plusDays(3).withHour(9).withMinute(0);
        var dados = new DadosCadastroBloqueioAgenda(99L, inicio, inicio.plusHours(2), TipoBloqueioAgenda.AUSENCIA, "Ausência");

        assertThatThrownBy(() -> service.cadastrar(dados, userMed))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("deve rejeitar bloqueio quando início não for anterior ao fim")
    void deveRejeitarIntervaloInvalido() {
        var data = LocalDateTime.now().plusDays(3).withHour(10).withMinute(0);
        var dados = new DadosCadastroBloqueioAgenda(10L, data, data, TipoBloqueioAgenda.OUTROS, "Inválido");

        assertThatThrownBy(() -> service.cadastrar(dados, recepcao()))
                .isInstanceOf(ValidacaoException.class);
    }

    @Test
    @DisplayName("ROLE_MEDICO não pode remover feriado global da clínica — deve retornar 403")
    void medicoNaoPodeRemoverFeriadoGlobal() {
        var userMed = usuarioMedico();
        var medicoLogado = mock(Medico.class);
        var bloqueioGlobal = new BloqueioAgenda(null, LocalDateTime.now().plusDays(5), LocalDateTime.now().plusDays(6),
                TipoBloqueioAgenda.FERIADO, "Recesso");

        when(bloqueioRepository.findById(5L)).thenReturn(Optional.of(bloqueioGlobal));
        when(medicoRepository.findByUsuario(userMed)).thenReturn(Optional.of(medicoLogado));

        assertThatThrownBy(() -> service.remover(5L, userMed))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }
}
