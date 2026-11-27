package com.lifeos.catalog;

import com.lifeos.common.*;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CatalogService {
  private final CategoryRepository categories;

  public CatalogService(CategoryRepository categories) {
    this.categories = categories;
  }

  public record Input(
      @NotBlank @Size(max = 60) String name,
      @NotBlank String kind,
      @Pattern(regexp = "#[0-9a-fA-F]{6}") @NotNull String color) {}

  public record View(UUID id, String name, String kind, String color) {
    static View of(Category c) {
      return new View(c.id, c.name, c.kind, c.color);
    }
  }

  public List<View> list(UUID user) {
    return categories.findAllByUserId(user).stream()
        .sorted(Comparator.comparing(c -> c.name))
        .map(View::of)
        .toList();
  }

  public Category require(UUID id, UUID user, String kind) {
    Category c = categories.findByIdAndUserId(id, user).orElseThrow(ApiException::missing);
    if (!c.kind.equals(kind)) throw ApiException.bad("Category does not match the record type");
    return c;
  }

  @Transactional
  public View create(UUID user, Input in) {
    Rules.choice(in.kind(), "TIME", "INCOME", "EXPENSE");
    Category c = new Category();
    c.id = UUID.randomUUID();
    c.userId = user;
    c.name = in.name().strip();
    c.kind = in.kind();
    c.color = in.color();
    return View.of(categories.save(c));
  }

  public void seed(UUID user) {
    String[][] names = {
      {
        "TIME",
        "Work",
        "Learning",
        "Exercise",
        "Sleep",
        "Entertainment",
        "Social",
        "Personal",
        "Travel",
        "Household",
        "Other"
      },
      {
        "EXPENSE",
        "Food",
        "Rent",
        "Transportation",
        "Shopping",
        "Healthcare",
        "Entertainment",
        "Education",
        "Utilities",
        "Subscriptions",
        "EMIs",
        "Family",
        "Travel",
        "Other"
      },
      {"INCOME", "Salary", "Freelancing", "Business", "Investments", "Other"}
    };
    String[] palette = {"#6c5ce7", "#20a779", "#ed9d36", "#5793e8", "#e2759d", "#72aa9b"};
    for (var group : names)
      for (int i = 1; i < group.length; i++)
        create(user, new Input(group[i], group[0], palette[(i - 1) % palette.length]));
  }
}
