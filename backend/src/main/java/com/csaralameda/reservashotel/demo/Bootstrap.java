package com.csaralameda.reservashotel.demo;

import com.csaralameda.reservashotel.auth.*;
import com.csaralameda.reservashotel.config.AppProperties;
import com.csaralameda.reservashotel.property.PropertyRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.util.Base64;

/** First start: creates the administrator and, if asked, a hotel full of sample data. */
@Slf4j
@Component
@RequiredArgsConstructor
public class Bootstrap implements ApplicationRunner {

    private final UserRepository users;
    private final PropertyRepository properties;
    private final AuthService auth;
    private final DemoData demo;
    private final AppProperties props;

    @Override
    public void run(ApplicationArguments args) {
        if (users.count() == 0) {
            String password = props.adminPassword();
            if (password == null || password.isBlank()) {
                byte[] raw = new byte[12];
                new SecureRandom().nextBytes(raw);
                password = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
                log.warn("Created administrator {} with password {} (change it after signing in)", props.adminEmail(), password);
            }
            User admin = new User();
            admin.setEmail(AuthService.normalize(props.adminEmail()));
            admin.setFullName("Administrator");
            admin.setRole(Role.ADMIN);
            auth.setPassword(admin, password);
        }
        if (props.demoData() && properties.count() == 0) {
            demo.load();
        }
    }
}
