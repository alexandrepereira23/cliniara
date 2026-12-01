package com.cliniara.api.service;

import com.cliniara.api.domain.alergia.*;
import com.cliniara.api.domain.medico.Medico;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.paciente.Paciente;
import com.cliniara.api.domain.paciente.PacienteRepository;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AlergiaPacienteServiceTest {

    @Mock AlergiaPacienteRepository alergiaRepository;
    @Mock PacienteRepository pacienteRepository;
    @Mock MedicoRepository medicoRepository;

    @InjectMocks AlergiaPacienteService service;

    private Usuario medicoUser() {
        return new Usuario(10L, "med@cliniara.com", "senha", Perfil.ROLE_MEDICO, null);
    }

    private Medico medicoMock() {
        var m = mock(Medico.class);
        when(m.getId()).thenReturn(2L);
        when(m.getNome()).thenReturn("Dr. Carlos");
        return m;
    }

    private Paciente pacienteMock() {
        var p = mock(Paciente.class);
        when(p.getId()).thenReturn(5L);
        return p;
    }

    @Test
    @DisplayName("médico vinculado deve listar alergias ativas do paciente")
    void deveListarAlergiasQuandoMedicoVinculado() {
        var user = medicoUser();
        var pac = pacienteMock();
        var med = medicoMock();
        var alergia = new AlergiaPaciente(pac, med, new DadosCadastroAlergiaPaciente(
                TipoAlergia.MEDICAMENTO, "Dipirona", GravidadeAlergia.GRAVE, "Anafilaxia"));

        when(pacienteRepository.findAtivoVinculadoAoMedico(5L, 10L)).thenReturn(Optional.of(pac));
        when(alergiaRepository.findAllAtivasByPacienteIdOrdenadas(5L)).thenReturn(List.of(alergia));

        var lista = service.listarPorPaciente(5L, user);

        assertThat(lista).hasSize(1);
        assertThat(lista.get(0).substancia()).isEqualTo("Dipirona");
        assertThat(lista.get(0).gravidade()).isEqualTo(GravidadeAlergia.GRAVE);
    }

    @Test
    @DisplayName("médico não vinculado ao paciente deve receber 403 ao consultar alergias")
    void deveLancar403ParaMedicoNaoVinculado() {
        var user = medicoUser();
        when(pacienteRepository.findAtivoVinculadoAoMedico(99L, 10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.listarPorPaciente(99L, user))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("médico vinculado deve registrar alergia com sucesso")
    void deveRegistrarAlergiaComSucesso() {
        var user = medicoUser();
        var pac = pacienteMock();
        var med = medicoMock();
        var dados = new DadosCadastroAlergiaPaciente(
                TipoAlergia.MEDICAMENTO, "Penicilina", GravidadeAlergia.MODERADA, "Urticária");

        when(medicoRepository.findByUsuario(user)).thenReturn(Optional.of(med));
        when(pacienteRepository.findAtivoVinculadoAoMedico(5L, 10L)).thenReturn(Optional.of(pac));
        when(alergiaRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        var salvo = service.registrar(5L, dados, user);

        assertThat(salvo.substancia()).isEqualTo("Penicilina");
        assertThat(salvo.tipo()).isEqualTo(TipoAlergia.MEDICAMENTO);
        verify(alergiaRepository).save(any(AlergiaPaciente.class));
    }

    @Test
    @DisplayName("médico vinculado deve inativar alergia logicamente")
    void deveInativarAlergiaLogicamente() {
        var user = medicoUser();
        var pac = mock(Paciente.class);
        var med = mock(Medico.class);
        var alergia = new AlergiaPaciente(pac, med, new DadosCadastroAlergiaPaciente(
                TipoAlergia.ALIMENTO, "Amendoim", GravidadeAlergia.GRAVE, null));

        when(medicoRepository.findByUsuario(user)).thenReturn(Optional.of(med));
        when(pacienteRepository.findAtivoVinculadoAoMedico(5L, 10L)).thenReturn(Optional.of(pac));
        when(alergiaRepository.findByIdAndPacienteIdAndAtivoTrue(7L, 5L)).thenReturn(Optional.of(alergia));

        service.inativar(5L, 7L, user);

        assertThat(alergia.isAtivo()).isFalse();
        verify(alergiaRepository).save(alergia);
    }
}
