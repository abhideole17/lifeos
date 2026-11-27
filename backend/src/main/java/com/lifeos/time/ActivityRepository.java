package com.lifeos.time;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActivityRepository extends JpaRepository<Activity, UUID> {
  Optional<Activity> findByIdAndUserId(UUID id, UUID userId);

  List<Activity> findAllByUserId(UUID userId);
}
