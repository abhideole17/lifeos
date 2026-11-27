package com.lifeos.finance;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransactionRepository extends JpaRepository<Transaction, UUID> {
  Optional<Transaction> findByUserIdAndRequestKey(UUID userId, UUID requestKey);

  Optional<Transaction> findByIdAndUserId(UUID id, UUID userId);

  List<Transaction> findAllByUserId(UUID userId);
}
