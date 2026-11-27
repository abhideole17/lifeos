package com.lifeos.planning;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BudgetRepository extends JpaRepository<Budget, UUID> {
  Optional<Budget> findByIdAndUserId(UUID id, UUID userId);

  List<Budget> findAllByUserId(UUID userId);
}
