package com.lifeos.analytics;

import com.lifeos.identity.CurrentUser;
import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {
  private final AnalyticsService service;

  public AnalyticsController(AnalyticsService service) {
    this.service = service;
  }

  @GetMapping
  Map<String, Object> summary(
      @RequestParam LocalDate from,
      @RequestParam LocalDate to,
      @RequestParam(required = false) String currency) {
    return service.summary(CurrentUser.id(), from, to, currency);
  }
}
