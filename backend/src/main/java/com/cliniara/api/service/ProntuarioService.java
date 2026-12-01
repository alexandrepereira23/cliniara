package com.cliniara.api.service;

import com.cliniara.api.domain.consulta.ConsultaRepository;
import com.cliniara.api.domain.medico.MedicoRepository;
import com.cliniara.api.domain.prontuario.*;
import com.cliniara.api.domain.usuario.Perfil;
import com.cliniara.api.domain.usuario.Usuario;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@Service
public class ProntuarioService {

    private final ProntuarioRepository prontuarioRepository;
    private final ConsultaRepository consultaRepository;
    private final MedicoRepository medicoRepository;
    private final ProntuarioAdendoRepository adendoRepository;

    @Autowired
    public ProntuarioService(ProntuarioRepository prontuarioRepository,
                             ConsultaRepository consultaRepository,
                             MedicoRepository medicoRepository,
                             ProntuarioAdendoRepository adendoRepository) {
        this.prontuarioRepository = prontuarioRepository;
        this.consultaRepository = consultaRepository;
        this.medicoRepository = medicoRepository;
        this.adendoRepository = adendoRepository;
    }

    @Transactional
    public DadosDetalhamentoProntuario criar(DadosCadastroProntuario dados, Usuario usuarioLogado) {
        var consulta = consultaRepository.findById(dados.consultaId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Consulta não encontrada"));

        if (!consulta.isAtivo() || consulta.getStatus() == null || !consulta.getStatus().permiteProntuario()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "O prontuário só pode ser registrado para consultas em atendimento ou concluídas"
            );
        }

        if (prontuarioRepository.existsByConsultaId(dados.consultaId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe um prontuário para esta consulta");
        }

        var medicoLogado = medicoRepository.findByUsuario(usuarioLogado)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));

        if (!Objects.equals(consulta.getMedico().getId(), medicoLogado.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas o médico que realizou a consulta pode criar o prontuário");
        }

        boolean rascunho = Boolean.TRUE.equals(dados.rascunho());
        if (!rascunho) {
            validarCamposObrigatoriosParaFinalizacao(dados.anamnese(), dados.diagnostico());
        }

        var prontuario = new Prontuario(
                consulta,
                consulta.getMedico(),
                consulta.getPaciente(),
                dados.anamnese(),
                dados.diagnostico(),
                dados.cid10(),
                dados.observacoes(),
                rascunho
        );

        prontuarioRepository.save(prontuario);
        return new DadosDetalhamentoProntuario(prontuario, List.of());
    }

    @Transactional
    public DadosDetalhamentoProntuario atualizar(DadosAtualizacaoProntuario dados, Usuario usuarioLogado) {
        var prontuario = prontuarioRepository.findById(dados.id())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prontuário não encontrado"));

        if (!prontuario.isAtivo()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Prontuário não encontrado");
        }

        var medicoLogado = medicoRepository.findByUsuario(usuarioLogado)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));

        if (!Objects.equals(prontuario.getMedico().getId(), medicoLogado.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas o médico responsável pode editar o prontuário");
        }

        if (!prontuario.podeEditar()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Prontuário não pode ser editado após 24 horas do registro");
        }

        prontuario.atualizar(dados);
        if (!prontuario.isRascunho()) {
            validarCamposObrigatoriosParaFinalizacao(prontuario.getAnamnese(), prontuario.getDiagnostico());
        }

        return detalharComAdendos(prontuario);
    }

    @Transactional
    public DadosDetalhamentoProntuario finalizar(Long id, Usuario usuarioLogado) {
        var prontuario = prontuarioRepository.findById(id)
                .filter(Prontuario::isAtivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prontuário não encontrado"));

        var medicoLogado = medicoRepository.findByUsuario(usuarioLogado)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));

        if (!Objects.equals(prontuario.getMedico().getId(), medicoLogado.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas o médico responsável pode finalizar o prontuário");
        }

        if (!prontuario.isRascunho()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Prontuário já está finalizado");
        }

        validarCamposObrigatoriosParaFinalizacao(prontuario.getAnamnese(), prontuario.getDiagnostico());
        prontuario.finalizar();
        prontuarioRepository.save(prontuario);
        return detalharComAdendos(prontuario);
    }

    @Transactional
    public DadosDetalhamentoProntuario adicionarAdendo(Long id, DadosCadastroAdendoProntuario dados, Usuario usuarioLogado) {
        var prontuario = prontuarioRepository.findById(id)
                .filter(Prontuario::isAtivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prontuário não encontrado"));

        var medicoLogado = medicoRepository.findByUsuario(usuarioLogado)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));

        if (!Objects.equals(prontuario.getMedico().getId(), medicoLogado.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas o médico responsável pode adicionar adendos ao prontuário");
        }

        if (prontuario.isRascunho()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Adendos só podem ser adicionados a prontuários finalizados. Edite diretamente o rascunho."
            );
        }

        var adendo = new ProntuarioAdendo(prontuario, medicoLogado, dados.conteudo());
        adendoRepository.save(adendo);
        return detalharComAdendos(prontuario);
    }

    @Transactional(readOnly = true)
    public Page<DadosListagemProntuario> listar(Pageable pageable, Usuario usuarioLogado) {
        return listar(pageable, usuarioLogado, null);
    }

    @Transactional(readOnly = true)
    public Page<DadosListagemProntuario> listar(Pageable pageable, Usuario usuarioLogado, String q) {
        String termo = BuscaUtil.paraLikeContendo(q);
        if (usuarioLogado.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medico = medicoRepository.findByUsuario(usuarioLogado)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));
            if (termo == null) {
                return prontuarioRepository.findAllByAtivoTrueAndMedicoId(medico.getId(), pageable)
                        .map(DadosListagemProntuario::new);
            }
            return prontuarioRepository.findAllAtivosByMedicoIdComBusca(medico.getId(), termo, pageable)
                    .map(DadosListagemProntuario::new);
        }
        if (termo == null) {
            return prontuarioRepository.findAllByAtivoTrue(pageable).map(DadosListagemProntuario::new);
        }
        return prontuarioRepository.findAllAtivosComBusca(termo, pageable).map(DadosListagemProntuario::new);
    }

    @Transactional(readOnly = true)
    public DadosDetalhamentoProntuario detalhar(Long id, Usuario usuarioLogado) {
        var prontuario = prontuarioRepository.findById(id)
                .filter(Prontuario::isAtivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prontuário não encontrado"));

        validarPermissaoLeitura(prontuario, usuarioLogado);
        return detalharComAdendos(prontuario);
    }

    @Transactional(readOnly = true)
    public DadosDetalhamentoProntuario buscarPorConsulta(Long consultaId, Usuario usuarioLogado) {
        var prontuario = prontuarioRepository.findByConsultaIdAndAtivoTrue(consultaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prontuário não encontrado para esta consulta"));

        validarPermissaoLeitura(prontuario, usuarioLogado);
        return detalharComAdendos(prontuario);
    }

    @Transactional(readOnly = true)
    public Page<DadosListagemProntuario> listarPorPaciente(Long pacienteId, Pageable pageable, Usuario usuarioLogado) {
        if (usuarioLogado.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medico = medicoRepository.findByUsuario(usuarioLogado)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));
            return prontuarioRepository.findAllByAtivoTrueAndMedicoIdAndPacienteId(medico.getId(), pacienteId, pageable)
                    .map(DadosListagemProntuario::new);
        }
        return prontuarioRepository.findAllByAtivoTrueAndPacienteId(pacienteId, pageable)
                .map(DadosListagemProntuario::new);
    }

    @Transactional
    public void inativar(Long id) {
        var prontuario = prontuarioRepository.findById(id)
                .filter(Prontuario::isAtivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prontuário não encontrado"));
        prontuario.inativar();
    }

    private void validarPermissaoLeitura(Prontuario prontuario, Usuario usuarioLogado) {
        if (usuarioLogado.getAuthorities().contains(Perfil.ROLE_MEDICO)) {
            var medico = medicoRepository.findByUsuario(usuarioLogado)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário não possui cadastro de médico"));
            if (!Objects.equals(prontuario.getMedico().getId(), medico.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso negado a este prontuário");
            }
        }
    }

    private void validarCamposObrigatoriosParaFinalizacao(String anamnese, String diagnostico) {
        if (anamnese == null || anamnese.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Anamnese é obrigatória para finalizar o prontuário");
        }
        if (diagnostico == null || diagnostico.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Diagnóstico é obrigatório para finalizar o prontuário");
        }
    }

    private DadosDetalhamentoProntuario detalharComAdendos(Prontuario prontuario) {
        List<DadosAdendoProntuario> adendos = adendoRepository.findAllByProntuarioIdOrdenados(prontuario.getId())
                .stream()
                .map(DadosAdendoProntuario::new)
                .toList();
        return new DadosDetalhamentoProntuario(prontuario, adendos);
    }
}
