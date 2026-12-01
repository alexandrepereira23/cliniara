package com.cliniara.api.integration;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.MySQLContainer;

@SpringBootTest
public abstract class AbstractMySqlIntegrationTest {

    protected static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0")
            .withDatabaseName("cliniara_it")
            .withUsername("root")
            .withPassword("root");

    static {
        MYSQL.start();
    }

    @DynamicPropertySource
    static void configureMySqlDatasource(DynamicPropertyRegistry registry) {
        String baseUrl = MYSQL.getJdbcUrl();
        String jdbcUrl = baseUrl.contains("?")
                ? baseUrl + "&tinyInt1isBit=false"
                : baseUrl + "?tinyInt1isBit=false";

        registry.add("spring.datasource.url", () -> jdbcUrl);
        registry.add("spring.datasource.driver-class-name", () -> "com.mysql.cj.jdbc.Driver");
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.MySQLDialect");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.jpa.properties.hibernate.type.preferred_boolean_jdbc_type", () -> "TINYINT");
        registry.add("spring.flyway.enabled", () -> "true");
    }
}
