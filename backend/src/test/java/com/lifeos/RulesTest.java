package com.lifeos;

import static org.assertj.core.api.Assertions.*;

import com.lifeos.common.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class RulesTest {
  @Test
  void decimalArithmeticIsExact() {
    assertThat(Rules.money(new BigDecimal("0.10")).add(Rules.money(new BigDecimal("0.20"))))
        .isEqualByComparingTo("0.30");
  }

  @Test
  void rejectsInvalidAmounts() {
    for (String n : new String[] {"0", "-1", "1.001", "10000000000000000000"})
      assertThatThrownBy(() -> Rules.money(new BigDecimal(n))).isInstanceOf(ApiException.class);
  }

  @Test
  void validatesCurrenciesAndZones() {
    assertThat(Rules.currency("inr")).isEqualTo("INR");
    assertThatThrownBy(() -> Rules.zone("Nonsense/Zone")).isInstanceOf(ApiException.class);
    assertThatThrownBy(() -> Rules.currency("ABC")).isInstanceOf(ApiException.class);
  }

  @Test
  void dateRangeMustBeOrderedAndBounded() {
    assertThatThrownBy(() -> Rules.dates(LocalDate.of(2026, 1, 2), LocalDate.of(2026, 1, 1)))
        .isInstanceOf(ApiException.class);
    assertThatThrownBy(() -> Rules.dates(LocalDate.of(2020, 1, 1), LocalDate.of(2026, 1, 1)))
        .isInstanceOf(ApiException.class);
  }
}
