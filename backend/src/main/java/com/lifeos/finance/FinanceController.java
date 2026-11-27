package com.lifeos.finance;

import com.lifeos.common.*;
import com.lifeos.identity.CurrentUser;
import jakarta.validation.Valid;
import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transactions")
public class FinanceController {
  private final FinanceService service;

  public FinanceController(FinanceService service) {
    this.service = service;
  }

  @GetMapping
  PageResult<FinanceService.View> list(
      @RequestParam LocalDate from,
      @RequestParam LocalDate to,
      @RequestParam(required = false) String type,
      @RequestParam(required = false) UUID category,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "25") int size,
      @RequestParam(defaultValue = "newest") String sort) {
    return service.list(CurrentUser.id(), from, to, type, category, q, page, size, sort);
  }

  @PostMapping
  FinanceService.View create(@Valid @RequestBody FinanceService.Input in) {
    return service.save(CurrentUser.id(), null, in);
  }

  @PutMapping("/{id}")
  FinanceService.View update(@PathVariable UUID id, @Valid @RequestBody FinanceService.Input in) {
    return service.save(CurrentUser.id(), id, in);
  }

  @DeleteMapping("/{id}")
  void delete(@PathVariable UUID id) {
    service.delete(CurrentUser.id(), id);
  }
}
