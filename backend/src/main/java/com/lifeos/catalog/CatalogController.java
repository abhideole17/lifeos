package com.lifeos.catalog;

import com.lifeos.identity.CurrentUser;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/categories")
public class CatalogController {
  private final CatalogService service;

  public CatalogController(CatalogService service) {
    this.service = service;
  }

  @GetMapping
  List<CatalogService.View> list() {
    return service.list(CurrentUser.id());
  }

  @PostMapping
  CatalogService.View create(@Valid @RequestBody CatalogService.Input input) {
    return service.create(CurrentUser.id(), input);
  }
}
