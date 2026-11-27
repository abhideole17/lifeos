package com.lifeos.config;

import java.math.BigDecimal;
import org.springframework.context.annotation.*;
import tools.jackson.databind.module.SimpleModule;
import tools.jackson.databind.ser.std.ToStringSerializer;

/** Decimal strings survive JavaScript's JSON boundary without losing cents or large integers. */
@Configuration
public class DecimalJsonConfig {
  @Bean
  SimpleModule exactDecimals() {
    var module = new SimpleModule("exact-decimals");
    module.addSerializer(BigDecimal.class, ToStringSerializer.instance);
    return module;
  }
}
