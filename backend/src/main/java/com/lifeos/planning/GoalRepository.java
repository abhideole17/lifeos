package com.lifeos.planning;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GoalRepository extends JpaRepository<Goal, UUID> {
  Optional<Goal> findByIdAndUserId(UUID id, UUID userId);

  List<Goal> findAllByUserId(UUID userId);
}
