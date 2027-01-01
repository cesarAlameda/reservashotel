package com.csaralameda.reservashotel.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties("app")
public record AppProperties(
        String jwtSecret,
        int accessTokenMinutes,
        int refreshTokenDays,
        String adminEmail,
        String adminPassword,
        boolean demoData,
        String publicUrl,
        boolean mailEnabled,
        String mailFrom,
        List<String> corsOrigins) {
}
