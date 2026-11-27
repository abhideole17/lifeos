import { Component, inject, signal, OnDestroy } from "@angular/core";
import { DatePipe } from "@angular/common";
import { Store } from "../core/store";
import { Editor } from "../core/editor";
import { Money } from "../shared/format";
import { Icon } from "../shared/icon";
@Component({
  standalone: true,
  imports: [DatePipe, Money, Icon],
  template: ` <section class="page-heading">
      <div>
        <span class="eyebrow">A HEALTHIER RELATIONSHIP WITH MONEY</span>
        <h1>Every rupee, a little clearer<span class="accent">.</span></h1>
        <p>One place for what comes in, goes out, and moves between.</p>
      </div>
      <button class="button primary" (click)="e.open('transaction')">
        <app-icon name="plus" />Add transaction
      </button>
    </section>
    <div class="accounts-heading">
      <h2>
        Your accounts <span>{{ s.accounts().length }}</span>
      </h2>
      <button class="text-button" (click)="e.open('account')">
        <app-icon name="plus" />Add account
      </button>
    </div>
    <div class="account-grid">
      @for (a of s.accounts(); track a.id) {
        <article class="account-card">
          <div>
            <span
              class="metric-icon"
              [class.lavender]="a.type !== 'SAVINGS'"
              [class.mint]="a.type === 'SAVINGS'"
              ><app-icon name="wallet"
            /></span>
            <div class="row-actions">
              <button
                class="icon-button"
                aria-label="Edit account"
                (click)="e.open('account', a)"
              >
                <app-icon name="edit" /></button
              ><button
                class="icon-button danger-hover"
                aria-label="Delete empty account"
                (click)="s.remove('accounts', a.id, a.name)"
              >
                <app-icon name="trash" />
              </button>
            </div>
          </div>
          <h3>{{ a.name }}</h3>
          <small
            >{{ a.type.replaceAll("_", " ").toLowerCase() }} ·
            {{ a.currency }}</small
          ><strong>{{ a.balance | money: a.currency }}</strong>
        </article>
      }
      @if (!s.accounts().length) {
        <button class="account-card add-account" (click)="e.open('account')">
          <app-icon name="plus" /><strong>Your money needs a home.</strong
          ><span>Add your first bank, cash, or savings account.</span>
        </button>
      }
    </div>
    <section class="panel">
      <header class="panel-heading">
        <div>
          <h2>Your transactions</h2>
          <p>A useful record of the everyday.</p>
        </div>
        <div class="heading-actions">
          <input
            #csv
            type="file"
            accept=".csv,text/csv"
            class="visually-hidden"
            (change)="importFile($event)"
          /><button class="button secondary small-button" (click)="csv.click()">
            <app-icon name="upload" />Import CSV</button
          ><button
            class="button secondary small-button"
            (click)="s.exportTransactions()"
          >
            <app-icon name="download" />Export
          </button>
        </div>
      </header>
      <div class="table-filters">
        <div class="search-field">
          <app-icon name="search" /><input
            aria-label="Search transactions"
            placeholder="Search your transactions…"
            [value]="s.query()"
            (input)="search($event)"
          />
        </div>
        <select
          aria-label="Filter transaction type"
          [value]="s.transactionType()"
          (change)="filter('type', $event)"
        >
          <option value="">All types</option>
          <option value="INCOME">Income</option>
          <option value="EXPENSE">Expenses</option>
          <option value="TRANSFER">Transfers</option></select
        ><select
          aria-label="Filter transaction category"
          [value]="s.transactionCategory()"
          (change)="filter('category', $event)"
        >
          <option value="">All categories</option>
          @for (c of s.categories(); track c.id) {
            @if (c.kind !== "TIME") {
              <option [value]="c.id">
                {{ c.name }} · {{ c.kind.toLowerCase() }}
              </option>
            }
          }</select
        ><select
          aria-label="Transaction sort order"
          [value]="s.sort()"
          (change)="filter('sort', $event)"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>
      @if (s.transactions().items.length) {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Category</th>
                <th>Account</th>
                <th>Date</th>
                <th class="number-cell">Amount</th>
                <th><span class="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (t of s.transactions().items; track t.id) {
                <tr>
                  <td>
                    <div class="transaction-name">
                      <span
                        class="category-icon"
                        [style.color]="t.color || '#8974e9'"
                        [style.background]="(t.color || '#8974e9') + '14'"
                        ><app-icon
                          [name]="
                            t.type === 'INCOME'
                              ? 'briefcase'
                              : t.type === 'TRANSFER'
                                ? 'transactions'
                                : 'wallet'
                          "
                      /></span>
                      <div>
                        <strong>{{ t.description }}</strong
                        ><small>{{
                          t.paymentMethod.replaceAll("_", " ")
                        }}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      class="category-tag"
                      [style.color]="t.color || '#8974e9'"
                      [style.background]="(t.color || '#8974e9') + '12'"
                      >{{ t.category || "Transfer" }}</span
                    >
                  </td>
                  <td>
                    {{ t.account }}
                    @if (t.destination) {
                      <small class="block">to {{ t.destination }}</small>
                    }
                  </td>
                  <td>{{ t.date | date: "d MMM y" }}</td>
                  <td
                    class="number-cell amount"
                    [class.positive]="t.type === 'INCOME'"
                  >
                    {{
                      t.type === "INCOME"
                        ? "+"
                        : t.type === "EXPENSE"
                          ? "−"
                          : ""
                    }}{{ t.amount | money: t.currency }}
                  </td>
                  <td>
                    <div class="row-actions">
                      <button
                        class="icon-button"
                        aria-label="Edit transaction"
                        (click)="e.open('transaction', t)"
                      >
                        <app-icon name="edit" /></button
                      ><button
                        class="icon-button danger-hover"
                        aria-label="Delete transaction"
                        (click)="s.remove('transactions', t.id, t.description)"
                      >
                        <app-icon name="trash" />
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="pagination">
          <span>{{ s.transactions().total }} transactions</span
          ><button
            class="button secondary small-button"
            [disabled]="!s.transactions().page"
            (click)="s.loadTransactions(s.transactions().page - 1)"
          >
            Previous</button
          ><button
            class="button secondary small-button"
            [disabled]="
              (s.transactions().page + 1) * 25 >= s.transactions().total
            "
            (click)="s.loadTransactions(s.transactions().page + 1)"
          >
            Next
          </button>
        </div>
      } @else {
        <div class="large-empty">
          <span class="empty-icon mint"><app-icon name="transactions" /></span>
          <h2>Clarity starts with one transaction.</h2>
          <p>
            Add an income, an expense, or a transfer.<br />Your financial story
            will take shape from here.
          </p>
          <button class="button primary" (click)="e.open('transaction')">
            Add a transaction
          </button>
        </div>
      }
    </section>`,
})
export class Transactions implements OnDestroy {
  s = inject(Store);
  e = inject(Editor);
  private debounce?: ReturnType<typeof setTimeout>;
  search(event: Event) {
    this.s.query.set((event.target as HTMLInputElement).value);
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => void this.s.loadTransactions(), 250);
  }
  filter(kind: string, event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (kind === "type") this.s.transactionType.set(value);
    else if (kind === "category") this.s.transactionCategory.set(value);
    else this.s.sort.set(value);
    void this.s.loadTransactions();
  }
  importFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void this.s.importTransactions(file);
    input.value = "";
  }
  ngOnDestroy() {
    clearTimeout(this.debounce);
  }
}
