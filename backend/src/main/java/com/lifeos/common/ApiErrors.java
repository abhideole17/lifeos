package com.lifeos.common;

import java.util.*;
import org.slf4j.LoggerFactory;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class ApiErrors {
  @ExceptionHandler(ApiException.class)
  ResponseEntity<ProblemDetail> api(ApiException e) {
    return problem(e.status, e.getMessage());
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<ProblemDetail> validation(MethodArgumentNotValidException e) {
    var p =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST, "Please check the highlighted fields");
    var fields = new TreeMap<String, String>();
    e.getBindingResult()
        .getFieldErrors()
        .forEach(f -> fields.put(f.getField(), f.getDefaultMessage()));
    p.setProperty("fields", fields);
    return ResponseEntity.badRequest().body(p);
  }

  @ExceptionHandler({
    MethodArgumentTypeMismatchException.class,
    HttpMessageNotReadableException.class,
    IllegalArgumentException.class
  })
  ResponseEntity<ProblemDetail> malformed(Exception e) {
    return problem(HttpStatus.BAD_REQUEST, "Invalid request format or value");
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<ProblemDetail> conflict(Exception e) {
    return problem(
        HttpStatus.CONFLICT,
        "This change conflicts with an existing record, timer, or activity interval");
  }

  @ExceptionHandler(DataAccessException.class)
  ResponseEntity<ProblemDetail> database(DataAccessException e) {
    String reference = UUID.randomUUID().toString();
    Throwable root = e.getMostSpecificCause();
    LoggerFactory.getLogger(ApiErrors.class)
        .error(
            "Database request failed reference={} type={} sqlState={}",
            reference,
            e.getClass().getSimpleName(),
            root instanceof java.sql.SQLException sql ? sql.getSQLState() : "unknown");
    if (e instanceof DataAccessResourceFailureException
        || e instanceof TransientDataAccessException)
      return problem(
          HttpStatus.SERVICE_UNAVAILABLE, "Storage is temporarily unavailable. Please retry");
    return problem(
        HttpStatus.INTERNAL_SERVER_ERROR, "Storage operation failed. Reference: " + reference);
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<ProblemDetail> unexpected(Exception e) {
    if (e instanceof org.springframework.web.ErrorResponse protocol
        && protocol.getStatusCode().is4xxClientError()) {
      return ResponseEntity.status(protocol.getStatusCode())
          .headers(protocol.getHeaders())
          .body(
              ProblemDetail.forStatusAndDetail(
                  protocol.getStatusCode(),
                  "Request does not match the API contract. Check the method, content type and"
                      + " required parameters."));
    }
    String reference = UUID.randomUUID().toString();
    LoggerFactory.getLogger(ApiErrors.class)
        .error("Unhandled request error reference={} type={}", reference, e.getClass().getName());
    return problem(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error. Reference: " + reference);
  }

  private ResponseEntity<ProblemDetail> problem(HttpStatus status, String detail) {
    return ResponseEntity.status(status).body(ProblemDetail.forStatusAndDetail(status, detail));
  }
}
