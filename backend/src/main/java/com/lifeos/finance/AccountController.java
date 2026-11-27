package com.lifeos.finance;

import com.lifeos.identity.CurrentUser;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/accounts")
public class AccountController {
  private final AccountService service;

  public AccountController(AccountService service) {
    this.service = service;
  }

  @GetMapping
  List<AccountService.View> list() {
    return service.list(CurrentUser.id());
  }

  @PostMapping
  AccountService.View create(@Valid @RequestBody AccountService.Input in) {
    return service.save(CurrentUser.id(), null, in);
  }

  @PutMapping("/{id}")
  AccountService.View edit(@PathVariable UUID id, @Valid @RequestBody AccountService.Input in) {
    return service.save(CurrentUser.id(), id, in);
  }

  @DeleteMapping("/{id}")
  void delete(@PathVariable UUID id) {
    service.delete(CurrentUser.id(), id);
  }
}
