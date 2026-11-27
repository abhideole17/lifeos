package com.lifeos.identity;

import com.lifeos.catalog.CatalogService;
import com.lifeos.common.*;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
  private final UserRepository users;
  private final PasswordEncoder passwords;
  private final CatalogService catalog;
  private final String dummy;

  public AuthService(UserRepository users, PasswordEncoder passwords, CatalogService catalog) {
    this.users = users;
    this.passwords = passwords;
    this.catalog = catalog;
    dummy = passwords.encode(UUID.randomUUID().toString());
  }

  public record Register(
      @NotBlank @Size(max = 80) String name,
      @Email @NotBlank @Size(max = 254) String email,
      @NotBlank @Size(min = 12, max = 72) String password) {}

  public record Login(
      @Email @NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 72) String password) {}

  public record View(
      UUID id, String name, String email, String timezone, String currency, String theme) {
    public static View of(User u) {
      return new View(u.id, u.name, u.email, u.timezone, u.currency, u.theme);
    }
  }

  @Transactional
  public User register(Register in) {
    if (in.password().getBytes(StandardCharsets.UTF_8).length > 72)
      throw ApiException.bad("Password must be at most 72 UTF-8 bytes");
    String email = normalize(in.email());
    if (users.findByEmail(email).isPresent())
      throw ApiException.conflict("Unable to register with these details");
    User u =
        users.saveAndFlush(
            new User(UUID.randomUUID(), email, passwords.encode(in.password()), in.name().strip()));
    catalog.seed(u.id);
    return u;
  }

  public User login(Login in) {
    var found = users.findByEmail(normalize(in.email()));
    boolean matches =
        passwords.matches(in.password(), found.map(u -> u.passwordHash).orElse(dummy));
    if (found.isEmpty() || !matches)
      throw new ApiException(
          org.springframework.http.HttpStatus.UNAUTHORIZED, "Email or password is incorrect");
    return found.get();
  }

  public User require(UUID user) {
    return users.findById(user).orElseThrow(ApiException::missing);
  }

  public void verify(User user, String password) {
    if (!passwords.matches(password, user.passwordHash))
      throw ApiException.bad("Password is incorrect");
  }

  private String normalize(String email) {
    return email.strip().toLowerCase(Locale.ROOT);
  }
}
