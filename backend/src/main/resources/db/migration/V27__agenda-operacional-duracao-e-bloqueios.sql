ALTER TABLE medicos
    ADD COLUMN duracao_consulta_minutos INT NOT NULL DEFAULT 30;

ALTER TABLE consultas
    ADD COLUMN duracao_minutos INT NOT NULL DEFAULT 30,
    ADD COLUMN data_hora_fim DATETIME NULL;

UPDATE consultas
SET data_hora_fim = DATE_ADD(data_hora, INTERVAL duracao_minutos MINUTE)
WHERE data_hora_fim IS NULL;

ALTER TABLE consultas
    MODIFY COLUMN data_hora_fim DATETIME NOT NULL,
    ADD INDEX idx_consultas_medico_intervalo (medico_id, ativo, data_hora, data_hora_fim),
    ADD INDEX idx_consultas_paciente_intervalo (paciente_id, ativo, data_hora, data_hora_fim);

CREATE TABLE bloqueios_agenda (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    medico_id BIGINT NULL,
    inicio DATETIME NOT NULL,
    fim DATETIME NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    criado_em DATETIME NOT NULL,
    atualizado_em DATETIME NOT NULL,
    CONSTRAINT fk_bloqueios_agenda_medico FOREIGN KEY (medico_id) REFERENCES medicos(id),
    INDEX idx_bloqueios_medico_ativo_intervalo (medico_id, ativo, inicio, fim),
    INDEX idx_bloqueios_global_ativo_intervalo (ativo, inicio, fim)
);
