package com.lifeos.finance;

import com.lifeos.identity.CurrentUser;
import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transactions/csv")
public class CsvController {
  private final CsvService csv;

  public CsvController(CsvService csv) {
    this.csv = csv;
  }

  @GetMapping
  ResponseEntity<String> export(@RequestParam LocalDate from, @RequestParam LocalDate to) {
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=lifeos-transactions.csv")
        .body(csv.export(CurrentUser.id(), from, to));
  }

  @PostMapping(consumes = "text/csv")
  Map<String, Integer> importCsv(@RequestBody String content) {
    return Map.of("processed", csv.importCsv(CurrentUser.id(), content));
  }
}
