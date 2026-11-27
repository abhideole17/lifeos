package com.lifeos.planning;

import com.lifeos.identity.CurrentUser;
import jakarta.validation.Valid;
import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class PlanningController {
  private final GoalService goals;
  private final BudgetService budgets;

  public PlanningController(GoalService goals, BudgetService budgets) {
    this.goals = goals;
    this.budgets = budgets;
  }

  @GetMapping("/goals")
  List<GoalService.View> goals() {
    return goals.list(CurrentUser.id());
  }

  @PostMapping("/goals")
  GoalService.View goal(@Valid @RequestBody GoalService.Input in) {
    return goals.save(CurrentUser.id(), null, in);
  }

  @PutMapping("/goals/{id}")
  GoalService.View goal(@PathVariable UUID id, @Valid @RequestBody GoalService.Input in) {
    return goals.save(CurrentUser.id(), id, in);
  }

  @PostMapping("/goals/{id}/progress")
  GoalService.View progress(@PathVariable UUID id, @Valid @RequestBody GoalService.Progress in) {
    return goals.progress(CurrentUser.id(), id, in);
  }

  @GetMapping("/goals/{id}/history")
  List<Map<String, Object>> history(@PathVariable UUID id) {
    return goals.history(CurrentUser.id(), id);
  }

  @DeleteMapping("/goals/{id}")
  void deleteGoal(@PathVariable UUID id) {
    goals.delete(CurrentUser.id(), id);
  }

  @GetMapping("/budgets")
  List<BudgetService.View> budgets(@RequestParam LocalDate from, @RequestParam LocalDate to) {
    return budgets.list(CurrentUser.id(), from, to);
  }

  @PostMapping("/budgets")
  Map<String, UUID> budget(@Valid @RequestBody BudgetService.Input in) {
    return Map.of("id", budgets.save(CurrentUser.id(), null, in));
  }

  @PutMapping("/budgets/{id}")
  Map<String, UUID> budget(@PathVariable UUID id, @Valid @RequestBody BudgetService.Input in) {
    return Map.of("id", budgets.save(CurrentUser.id(), id, in));
  }

  @DeleteMapping("/budgets/{id}")
  void deleteBudget(@PathVariable UUID id) {
    budgets.delete(CurrentUser.id(), id);
  }
}
