package com.csaralameda.reservashotel.auth;

import com.csaralameda.reservashotel.auth.AuthController.UserView;
import com.csaralameda.reservashotel.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/users")
@PreAuthorize(Access.ADMIN)
@RequiredArgsConstructor
public class UserController {

    public record UserRequest(
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Size(max = 120) String fullName,
            @NotNull Role role,
            boolean active,
            @NotNull Set<Long> propertyIds,
            @Size(min = 10, max = 72) String password) {
    }

    private final UserRepository users;
    private final AuthService auth;

    @GetMapping
    public List<UserView> list() {
        return users.findAllByOrderByFullName().stream().map(UserView::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UserView create(@Valid @RequestBody UserRequest body) {
        if (body.password() == null) {
            throw ApiException.badRequest("password_required", "A new user needs a password");
        }
        User user = new User();
        apply(user, body);
        auth.setPassword(user, body.password());
        return UserView.of(user);
    }

    @PutMapping("/{id}")
    @Transactional
    public UserView update(@PathVariable Long id, @Valid @RequestBody UserRequest body) {
        User user = users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
        boolean losesAdmin = user.getRole() == Role.ADMIN && user.isActive() && (body.role() != Role.ADMIN || !body.active());
        if (losesAdmin && users.countByRoleAndActiveTrue(Role.ADMIN) <= 1) {
            throw ApiException.conflict("last_admin", "There must be at least one active administrator");
        }
        apply(user, body);
        if (body.password() != null) {
            auth.setPassword(user, body.password());
        } else if (!body.active()) {
            auth.revoke(user);
        }
        return UserView.of(users.save(user));
    }

    private static void apply(User user, UserRequest body) {
        user.setEmail(AuthService.normalize(body.email()));
        user.setFullName(body.fullName().trim());
        user.setRole(body.role());
        user.setActive(body.active());
        user.setPropertyIds(new HashSet<>(body.propertyIds()));
    }
}
