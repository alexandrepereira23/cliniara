ALTER TABLE pacientes
    ADD COLUMN data_nascimento DATE NULL;

ALTER TABLE prontuarios
    MODIFY COLUMN anamnese TEXT NULL,
    MODIFY COLUMN diagnostico VARCHAR(500) NULL,
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'FINALIZADO',
    ADD COLUMN finalizado_em DATETIME NULL;

UPDATE prontuarios
SET finalizado_em = data_registro
WHERE status = 'FINALIZADO'
  AND finalizado_em IS NULL;

CREATE TABLE prontuario_adendos (
    id            BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    prontuario_id BIGINT NOT NULL,
    medico_id     BIGINT NOT NULL,
    conteudo      TEXT NOT NULL,
    criado_em     DATETIME NOT NULL,
    CONSTRAINT fk_prontuario_adendos_prontuario FOREIGN KEY (prontuario_id) REFERENCES prontuarios(id),
    CONSTRAINT fk_prontuario_adendos_medico     FOREIGN KEY (medico_id)     REFERENCES medicos(id),
    INDEX idx_prontuario_adendos_prontuario_criado (prontuario_id, criado_em)
);

CREATE TABLE alergias_paciente (
    id            BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    paciente_id   BIGINT NOT NULL,
    medico_id     BIGINT NOT NULL,
    tipo          VARCHAR(30) NOT NULL,
    substancia    VARCHAR(150) NOT NULL,
    gravidade     VARCHAR(20) NOT NULL,
    observacoes   VARCHAR(500) NULL,
    ativo         TINYINT(1) NOT NULL DEFAULT 1,
    criado_em     DATETIME NOT NULL,
    atualizado_em DATETIME NOT NULL,
    CONSTRAINT fk_alergias_paciente_paciente FOREIGN KEY (paciente_id) REFERENCES pacientes(id),
    CONSTRAINT fk_alergias_paciente_medico   FOREIGN KEY (medico_id)   REFERENCES medicos(id),
    INDEX idx_alergias_paciente_ativo_gravidade (paciente_id, ativo, gravidade)
);
