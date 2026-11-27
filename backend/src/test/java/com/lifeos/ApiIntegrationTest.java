package com.lifeos;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import com.lifeos.catalog.*;
import com.lifeos.finance.*;
import com.lifeos.identity.*;
import com.lifeos.planning.*;
import com.lifeos.time.TimeService;
import jakarta.servlet.http.Cookie;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(
    properties = {
      "lifeos.secure-cookie=false",
      "logging.level.root=WARN",
      "logging.structured.format.console="
    })
@AutoConfigureMockMvc
class ApiIntegrationTest {
  static PostgreSQLContainer container;

  @DynamicPropertySource
  static void database(DynamicPropertyRegistry r) {
    String url = System.getenv("TEST_DATABASE_URL");
    if (url == null) {
      container = new PostgreSQLContainer("postgres:18-alpine");
      container.start();
      r.add("spring.datasource.url", container::getJdbcUrl);
      r.add("spring.datasource.username", container::getUsername);
      r.add("spring.datasource.password", container::getPassword);
    } else {
      r.add("spring.datasource.url", () -> url);
      r.add(
          "spring.datasource.username",
          () -> System.getenv().getOrDefault("TEST_DATABASE_USERNAME", "lifeos"));
      r.add("spring.datasource.password", () -> System.getenv("TEST_DATABASE_PASSWORD"));
    }
  }

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate db;
  @Autowired AuthService auth;
  @Autowired TimeService time;
  @Autowired AccountService accounts;
  @Autowired FinanceService finance;
  @Autowired CatalogService catalog;
  @Autowired GoalService goals;

  record Login(Cookie cookie, UUID id) {}

  @BeforeEach
  void reset() {
    db.execute("truncate users cascade");
    db.execute("truncate auth_attempts");
  }

  // Simulate browser double-submit cookies without mutating Spring's configured repository.
  static org.springframework.test.web.servlet.request.RequestPostProcessor csrf() {
    return request -> {
      String token = UUID.randomUUID().toString();
      var cookies = new ArrayList<Cookie>();
      if (request.getCookies() != null) cookies.addAll(Arrays.asList(request.getCookies()));
      cookies.add(new Cookie("XSRF-TOKEN", token));
      request.setCookies(cookies.toArray(Cookie[]::new));
      request.addHeader("X-XSRF-TOKEN", token);
      return request;
    };
  }

  Login register(String email) throws Exception {
    var result =
        mvc.perform(
                body(
                    post("/api/auth/register"),
                    Map.of(
                        "name",
                        "Test Person",
                        "email",
                        email,
                        "password",
                        "correct horse battery staple")))
            .andExpect(status().isOk())
            .andReturn();
    return new Login(
        result.getResponse().getCookie("LIFEOS_SESSION"), UUID.fromString(read(result, "$.id")));
  }

  MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder req, Object data)
      throws Exception {
    return req.with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(data));
  }

  String read(MvcResult result, String path) throws Exception {
    Object value = JsonPath.read(result.getResponse().getContentAsString(), path);
    return String.valueOf(value);
  }

  UUID category(Login user, String kind) {
    return catalog.list(user.id()).stream()
        .filter(c -> c.kind().equals(kind))
        .findFirst()
        .orElseThrow()
        .id();
  }

  UUID account(Login user, String name, String balance) {
    return accounts
        .save(
            user.id(), null, new AccountService.Input(name, "BANK", "INR", new BigDecimal(balance)))
        .id();
  }

  Map<String, Object> tx(Login user, UUID account, String type, String amount) {
    var m = new HashMap<String, Object>();
    m.put("type", type);
    m.put("amount", amount);
    m.put("accountId", account);
    m.put("categoryId", category(user, type));
    m.put("description", "Test purchase");
    m.put("paymentMethod", "UPI");
    m.put("date", LocalDate.now().toString());
    m.put("requestKey", UUID.randomUUID());
    return m;
  }

  @Test
  void registrationLoginLogoutAndPasswordHashing() throws Exception {
    var user = register("person@example.com");
    assertThat(user.cookie().isHttpOnly()).isTrue();
    assertThat(
            db.queryForObject(
                "select password_hash from users where id=?", String.class, user.id()))
        .startsWith("$2")
        .doesNotContain("correct horse");
    mvc.perform(get("/api/auth/me").cookie(user.cookie()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.passwordHash").doesNotExist());
    mvc.perform(
            body(
                post("/api/auth/login"),
                Map.of("email", "PERSON@example.com", "password", "correct horse battery staple")))
        .andExpect(status().isOk());
    mvc.perform(post("/api/auth/logout").cookie(user.cookie()).with(csrf()))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/auth/me").cookie(user.cookie())).andExpect(status().isUnauthorized());
  }

  @Test
  void requiresAuthenticationAndCsrf() throws Exception {
    mvc.perform(get("/api/accounts")).andExpect(status().isUnauthorized());
    mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/auth/csrf"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.token").isString());
  }

  @Test
  void realCsrfCookieSurvivesSessionRestorationAndRotatesAtLogin() throws Exception {
    var bootstrap = mvc.perform(get("/api/auth/csrf")).andReturn();
    Cookie before = bootstrap.getResponse().getCookie("XSRF-TOKEN");
    assertThat(before).isNotNull();
    var login =
        mvc.perform(
                post("/api/auth/register")
                    .cookie(before)
                    .header("X-XSRF-TOKEN", before.getValue())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        json.writeValueAsString(
                            Map.of(
                                "name",
                                "Real CSRF",
                                "email",
                                "real@example.com",
                                "password",
                                "correct horse battery staple"))))
            .andExpect(status().isOk())
            .andReturn();
    Cookie session = login.getResponse().getCookie("LIFEOS_SESSION"),
        token = login.getResponse().getCookie("XSRF-TOKEN");
    assertThat(token).isNotNull();
    assertThat(token.getValue()).isNotEqualTo(before.getValue());
    mvc.perform(get("/api/categories").cookie(session, token))
        .andExpect(status().isOk())
        .andExpect(cookie().doesNotExist("XSRF-TOKEN"));
    String input =
        json.writeValueAsString(
            Map.of("name", "Bank", "type", "BANK", "currency", "INR", "openingBalance", "0"));
    for (int i = 0; i < 2; i++)
      mvc.perform(
              post("/api/accounts")
                  .cookie(session, token)
                  .header("X-XSRF-TOKEN", token.getValue())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(input))
          .andExpect(status().isOk())
          .andExpect(cookie().doesNotExist("XSRF-TOKEN"));
    mvc.perform(
            post("/api/accounts")
                .cookie(session, token)
                .header("X-XSRF-TOKEN", "wrong")
                .contentType(MediaType.APPLICATION_JSON)
                .content(input))
        .andExpect(status().isForbidden());
  }

  @Test
  void invalidCredentialsAreGenericAndRateLimited() throws Exception {
    register("person@example.com");
    mvc.perform(
            body(
                post("/api/auth/login"),
                Map.of("email", "person@example.com", "password", "wrong")))
        .andExpect(status().isUnauthorized());
    db.update("update auth_attempts set attempts=31");
    mvc.perform(
            body(
                post("/api/auth/login"),
                Map.of("email", "missing@example.com", "password", "wrong")))
        .andExpect(status().isTooManyRequests());
  }

  @Test
  void validatesRegistration() throws Exception {
    mvc.perform(
            body(
                post("/api/auth/register"),
                Map.of("name", "P", "email", "invalid", "password", "short")))
        .andExpect(status().isBadRequest());
  }

  @Test
  void decimalJsonBoundaryPreservesLargeBalancesAndCents() throws Exception {
    var u = register("a@example.com");
    var result =
        mvc.perform(
                body(
                    post("/api/accounts").cookie(u.cookie()),
                    Map.of(
                        "name",
                        "Exact",
                        "type",
                        "BANK",
                        "currency",
                        "INR",
                        "openingBalance",
                        "9007199254740993.25")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.balance").value("9007199254740993.25"))
            .andReturn();
    var input = tx(u, UUID.fromString(read(result, "$.id")), "EXPENSE", "0.10");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), input))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.amount").value("0.10"));
    mvc.perform(get("/api/accounts").cookie(u.cookie()))
        .andExpect(jsonPath("$[0].balance").value("9007199254740993.15"));
  }

  @Test
  void incomeExpenseTransferAndIdempotencyAreExact() throws Exception {
    var u = register("a@example.com");
    UUID a = account(u, "Bank", "1000"), b = account(u, "Savings", "0");
    var income = tx(u, a, "INCOME", "100.10");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), income))
        .andExpect(status().isOk());
    var expense = tx(u, a, "EXPENSE", "0.20");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), expense))
        .andExpect(status().isOk());
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), expense))
        .andExpect(status().isOk());
    var transfer = new HashMap<>(expense);
    transfer.put("type", "TRANSFER");
    transfer.remove("categoryId");
    transfer.put("destinationId", b);
    transfer.put("amount", "50.00");
    transfer.put("requestKey", UUID.randomUUID());
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), transfer))
        .andExpect(status().isOk());
    var views = accounts.list(u.id());
    assertThat(views.stream().filter(v -> v.id().equals(a)).findFirst().orElseThrow().balance())
        .isEqualByComparingTo("1049.90");
    assertThat(views.stream().filter(v -> v.id().equals(b)).findFirst().orElseThrow().balance())
        .isEqualByComparingTo("50.00");
    mvc.perform(
            get("/api/analytics")
                .cookie(u.cookie())
                .param("from", LocalDate.now().toString())
                .param("to", LocalDate.now().toString()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.financial.income").value("100.10"))
        .andExpect(jsonPath("$.financial.expenses").value("0.20"))
        .andExpect(jsonPath("$.financial.savings").value("99.90"));
    assertThat(db.queryForObject("select count(*) from transactions", Integer.class)).isEqualTo(3);
    expense.put("amount", "9.00");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), expense))
        .andExpect(status().isConflict());
  }

  @Test
  void multiUserIsolationForEveryResource() throws Exception {
    var a = register("a@example.com");
    var b = register("b@example.com");
    UUID account = account(a, "Secret", "0");
    var data = tx(a, account, "EXPENSE", "20");
    var result = mvc.perform(body(post("/api/transactions").cookie(a.cookie()), data)).andReturn();
    String id = read(result, "$.id");
    mvc.perform(delete("/api/transactions/" + id).cookie(b.cookie()).with(csrf()))
        .andExpect(status().isNotFound());
    mvc.perform(body(put("/api/transactions/" + id).cookie(b.cookie()), data))
        .andExpect(status().isNotFound());
    mvc.perform(body(post("/api/transactions").cookie(b.cookie()), data))
        .andExpect(status().isNotFound());
    var goal =
        goals.save(
            a.id(),
            null,
            new GoalService.Input(
                "Private",
                "",
                "PERSONAL",
                BigDecimal.TEN,
                "books",
                LocalDate.now(),
                LocalDate.now().plusDays(20),
                "ACTIVE"));
    mvc.perform(
            body(
                post("/api/goals/" + goal.id() + "/progress").cookie(b.cookie()),
                Map.of("value", 2)))
        .andExpect(status().isNotFound());
    var activity =
        time.manual(
            a.id(),
            null,
            new TimeService.Input(
                "Private time",
                category(a, "TIME"),
                null,
                "",
                Instant.now().minusSeconds(4000),
                Instant.now().minusSeconds(3000)));
    mvc.perform(delete("/api/activities/" + activity.id()).cookie(b.cookie()).with(csrf()))
        .andExpect(status().isNotFound());
    var budget =
        mvc.perform(
                body(
                    post("/api/budgets").cookie(a.cookie()),
                    Map.of(
                        "name",
                        "Private",
                        "amount",
                        "100",
                        "currency",
                        "INR",
                        "startDate",
                        LocalDate.now().toString(),
                        "endDate",
                        LocalDate.now().toString())))
            .andReturn();
    mvc.perform(delete("/api/budgets/" + read(budget, "$.id")).cookie(b.cookie()).with(csrf()))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/accounts").cookie(b.cookie())).andExpect(content().json("[]"));
    mvc.perform(
            get("/api/transactions")
                .cookie(b.cookie())
                .param("from", LocalDate.now().toString())
                .param("to", LocalDate.now().toString()))
        .andExpect(jsonPath("$.total").value(0));
    mvc.perform(get("/api/profile/export").cookie(b.cookie()))
        .andExpect(jsonPath("$.transactions").isEmpty());
  }

  @Test
  void rejectsNegativeAmountsForeignCategoriesAndCrossCurrencyTransfers() throws Exception {
    var u = register("a@example.com");
    UUID a = account(u, "A", "0");
    var input = tx(u, a, "EXPENSE", "-1");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), input))
        .andExpect(status().isBadRequest());
    input.put("amount", "1.001");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), input))
        .andExpect(status().isBadRequest());
    input.put("amount", "1");
    input.put("categoryId", category(u, "TIME"));
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), input))
        .andExpect(status().isBadRequest());
    UUID usd =
        accounts
            .save(u.id(), null, new AccountService.Input("USD", "BANK", "USD", BigDecimal.ZERO))
            .id();
    input.remove("categoryId");
    input.put("type", "TRANSFER");
    input.put("destinationId", usd);
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), input))
        .andExpect(status().isBadRequest());
  }

  @Test
  void deletingAndEditingTransactionsRebuildsLedger() throws Exception {
    var u = register("a@example.com");
    var a = account(u, "A", "100");
    var data = tx(u, a, "EXPENSE", "25.25");
    var result = mvc.perform(body(post("/api/transactions").cookie(u.cookie()), data)).andReturn();
    String id = read(result, "$.id");
    data.put("amount", "10");
    mvc.perform(body(put("/api/transactions/" + id).cookie(u.cookie()), data))
        .andExpect(status().isOk());
    assertThat(accounts.list(u.id()).getFirst().balance()).isEqualByComparingTo("90");
    mvc.perform(delete("/api/transactions/" + id).cookie(u.cookie()).with(csrf()))
        .andExpect(status().isOk());
    assertThat(accounts.list(u.id()).getFirst().balance()).isEqualByComparingTo("100");
  }

  @Test
  void timerPersistsPauseResumeAndStop() throws Exception {
    var u = register("a@example.com");
    var data = Map.of("description", "Focus", "categoryId", category(u, "TIME"));
    var result =
        mvc.perform(body(post("/api/activities/start").cookie(u.cookie()), data))
            .andExpect(status().isOk())
            .andReturn();
    String id = read(result, "$.id");
    mvc.perform(body(post("/api/activities/start").cookie(u.cookie()), data))
        .andExpect(status().isConflict());
    mvc.perform(post("/api/activities/" + id + "/pause").cookie(u.cookie()).with(csrf()))
        .andExpect(jsonPath("$.status").value("PAUSED"));
    mvc.perform(get("/api/activities/active").cookie(u.cookie()))
        .andExpect(jsonPath("$.id").value(id));
    mvc.perform(post("/api/activities/" + id + "/resume").cookie(u.cookie()).with(csrf()))
        .andExpect(jsonPath("$.status").value("RUNNING"));
    mvc.perform(post("/api/activities/" + id + "/stop").cookie(u.cookie()).with(csrf()))
        .andExpect(jsonPath("$.status").value("COMPLETED"));
    assertThat(
            db.queryForObject(
                "select count(*) from activity_segments where activity_id=?",
                Integer.class,
                UUID.fromString(id)))
        .isEqualTo(2);
    assertThat(time.active(u.id())).isEmpty();
    time.manual(
        u.id(),
        UUID.fromString(id),
        new TimeService.Input("Renamed", category(u, "TIME"), null, "Notes corrected", null, null));
    assertThat(
            db.queryForObject(
                "select count(*) from activity_segments where activity_id=?",
                Integer.class,
                UUID.fromString(id)))
        .isEqualTo(2);
  }

  @Test
  void rejectsOverlapsAndInvalidIntervals() throws Exception {
    var u = register("a@example.com");
    UUID category = category(u, "TIME");
    Instant start = Instant.now().minusSeconds(7200), end = start.plusSeconds(3600);
    time.manual(u.id(), null, new TimeService.Input("One", category, null, "", start, end));
    mvc.perform(
            body(
                post("/api/activities").cookie(u.cookie()),
                Map.of(
                    "description",
                    "Overlap",
                    "categoryId",
                    category,
                    "startedAt",
                    start.plusSeconds(30).toString(),
                    "endedAt",
                    end.toString())))
        .andExpect(status().isConflict());
    mvc.perform(
            body(
                post("/api/activities").cookie(u.cookie()),
                Map.of(
                    "description",
                    "Invalid",
                    "categoryId",
                    category,
                    "startedAt",
                    end.toString(),
                    "endedAt",
                    start.toString())))
        .andExpect(status().isBadRequest());
  }

  @Test
  void midnightCrossingIsClippedInProfileTimezone() throws Exception {
    var u = register("a@example.com");
    var zone = ZoneId.of("Asia/Kolkata");
    LocalDate yesterday = LocalDate.now(zone).minusDays(2);
    Instant start = yesterday.atTime(23, 0).atZone(zone).toInstant();
    time.manual(
        u.id(),
        null,
        new TimeService.Input(
            "Across midnight", category(u, "TIME"), null, "", start, start.plusSeconds(7200)));
    mvc.perform(
            get("/api/analytics")
                .cookie(u.cookie())
                .param("from", yesterday.toString())
                .param("to", yesterday.toString()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.trackedSeconds").value(3600));
  }

  @Test
  void concurrentTimerRequestsCannotCreateTwoTimers() throws Exception {
    var u = register("a@example.com");
    var input = new TimeService.Input("Concurrent", category(u, "TIME"), null, "", null, null);
    var gate = new CountDownLatch(1);
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      var tasks = new ArrayList<Future<Boolean>>();
      for (int i = 0; i < 2; i++)
        tasks.add(
            pool.submit(() -> {
              gate.await();
              try {
                time.start(u.id(), input);
                return true;
              } catch (org.springframework.dao.DataIntegrityViolationException e) {
                return false;
              }
            }));
      gate.countDown();
      int success = 0;
      for (var f : tasks) if (f.get(20, TimeUnit.SECONDS)) success++;
      assertThat(success).isEqualTo(1);
    }
  }

  @Test
  void daylightSavingDayHasTwentyFiveElapsedHours() throws Exception {
    var u = register("a@example.com");
    mvc.perform(
            body(
                put("/api/profile").cookie(u.cookie()),
                Map.of(
                    "name",
                    "DST Test",
                    "timezone",
                    "America/New_York",
                    "currency",
                    "INR",
                    "theme",
                    "light")))
        .andExpect(status().isOk());
    time.manual(
        u.id(),
        null,
        new TimeService.Input(
            "Fall back",
            category(u, "TIME"),
            null,
            "",
            Instant.parse("2026-11-01T05:30:00Z"),
            Instant.parse("2026-11-01T07:30:00Z")));
    mvc.perform(
            get("/api/analytics")
                .cookie(u.cookie())
                .param("from", "2026-11-01")
                .param("to", "2026-11-01"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.trackedSeconds").value(7200))
        .andExpect(jsonPath("$.untrackedSeconds").value(82800));
  }

  @Test
  void concurrentTransactionsMaintainAccurateBalance() throws Exception {
    var u = register("a@example.com");
    UUID a = account(u, "A", "100");
    UUID cat = category(u, "EXPENSE");
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      var tasks = new ArrayList<Future<?>>();
      for (int i = 0; i < 10; i++)
        tasks.add(
            pool.submit(() ->
                finance.save(
                    u.id(),
                    null,
                    new FinanceService.Input(
                        "EXPENSE",
                        new BigDecimal("0.10"),
                        a,
                        null,
                        cat,
                        null,
                        "Concurrent",
                        "",
                        "UPI",
                        LocalDate.now(),
                        UUID.randomUUID()))));
      for (var f : tasks) f.get(30, TimeUnit.SECONDS);
    }
    assertThat(accounts.list(u.id()).getFirst().balance()).isEqualByComparingTo("99.00");
  }

  @Test
  void budgetConsumptionAndGoalHistoryUseActualData() throws Exception {
    var u = register("a@example.com");
    UUID a = account(u, "A", "100");
    var expense = tx(u, a, "EXPENSE", "60");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), expense))
        .andExpect(status().isOk());
    mvc.perform(
            body(
                post("/api/budgets").cookie(u.cookie()),
                Map.of(
                    "name",
                    "Food plan",
                    "amount",
                    "50",
                    "currency",
                    "INR",
                    "categoryId",
                    expense.get("categoryId"),
                    "startDate",
                    LocalDate.now().toString(),
                    "endDate",
                    LocalDate.now().toString())))
        .andExpect(status().isOk());
    mvc.perform(
            get("/api/budgets")
                .cookie(u.cookie())
                .param("from", LocalDate.now().toString())
                .param("to", LocalDate.now().toString()))
        .andExpect(jsonPath("$[0].spent").value("60.00"));
    var g =
        goals.save(
            u.id(),
            null,
            new GoalService.Input(
                "Read",
                "",
                "PERSONAL",
                BigDecimal.TEN,
                "books",
                LocalDate.now(),
                LocalDate.now().plusDays(10),
                "ACTIVE"));
    mvc.perform(
            body(
                post("/api/goals/" + g.id() + "/progress").cookie(u.cookie()),
                Map.of("value", 10, "note", "Finished")))
        .andExpect(jsonPath("$.status").value("COMPLETED"));
    mvc.perform(get("/api/goals/" + g.id() + "/history").cookie(u.cookie()))
        .andExpect(jsonPath("$[0].value").value("10.00"));
    var plan =
        goals.save(
            u.id(),
            null,
            new GoalService.Input(
                "Focus plan",
                "",
                "PRODUCTIVITY",
                new BigDecimal("2"),
                "hours",
                LocalDate.now().minusDays(3),
                LocalDate.now().plusDays(2),
                "ACTIVE"));
    time.manual(
        u.id(),
        null,
        new TimeService.Input(
            "Linked focus",
            category(u, "TIME"),
            plan.id(),
            "",
            Instant.now().minusSeconds(7200),
            Instant.now().minusSeconds(3600)));
    mvc.perform(
            get("/api/analytics")
                .cookie(u.cookie())
                .param("from", LocalDate.now().minusDays(3).toString())
                .param("to", LocalDate.now().toString()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.timePlans[0].plannedSeconds").value("7200.00"))
        .andExpect(jsonPath("$.timePlans[0].actualSeconds").value(3600));
  }

  @Test
  void csvRoundTripIsIdempotentAndImportIsAtomic() throws Exception {
    var u = register("a@example.com");
    UUID a = account(u, "A", "100");
    var expense = tx(u, a, "EXPENSE", "10");
    expense.put("description", "=SUM(1,1)");
    mvc.perform(body(post("/api/transactions").cookie(u.cookie()), expense))
        .andExpect(status().isOk());
    String csv =
        mvc.perform(
                get("/api/transactions/csv")
                    .cookie(u.cookie())
                    .param("from", LocalDate.now().toString())
                    .param("to", LocalDate.now().toString()))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    mvc.perform(
            post("/api/transactions/csv")
                .cookie(u.cookie())
                .with(csrf())
                .contentType("text/csv")
                .content(csv))
        .andExpect(status().isOk());
    assertThat(db.queryForObject("select count(*) from transactions", Integer.class)).isEqualTo(1);
    String bad =
        "type,amount,accountId,destinationId,categoryId,goalId,description,notes,paymentMethod,date,requestKey\r\n"
            + "EXPENSE,1,"
            + a
            + ",,"
            + expense.get("categoryId")
            + ",,Valid,,UPI,"
            + LocalDate.now()
            + ","
            + UUID.randomUUID()
            + "\r\nEXPENSE,-1,"
            + a
            + ",,"
            + expense.get("categoryId")
            + ",,Invalid,,UPI,"
            + LocalDate.now()
            + ","
            + UUID.randomUUID();
    mvc.perform(
            post("/api/transactions/csv")
                .cookie(u.cookie())
                .with(csrf())
                .contentType("text/csv")
                .content(bad))
        .andExpect(status().isBadRequest());
    assertThat(db.queryForObject("select count(*) from transactions", Integer.class)).isEqualTo(1);
  }

  @Test
  void deletionRequiresPasswordAndCascades() throws Exception {
    var u = register("a@example.com");
    account(u, "A", "0");
    mvc.perform(body(delete("/api/profile").cookie(u.cookie()), Map.of("password", "wrong")))
        .andExpect(status().isBadRequest());
    mvc.perform(
            body(
                delete("/api/profile").cookie(u.cookie()),
                Map.of("password", "correct horse battery staple")))
        .andExpect(status().isOk());
    assertThat(db.queryForObject("select count(*) from users", Integer.class)).isZero();
    assertThat(db.queryForObject("select count(*) from categories", Integer.class)).isZero();
  }

  @Test
  void malformedProtocolRequestsKeepTheirClientErrorStatus() throws Exception {
    var user = register("a@example.com");
    mvc.perform(get("/api/transactions").cookie(user.cookie())).andExpect(status().isBadRequest());
    mvc.perform(
            post("/api/transactions/csv")
                .cookie(user.cookie())
                .with(csrf())
                .contentType("application/json")
                .content("{}"))
        .andExpect(status().isUnsupportedMediaType());
  }

  @Test
  void openApiIsAvailableToSignedInUsers() throws Exception {
    var u = register("a@example.com");
    mvc.perform(get("/api/openapi").cookie(u.cookie()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.openapi").exists())
        .andExpect(jsonPath("$.servers[0].url").value("/"));
  }
}
