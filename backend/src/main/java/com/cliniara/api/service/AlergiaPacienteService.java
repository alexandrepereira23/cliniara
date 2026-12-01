package com.cliniara.api.service;

import com.cliniara.api.domain.alergia.*;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.paciente.Paciente;
import com.cliniara.api.domain.paciente.PacienteRepository;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class AlergiaPacienteService {

    private final AlergiaPacienteRepository alergiaRepository;
    private final PacienteRepository pacienteRepository;
    private final MedicoRepository medicoRepository;

    public AlergiaPacienteService(AlergiaPacienteRepository alergiaRepository,
                                  PacienteRepository pacienteRepository,
                                  MedicoRepository medicoRepository) {
        this.alergiaRepository = alergiaRepository;
        this.pacienteRepository = pacienteRepository;
        this.medicoRepository = medicoRepository;
    }

    @Transactional(readOnly = true)
    public List<DadosDetalhamentoAlergiaPaciente> listarPorPaciente(Long pacienteId, Usuario usuario) {
        validarAcessoLeituraPaciente(pacienteId, usuario);
        return alergiaRepository.findAllAtivasByPacienteIdOrdenadas(pacienteId)
                .stream()
                .map(DadosDetalhamentoAlergiaPaciente::new)
                .toList();
    }

    @Transactional
    public DadosDetalhamentoAlergiaPaciente registrar(Long pacienteId, DadosCadastroAlergiaPaciente dados, Usuario usuario) {
        var medico = medicoRepository.findByUsuario(usuario)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));

        Paciente paciente = pacienteRepository.findAtivoVinculadoAoMedico(pacienteId, usuario.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso negado a este paciente"));

        var alergia = new AlergiaPaciente(paciente, medico, dados);
        alergiaRepository.save(alergia);
        return new DadosDetalhamentoAlergiaPaciente(alergia);
    }

    @Transactional
    public void inativar(Long pacienteId, Long alergiaId, Usuario usuario) {
        medicoRepository.findByUsuario(usuario)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));

        pacienteRepository.findAtivoVinculadoAoMedico(pacienteId, usuario.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso negado a este paciente"));

        var alergia = alergiaRepository.findByIdAndPacienteIdAndAtivoTrue(alergiaId, pacienteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alergia não encontrada"));

        alergia.inativar();
        alergiaRepository.save(alergia);
    }

    private void validarAcessoLeituraPaciente(Long pacienteId, Usuario usuario) {
        if (usuario.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            pacienteRepository.findAtivoVinculadoAoMedico(pacienteId, usuario.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso negado a este paciente"));
            return;
        }
        if (!pacienteRepository.existsById(pacienteId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Paciente não encontrado");
        }
    }
}
