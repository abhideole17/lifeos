package com.lifeos.config;

import io.swagger.v3.oas.models.*;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.*;

@Configuration
public class OpenApiConfig {
  public OpenApiConfig() {
    org.springdoc.core.utils.SpringDocUtils.getConfig()
        .replaceWithSchema(
            java.math.BigDecimal.class,
            new io.swagger.v3.oas.models.media.StringSchema()
                .pattern("^-?[0-9]+(\\.[0-9]+)?$")
                .example("250.25"));
  }

  @Bean
  OpenAPI api() {
    return new OpenAPI()
        .servers(
            java.util.List.of(
                new io.swagger.v3.oas.models.servers.Server()
                    .url("/")
                    .description("Same-origin API")))
        .info(
            new Info()
                .title("LIFEOS API")
                .version("1.0.0")
                .description(
                    "All resources are scoped to the authenticated cookie. Obtain /api/auth/csrf"
                        + " before mutations and send X-XSRF-TOKEN. Monetary amounts are decimal"
                        + " strings. Date ranges are inclusive."));
  }
}
