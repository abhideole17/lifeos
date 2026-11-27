package com.lifeos.finance;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccountRepository extends JpaRepository<Account, UUID> {
  Optional<Account> findByIdAndUserId(UUID id, UUID userId);

  List<Account> findAllByUserId(UUID userId);
}
