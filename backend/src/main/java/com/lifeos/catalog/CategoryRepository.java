package com.lifeos.catalog;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, UUID> {
  Optional<Category> findByIdAndUserId(UUID id, UUID userId);

  List<Category> findAllByUserId(UUID userId);
}
