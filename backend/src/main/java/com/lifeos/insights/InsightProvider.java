package com.lifeos.insights;

import java.util.*;

/**
 * Optional outbound boundary. Supply only an already-authorized, aggregated report; keys belong on
 * the server.
 */
public interface InsightProvider {
  record Suggestion(String text, String source, boolean aiGenerated) {}

  List<Suggestion> suggest(Map<String, Object> authorizedReport);
}
