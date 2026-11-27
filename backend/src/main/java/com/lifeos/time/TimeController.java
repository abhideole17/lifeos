package com.lifeos.time;

import com.lifeos.common.*;
import com.lifeos.identity.CurrentUser;
import jakarta.validation.Valid;
import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/activities")
public class TimeController {
  private final TimeService service;

  public TimeController(TimeService service) {
    this.service = service;
  }

  @GetMapping
  PageResult<TimeService.View> list(
      @RequestParam LocalDate from,
      @RequestParam LocalDate to,
      @RequestParam(required = false) UUID category,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "25") int size) {
    return service.list(CurrentUser.id(), from, to, category, page, size);
  }

  @GetMapping("/active")
  TimeService.View active() {
    return service.active(CurrentUser.id()).orElse(null);
  }

  @PostMapping("/start")
  TimeService.View start(@Valid @RequestBody TimeService.Input in) {
    return service.start(CurrentUser.id(), in);
  }

  @PostMapping
  TimeService.View manual(@Valid @RequestBody TimeService.Input in) {
    return service.manual(CurrentUser.id(), null, in);
  }

  @PutMapping("/{id}")
  TimeService.View edit(@PathVariable UUID id, @Valid @RequestBody TimeService.Input in) {
    return service.manual(CurrentUser.id(), id, in);
  }

  @PostMapping("/{id}/{action}")
  TimeService.View command(@PathVariable UUID id, @PathVariable String action) {
    return service.command(CurrentUser.id(), id, action);
  }

  @DeleteMapping("/{id}")
  void delete(@PathVariable UUID id) {
    service.delete(CurrentUser.id(), id);
  }
}
