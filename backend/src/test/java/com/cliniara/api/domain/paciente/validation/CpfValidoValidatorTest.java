package com.cliniara.api.domain.paciente.validation;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CpfValidoValidatorTest {

    @Test
    @DisplayName("deve aceitar CPFs matematicamente válidos")
    void deveAceitarCpfsValidos() {
        assertThat(CpfValidoValidator.ehCpfValido("52998224725")).isTrue();
        assertThat(CpfValidoValidator.ehCpfValido("11144477735")).isTrue();
        assertThat(CpfValidoValidator.ehCpfValido("39053344705")).isTrue();
    }

    @Test
    @DisplayName("deve rejeitar CPFs com dígitos verificadores inválidos")
    void deveRejeitarDigitosVerificadoresInvalidos() {
        assertThat(CpfValidoValidator.ehCpfValido("12345678901")).isFalse();
        assertThat(CpfValidoValidator.ehCpfValido("52998224726")).isFalse();
    }

    @Test
    @DisplayName("deve rejeitar sequências repetidas de dígitos")
    void deveRejeitarSequenciasRepetidas() {
        assertThat(CpfValidoValidator.ehCpfValido("00000000000")).isFalse();
        assertThat(CpfValidoValidator.ehCpfValido("11111111111")).isFalse();
        assertThat(CpfValidoValidator.ehCpfValido("99999999999")).isFalse();
    }

    @Test
    @DisplayName("deve rejeitar valores com tamanho ou caracteres inválidos")
    void deveRejeitarFormatoInvalido() {
        assertThat(CpfValidoValidator.ehCpfValido("529.982.247-25")).isFalse();
        assertThat(CpfValidoValidator.ehCpfValido("12345")).isFalse();
        assertThat(CpfValidoValidator.ehCpfValido(null)).isFalse();
    }
}
