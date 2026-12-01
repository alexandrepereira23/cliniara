package com.cliniara.api.domain.paciente.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class CpfValidoValidator implements ConstraintValidator<CpfValido, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true; // @NotBlank trata obrigatoriedade
        }
        return ehCpfValido(value);
    }

    public static boolean ehCpfValido(String cpf) {
        if (cpf == null || !cpf.matches("\\d{11}")) {
            return false;
        }
        // Rejeita sequências repetidas (00000000000..99999999999)
        if (cpf.chars().distinct().count() == 1) {
            return false;
        }

        int d1 = calcularDigito(cpf, 9, 10);
        int d2 = calcularDigito(cpf, 10, 11);

        return (cpf.charAt(9) - '0') == d1 && (cpf.charAt(10) - '0') == d2;
    }

    private static int calcularDigito(String cpf, int tamanho, int pesoInicial) {
        int soma = 0;
        for (int i = 0; i < tamanho; i++) {
            soma += (cpf.charAt(i) - '0') * (pesoInicial - i);
        }
        int resto = (soma * 10) % 11;
        return resto == 10 ? 0 : resto;
    }
}
