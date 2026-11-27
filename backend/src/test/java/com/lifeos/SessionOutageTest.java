package com.lifeos;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.lifeos.identity.*;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.mock.web.*;

class SessionOutageTest {
  @Test
  void databaseOutageProducesRetryableSafeResponse() throws Exception {
    SessionService sessions = mock(SessionService.class);
    when(sessions.resolve(null))
        .thenThrow(new DataAccessResourceFailureException("internal host/password details"));
    var response = new MockHttpServletResponse();
    var chain = new MockFilterChain();
    new SessionFilter(sessions)
        .doFilter(new MockHttpServletRequest("GET", "/api/accounts"), response, chain);
    assertThat(response.getStatus()).isEqualTo(503);
    assertThat(response.getContentAsString())
        .contains("Storage is temporarily unavailable")
        .doesNotContain("password", "internal host");
    assertThat(chain.getRequest()).isNull();
  }
}
