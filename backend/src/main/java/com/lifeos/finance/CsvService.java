package com.lifeos.finance;

import com.lifeos.common.*;
import jakarta.validation.Validator;
import java.io.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.apache.commons.csv.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CsvService {
  private final FinanceService finance;
  private final Validator validator;

  public CsvService(FinanceService finance, Validator validator) {
    this.finance = finance;
    this.validator = validator;
  }

  public static final String[] HEADERS = {
    "type",
    "amount",
    "accountId",
    "destinationId",
    "categoryId",
    "goalId",
    "description",
    "notes",
    "paymentMethod",
    "date",
    "requestKey"
  };
  private static final String[] EXPORT_HEADERS =
      java.util.stream.Stream.concat(
              Arrays.stream(HEADERS), java.util.stream.Stream.of("escapedFields"))
          .toArray(String[]::new);

  public String export(UUID user, LocalDate from, LocalDate to) {
    var writer = new StringWriter();
    try (var csv =
        new CSVPrinter(writer, CSVFormat.DEFAULT.builder().setHeader(EXPORT_HEADERS).get())) {
      int page = 0;
      PageResult<FinanceService.View> batch;
      do {
        batch = finance.list(user, from, to, null, null, "", page++, 100, "oldest");
        for (var t : batch.items())
          csv.printRecord(
              t.type(),
              t.amount(),
              t.accountId(),
              t.destinationId(),
              t.categoryId(),
              t.goalId(),
              safe(t.description()),
              safe(t.notes()),
              safe(t.paymentMethod()),
              t.date(),
              t.requestKey(),
              escapedFields(t));
      } while (page * 100 < batch.total());
    } catch (IOException e) {
      throw new IllegalStateException("CSV generation failed", e);
    }
    return writer.toString();
  }

  @Transactional
  public int importCsv(UUID user, String content) {
    if (content.length() > 2_000_000) throw ApiException.bad("CSV must be under 2 MB");
    var inputs = new ArrayList<FinanceService.Input>();
    try (var parser =
        CSVParser.parse(
            content,
            CSVFormat.DEFAULT
                .builder()
                .setHeader()
                .setSkipHeaderRecord(true)
                .setIgnoreEmptyLines(true)
                .get())) {
      if (!parser.getHeaderNames().containsAll(List.of(HEADERS)))
        throw ApiException.bad("CSV headers do not match. Export a file to get the format");
      for (var r : parser) {
        if (inputs.size() >= 1000) throw ApiException.bad("Import up to 1,000 rows at a time");
        var in =
            new FinanceService.Input(
                r.get("type"),
                new BigDecimal(r.get("amount")),
                UUID.fromString(r.get("accountId")),
                uuid(r.get("destinationId")),
                uuid(r.get("categoryId")),
                uuid(r.get("goalId")),
                restore(r, "description"),
                restore(r, "notes"),
                restore(r, "paymentMethod"),
                LocalDate.parse(r.get("date")),
                r.get("requestKey").isBlank()
                    ? UUID.randomUUID()
                    : UUID.fromString(r.get("requestKey")));
        if (!validator.validate(in).isEmpty())
          throw ApiException.bad("Invalid values on CSV row " + (r.getRecordNumber() + 1));
        inputs.add(in);
      }
    } catch (IOException | IllegalArgumentException e) {
      throw ApiException.bad("Invalid CSV format or values. No rows were imported");
    }
    for (var input : inputs) finance.save(user, null, input);
    return inputs.size();
  }

  private UUID uuid(String value) {
    return value.isBlank() ? null : UUID.fromString(value);
  }

  private boolean formula(String value) {
    if (value == null || value.isEmpty()) return false;
    String stripped = value.stripLeading();
    return "\t\r\n".indexOf(value.charAt(0)) >= 0
        || (!stripped.isEmpty() && "=+-@".indexOf(stripped.charAt(0)) >= 0);
  }

  private String safe(String value) {
    return formula(value) ? "'" + value : value;
  }

  private String escapedFields(FinanceService.View t) {
    var fields = new ArrayList<String>();
    if (formula(t.description())) fields.add("description");
    if (formula(t.notes())) fields.add("notes");
    if (formula(t.paymentMethod())) fields.add("paymentMethod");
    return String.join("|", fields);
  }

  private String restore(CSVRecord record, String field) {
    String value = record.get(field);
    if (record.isMapped("escapedFields")
        && Arrays.asList(record.get("escapedFields").split("\\|")).contains(field)) {
      if (!value.startsWith("'") || !formula(value.substring(1)))
        throw ApiException.bad("Invalid CSV escaping metadata");
      return value.substring(1);
    }
    return value;
  }
}
