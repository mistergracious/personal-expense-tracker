// The array is the app's working copy of the saved transactions.
const transactions = [];
let nextTransactionId = 1;
const STORAGE_KEY = "personal-expense-tracker-transactions-v1";
const BUDGET_STORAGE_KEY = "personal-expense-tracker-budgets-v1";
const THEME_STORAGE_KEY = "personal-expense-tracker-theme-v1";
const budgets = { monthly: null, categories: {} };
let monthlyChart = null;
let categoryChart = null;

const categoriesByType = {
  expense: [
    { value: "food", label: "Food" },
    { value: "shopping", label: "Shopping" },
    { value: "transport", label: "Transport" },
    { value: "entertainment", label: "Entertainment" },
    { value: "bills", label: "Bills" },
    { value: "health", label: "Health" },
    { value: "education", label: "Education" },
    { value: "other", label: "Other" },
  ],
  income: [
    { value: "salary", label: "Salary" },
    { value: "freelance", label: "Freelance" },
    { value: "other", label: "Other" },
  ],
};

const transactionForm = document.querySelector("#transaction-form");
const typeInput = document.querySelector("#transaction-type");
const categoryInput = document.querySelector("#category");
const amountInput = document.querySelector("#amount");
const transactionList = document.querySelector("#transaction-list");
const formHeading = document.querySelector("#transaction-form-heading");
const submitButton = transactionForm.querySelector("button[type='submit']");
const cancelEditButton = document.querySelector("#cancel-edit");
const filterForm = document.querySelector("#transaction-filters");
const searchInput = document.querySelector("#search-transactions");
const typeFilter = document.querySelector("#filter-type");
const categoryFilter = document.querySelector("#filter-category");
const monthFilter = document.querySelector("#filter-month");
const sortSelect = document.querySelector("#sort-transactions");
const categoryTotalsList = document.querySelector("#category-totals");
const storageMessage = document.querySelector("#storage-message");
const budgetForm = document.querySelector("#budget-form");
const monthlyBudgetInput = document.querySelector("#monthly-budget");
const categoryBudgetFields = document.querySelector("#category-budget-fields");
const categoryBudgetStatus = document.querySelector("#category-budget-status");
const budgetStorageMessage = document.querySelector("#budget-storage-message");
const budgetProgress = document.querySelector("#budget-progress");
const budgetStatus = document.querySelector("#budget-status");
const chartLibraryMessage = document.querySelector("#chart-library-message");
const monthlyChartCanvas = document.querySelector("#monthly-chart");
const categoryChartCanvas = document.querySelector("#category-chart");
const categoryChartEmpty = document.querySelector("#category-chart-empty");
const monthlyChartRange = document.querySelector("#monthly-chart-range");
const monthlyChartTitle = document.querySelector("#monthly-chart-title");
const categoryChartRange = document.querySelector("#category-chart-range");
const categoryChartMonthControl = document.querySelector("#category-chart-month-control");
const categoryChartMonth = document.querySelector("#category-chart-month");
const categoryChartYearControl = document.querySelector("#category-chart-year-control");
const categoryChartYear = document.querySelector("#category-chart-year");
const categoryChartTitle = document.querySelector("#category-chart-title");
const themeToggle = document.querySelector("#theme-toggle");

function applyTheme(isDark) {
  document.body.classList.toggle("dark-theme", isDark);
  themeToggle.textContent = isDark ? "Use light mode" : "Use dark mode";
  themeToggle.setAttribute("aria-pressed", String(isDark));
}

function loadThemePreference() {
  try {
    applyTheme(window.localStorage.getItem(THEME_STORAGE_KEY) === "dark");
  } catch (error) {
    applyTheme(false);
  }
}

function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function isValidTransaction(value) {
  if (!value || typeof value !== "object") return false;
  if (!Number.isSafeInteger(value.id) || value.id < 1) return false;
  if (!categoriesByType[value.type]) return false;
  if (!categoriesByType[value.type].some((category) => category.value === value.category)) return false;
  if (typeof value.description !== "string" || !value.description.trim()) return false;
  if (typeof value.amount !== "number" || !Number.isFinite(value.amount) || value.amount <= 0) return false;
  if (!isValidDateString(value.date)) return false;
  return value.notes === undefined || typeof value.notes === "string";
}

function loadTransactions() {
  try {
    const savedValue = window.localStorage.getItem(STORAGE_KEY);
    if (savedValue === null) {
      storageMessage.textContent = "Transactions will save in this browser automatically.";
      return;
    }

    const savedTransactions = JSON.parse(savedValue);
    if (!Array.isArray(savedTransactions)) {
      storageMessage.textContent = "Saved transaction data was not a list, so it was ignored.";
      return;
    }

    const validTransactions = savedTransactions.filter(isValidTransaction);
    transactions.push(...validTransactions);
    nextTransactionId = validTransactions.reduce(
      (nextId, transaction) => Math.max(nextId, transaction.id + 1),
      1,
    );

    if (validTransactions.length !== savedTransactions.length) {
      storageMessage.textContent = "Some saved entries were invalid and have been skipped.";
    } else {
      storageMessage.textContent = "Saved transactions restored from this browser.";
    }
  } catch (error) {
    storageMessage.textContent = "Saved data could not be read. New transactions will be kept only while this page is open.";
  }
}

function saveTransactions() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    storageMessage.textContent = "Transactions saved in this browser.";
  } catch (error) {
    storageMessage.textContent = "Browser storage is unavailable, so changes may be lost when this page closes.";
  }
}

function loadBudgets() {
  try {
    const savedValue = window.localStorage.getItem(BUDGET_STORAGE_KEY);
    if (savedValue === null) {
      budgetStorageMessage.textContent = "Budget settings will save in this browser automatically.";
      return;
    }

    const savedBudgets = JSON.parse(savedValue);
    if (!savedBudgets || typeof savedBudgets !== "object" || Array.isArray(savedBudgets)) {
      budgetStorageMessage.textContent = "Saved budget data was invalid, so it was ignored.";
      return;
    }

    const monthlyIsValid = savedBudgets.monthly === null ||
      (typeof savedBudgets.monthly === "number" && Number.isFinite(savedBudgets.monthly) && savedBudgets.monthly > 0);
    if (!monthlyIsValid) {
      budgetStorageMessage.textContent = "Saved budget data was invalid, so it was ignored.";
      return;
    }

    budgets.monthly = savedBudgets.monthly;
    const savedCategories = savedBudgets.categories;
    let skippedInvalidCategory = false;

    if (savedCategories && typeof savedCategories === "object" && !Array.isArray(savedCategories)) {
      Object.entries(savedCategories).forEach(([category, limit]) => {
        const isExpenseCategory = categoriesByType.expense.some((item) => item.value === category);
        if (isExpenseCategory && typeof limit === "number" && Number.isFinite(limit) && limit > 0) {
          budgets.categories[category] = limit;
        } else {
          skippedInvalidCategory = true;
        }
      });
    } else if (savedCategories !== undefined) {
      skippedInvalidCategory = true;
    }

    budgetStorageMessage.textContent = skippedInvalidCategory
      ? "Some saved category limits were invalid and have been skipped."
      : "Saved budget settings restored from this browser.";
  } catch (error) {
    budgetStorageMessage.textContent = "Saved budget settings could not be read; they are unavailable for this visit.";
  }
}

function saveBudgets() {
  try {
    window.localStorage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(budgets));
    budgetStorageMessage.textContent = "Budget settings saved in this browser.";
  } catch (error) {
    budgetStorageMessage.textContent = "Browser storage is unavailable, so budget settings may be lost when this page closes.";
  }
}

function buildCategoryBudgetFields() {
  const fields = categoriesByType.expense.map((category) => {
    const field = document.createElement("div");
    const label = document.createElement("label");
    const input = document.createElement("input");
    const inputId = `category-budget-${category.value}`;

    label.htmlFor = inputId;
    label.textContent = `${category.label} limit`;
    input.id = inputId;
    input.type = "number";
    input.min = "0.01";
    input.step = "0.01";
    input.placeholder = "No limit";
    input.dataset.category = category.value;
    input.setAttribute("aria-label", `${category.label} monthly spending limit`);
    input.addEventListener("input", () => input.setCustomValidity(""));
    field.append(label, input);
    return field;
  });

  categoryBudgetFields.replaceChildren(...fields);
}

function populateBudgetForm() {
  monthlyBudgetInput.value = budgets.monthly === null ? "" : budgets.monthly.toFixed(2);
  categoryBudgetFields.querySelectorAll("input[data-category]").forEach((input) => {
    const limit = budgets.categories[input.dataset.category];
    input.value = limit === undefined ? "" : limit.toFixed(2);
  });
}

function updateCategoryOptions(type, selectedValue) {
  const categories = categoriesByType[type];
  const options = categories.map((category) => {
    const option = document.createElement("option");
    option.value = category.value;
    option.textContent = category.label;
    return option;
  });
  categoryInput.replaceChildren(...options);

  if (selectedValue && categories.some((category) => category.value === selectedValue)) {
    categoryInput.value = selectedValue;
  }
}

function getCategoryLabel(type, value) {
  const category = categoriesByType[type].find((item) => item.value === value);
  return category ? category.label : "Other";
}

function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatMoney(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function moneyToCents(amount) {
  return Math.round(amount * 100);
}

function formatCents(cents) {
  return formatMoney(cents / 100);
}

function getCurrentMonthKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
}

function createActionButton(label, action, transactionId, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = transactionId;
  if (className) button.className = className;
  return button;
}

function renderDashboard() {
  const incomeCents = transactions
    .filter((transaction) => transaction.type === "income")
    .reduce((total, transaction) => total + moneyToCents(transaction.amount), 0);
  const expenseCents = transactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((total, transaction) => total + moneyToCents(transaction.amount), 0);
  const currentMonth = getCurrentMonthKey();
  const currentMonthExpenses = transactions.filter(
    (transaction) => transaction.type === "expense" && transaction.date.startsWith(currentMonth),
  );
  const monthlyExpenseCents = currentMonthExpenses.reduce(
    (total, transaction) => total + moneyToCents(transaction.amount),
    0,
  );

  document.querySelector("#total-income").textContent = formatCents(incomeCents);
  document.querySelector("#total-expenses").textContent = formatCents(expenseCents);
  document.querySelector("#total-balance").textContent = formatCents(incomeCents - expenseCents);
  document.querySelector("#monthly-spending").textContent = formatCents(monthlyExpenseCents);

  const spendingByCategory = currentMonthExpenses.reduce((totals, transaction) => {
    const category = transaction.category;
    totals[category] = (totals[category] || 0) + moneyToCents(transaction.amount);
    return totals;
  }, {});
  const categoryRows = Object.entries(spendingByCategory)
    .sort((first, second) => second[1] - first[1])
    .map(([category, cents]) => {
      const row = document.createElement("li");
      row.textContent = `${getCategoryLabel("expense", category)}: ${formatCents(cents)}`;
      return row;
    });

  if (categoryRows.length === 0) {
    const emptyMessage = document.createElement("li");
    emptyMessage.textContent = "No expenses this month yet.";
    categoryRows.push(emptyMessage);
  }
  categoryTotalsList.replaceChildren(...categoryRows);
}

function renderBudget() {
  budgetStatus.className = "";
  const currentMonth = getCurrentMonthKey();
  const currentMonthExpenses = transactions.filter(
    (transaction) => transaction.type === "expense" && transaction.date.startsWith(currentMonth),
  );
  const monthlySpentCents = currentMonthExpenses.reduce(
    (total, transaction) => total + moneyToCents(transaction.amount),
    0,
  );

  if (budgets.monthly === null) {
    budgetProgress.value = 0;
    budgetStatus.textContent = `${formatCents(monthlySpentCents)} spent this month. Set a monthly limit to see progress.`;
  } else {
    const limitCents = moneyToCents(budgets.monthly);
    const remainingCents = limitCents - monthlySpentCents;
    const usedPercent = (monthlySpentCents / limitCents) * 100;
    budgetProgress.value = Math.min(usedPercent, 100);

    if (remainingCents < 0) {
      budgetStatus.textContent = `Monthly limit exceeded by ${formatCents(Math.abs(remainingCents))}.`;
      budgetStatus.className = "budget-warning budget-exceeded";
    } else if (remainingCents === 0) {
      budgetStatus.textContent = `Monthly limit reached: ${formatCents(limitCents)} used.`;
      budgetStatus.className = "budget-warning";
    } else if (usedPercent >= 80) {
      budgetStatus.textContent = `Approaching monthly limit: ${formatCents(monthlySpentCents)} of ${formatCents(limitCents)} used; ${formatCents(remainingCents)} remains.`;
      budgetStatus.className = "budget-warning";
    } else {
      budgetStatus.textContent = `${formatCents(monthlySpentCents)} of ${formatCents(limitCents)} used; ${formatCents(remainingCents)} remains.`;
      budgetStatus.className = "";
    }
  }

  const categoryRows = Object.entries(budgets.categories).map(([category, limit]) => {
    const spentCents = currentMonthExpenses
      .filter((transaction) => transaction.category === category)
      .reduce((total, transaction) => total + moneyToCents(transaction.amount), 0);
    const limitCents = moneyToCents(limit);
    const remainingCents = limitCents - spentCents;
    const usedPercent = (spentCents / limitCents) * 100;
    const row = document.createElement("li");

    if (remainingCents < 0) {
      row.textContent = `${getCategoryLabel("expense", category)} limit exceeded by ${formatCents(Math.abs(remainingCents))}.`;
      row.className = "budget-exceeded";
    } else if (remainingCents === 0) {
      row.textContent = `${getCategoryLabel("expense", category)} limit reached: ${formatCents(limitCents)} used.`;
      row.className = "budget-warning";
    } else if (usedPercent >= 80) {
      row.textContent = `${getCategoryLabel("expense", category)}: approaching limit; ${formatCents(remainingCents)} remains.`;
      row.className = "budget-warning";
    } else {
      row.textContent = `${getCategoryLabel("expense", category)}: ${formatCents(spentCents)} of ${formatCents(limitCents)} used; ${formatCents(remainingCents)} remains.`;
    }

    return row;
  });

  if (categoryRows.length === 0) {
    const emptyMessage = document.createElement("li");
    emptyMessage.textContent = "No category limits set.";
    categoryRows.push(emptyMessage);
  }
  categoryBudgetStatus.replaceChildren(...categoryRows);
}

function getRecentMonthKeys(count) {
  const today = new Date();
  return Array.from({ length: count }, (_, index) => {
    const monthDate = new Date(today.getFullYear(), today.getMonth() - (count - index - 1), 1);
    const month = String(monthDate.getMonth() + 1).padStart(2, "0");
    return `${monthDate.getFullYear()}-${month}`;
  });
}

function getAllMonthKeys() {
  const transactionMonths = transactions.map((transaction) => transaction.date.slice(0, 7));
  const months = [...transactionMonths, getCurrentMonthKey()].sort();
  const [startYear, startMonth] = months[0].split("-").map(Number);
  const [endYear, endMonth] = months[months.length - 1].split("-").map(Number);
  const monthCount = (endYear - startYear) * 12 + endMonth - startMonth + 1;

  return Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(startYear, startMonth - 1 + index, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function getMonthTotal(monthKey, type) {
  const cents = transactions
    .filter((transaction) => transaction.type === type && transaction.date.startsWith(monthKey))
    .reduce((total, transaction) => total + moneyToCents(transaction.amount), 0);
  return cents / 100;
}

function getChartTheme() {
  const styles = window.getComputedStyle(document.body);
  return {
    text: styles.getPropertyValue("--chart-text").trim(),
    grid: styles.getPropertyValue("--chart-grid").trim(),
    sliceBorder: styles.getPropertyValue("--surface-soft").trim(),
  };
}

function applyChartTheme(chart, chartTheme) {
  chart.options.color = chartTheme.text;
  chart.options.plugins.legend.labels.color = chartTheme.text;

  if (chart.config.type === "bar") {
    chart.options.scales.x.ticks.color = chartTheme.text;
    chart.options.scales.x.grid.color = chartTheme.grid;
    chart.options.scales.y.ticks.color = chartTheme.text;
    chart.options.scales.y.grid.color = chartTheme.grid;
  } else if (chart.config.type === "doughnut") {
    chart.data.datasets[0].borderColor = chartTheme.sliceBorder;
  }
}

function renderCharts() {
  if (typeof Chart === "undefined") {
    chartLibraryMessage.hidden = false;
    chartLibraryMessage.textContent = "Charts could not load. Check your internet connection and refresh the page.";
    return;
  }
  chartLibraryMessage.hidden = true;
  const chartTheme = getChartTheme();

  const selectedPeriod = monthlyChartRange.value;
  const monthKeys = selectedPeriod === "all"
    ? getAllMonthKeys()
    : getRecentMonthKeys(Number(selectedPeriod));
  const monthLabels = monthKeys.map((monthKey) => {
    const [year, month] = monthKey.split("-").map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
  });
  const monthlyPeriodLabel = selectedPeriod === "all" ? "all time" : `last ${selectedPeriod} months`;
  monthlyChartTitle.textContent = `Income and expenses by month · ${monthlyPeriodLabel}`;
  monthlyChartCanvas.setAttribute("aria-label", `Bar chart comparing income and expenses for the ${monthlyPeriodLabel}`);
  const incomeByMonth = monthKeys.map((monthKey) => getMonthTotal(monthKey, "income"));
  const expensesByMonth = monthKeys.map((monthKey) => getMonthTotal(monthKey, "expense"));

  if (monthlyChart === null) {
    monthlyChart = new Chart(monthlyChartCanvas, {
      type: "bar",
      data: {
        labels: monthLabels,
        datasets: [
          {
            label: "Income",
            data: incomeByMonth,
            backgroundColor: "#24804f",
            borderRadius: 5,
          },
          {
            label: "Expenses",
            data: expensesByMonth,
            backgroundColor: "#c45b49",
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        color: chartTheme.text,
        scales: {
          x: {
            ticks: { color: chartTheme.text },
            grid: { color: chartTheme.grid },
          },
          y: {
            beginAtZero: true,
            ticks: { callback: (value) => formatMoney(value), color: chartTheme.text },
            grid: { color: chartTheme.grid },
          },
        },
        plugins: {
          legend: { position: "bottom", labels: { color: chartTheme.text } },
          tooltip: {
            callbacks: {
              label: (context) => `${context.dataset.label}: ${formatMoney(context.parsed.y)}`,
            },
          },
        },
      },
    });
    applyChartTheme(monthlyChart, chartTheme);
  } else {
    monthlyChart.data.labels = monthLabels;
    monthlyChart.data.datasets[0].data = incomeByMonth;
    monthlyChart.data.datasets[1].data = expensesByMonth;
    applyChartTheme(monthlyChart, chartTheme);
    monthlyChart.update();
  }

  const categoryPeriod = categoryChartRange.value;
  categoryChartMonthControl.hidden = categoryPeriod !== "month";
  categoryChartYearControl.hidden = categoryPeriod !== "year";
  let categoryPeriodLabel;
  let includedMonths = null;
  const currentMonth = getCurrentMonthKey();
  const selectedYear = categoryChartYear.value || String(new Date().getFullYear());
  const selectedMonth = categoryChartMonth.value || currentMonth;

  if (categoryPeriod === "all") {
    categoryPeriodLabel = "all time";
  } else if (categoryPeriod === "year") {
    categoryPeriodLabel = selectedYear;
  } else if (categoryPeriod === "current") {
    categoryPeriodLabel = `this month (${formatMonthLabel(currentMonth)})`;
  } else if (categoryPeriod === "month") {
    categoryPeriodLabel = formatMonthLabel(selectedMonth);
  } else {
    includedMonths = getRecentMonthKeys(Number(categoryPeriod));
    categoryPeriodLabel = `the last ${categoryPeriod} months`;
  }

  categoryChartTitle.textContent = `Expenses by category · ${categoryPeriodLabel}`;
  categoryChartCanvas.setAttribute("aria-label", `Doughnut chart showing expenses by category for ${categoryPeriodLabel}`);
  const periodExpenses = transactions.filter((transaction) => {
    if (transaction.type !== "expense") return false;
    if (categoryPeriod === "all") return true;
    if (categoryPeriod === "year") return transaction.date.startsWith(`${selectedYear}-`);
    if (categoryPeriod === "current") return transaction.date.startsWith(currentMonth);
    if (categoryPeriod === "month") return transaction.date.startsWith(selectedMonth);
    return includedMonths.includes(transaction.date.slice(0, 7));
  });
  const spendingByCategory = periodExpenses.reduce((totals, transaction) => {
    totals[transaction.category] = (totals[transaction.category] || 0) + moneyToCents(transaction.amount);
    return totals;
  }, {});
  const categoryEntries = Object.entries(spendingByCategory).sort((first, second) => second[1] - first[1]);

  if (categoryEntries.length === 0) {
    categoryChartEmpty.hidden = false;
    categoryChartEmpty.textContent = `No expense transactions found for ${categoryPeriodLabel}.`;
    categoryChartCanvas.hidden = true;
    if (categoryChart !== null) {
      categoryChart.destroy();
      categoryChart = null;
    }
    return;
  }

  categoryChartEmpty.hidden = true;
  categoryChartCanvas.hidden = false;
  const categoryLabels = categoryEntries.map(([category]) => getCategoryLabel("expense", category));
  const categoryValues = categoryEntries.map(([, cents]) => cents / 100);
  const categoryColors = ["#28664d", "#5b91a2", "#d89b45", "#9d6b9f", "#c45b49", "#79a85b", "#6474a4", "#9b8065"];

  if (categoryChart === null) {
    categoryChart = new Chart(categoryChartCanvas, {
      type: "doughnut",
      data: {
        labels: categoryLabels,
        datasets: [{
          label: "Expenses",
          data: categoryValues,
          backgroundColor: categoryColors,
          borderColor: chartTheme.sliceBorder,
          borderWidth: 3,
          hoverOffset: 5,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        color: chartTheme.text,
        plugins: {
          legend: { position: "bottom", labels: { color: chartTheme.text } },
          tooltip: {
            callbacks: {
              label: (context) => `${context.label}: ${formatMoney(context.parsed)}`,
            },
          },
        },
      },
    });
    applyChartTheme(categoryChart, chartTheme);
  } else {
    categoryChart.data.labels = categoryLabels;
    categoryChart.data.datasets[0].data = categoryValues;
    categoryChart.data.datasets[0].backgroundColor = categoryColors;
    applyChartTheme(categoryChart, chartTheme);
    categoryChart.update();
  }
}

function getVisibleTransactions() {
  const searchText = searchInput.value.trim().toLowerCase();
  const selectedType = typeFilter.value;
  const selectedCategory = categoryFilter.value;
  const selectedMonth = monthFilter.value;

  const matchingTransactions = transactions.filter((transaction) => {
    const matchesSearch = transaction.description.toLowerCase().includes(searchText);
    const matchesType = selectedType === "all" || transaction.type === selectedType;
    const matchesCategory = selectedCategory === "all" || transaction.category === selectedCategory;
    const matchesMonth = !selectedMonth || transaction.date.startsWith(selectedMonth);
    return matchesSearch && matchesType && matchesCategory && matchesMonth;
  });

  return matchingTransactions.sort((first, second) => {
    switch (sortSelect.value) {
      case "date-oldest":
        return first.date.localeCompare(second.date);
      case "amount-highest":
        return second.amount - first.amount;
      case "amount-lowest":
        return first.amount - second.amount;
      case "date-newest":
      default:
        return second.date.localeCompare(first.date);
    }
  });
}

function renderTransactions() {
  transactionList.replaceChildren();
  const visibleTransactions = getVisibleTransactions();

  if (visibleTransactions.length === 0) {
    const row = document.createElement("tr");
    const message = document.createElement("td");
    message.colSpan = 6;
    message.textContent = transactions.length === 0
      ? "No transactions yet. Add one above to get started."
      : "No transactions match these filters.";
    row.append(message);
    transactionList.append(row);
    return;
  }

  visibleTransactions.forEach((transaction) => {
    const row = document.createElement("tr");
    const descriptionCell = document.createElement("td");
    const categoryCell = document.createElement("td");
    const dateCell = document.createElement("td");
    const typeCell = document.createElement("td");
    const amountCell = document.createElement("td");
    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");

    descriptionCell.textContent = transaction.description;
    categoryCell.textContent = getCategoryLabel(transaction.type, transaction.category);
    dateCell.textContent = formatDate(transaction.date);
    typeCell.textContent = transaction.type === "income" ? "Income" : "Expense";
    amountCell.textContent = formatMoney(transaction.amount);
    actions.className = "row-actions";
    actions.append(
      createActionButton("Edit", "edit", transaction.id, "button-secondary"),
      createActionButton("Delete", "delete", transaction.id, "button-delete"),
    );
    actionsCell.append(actions);
    row.append(descriptionCell, categoryCell, dateCell, typeCell, amountCell, actionsCell);
    transactionList.append(row);
  });
}

function renderApp() {
  renderDashboard();
  renderBudget();
  renderTransactions();
  renderCharts();
}

function resetTransactionForm() {
  transactionForm.reset();
  delete transactionForm.dataset.editingId;
  formHeading.textContent = "Add a transaction";
  submitButton.textContent = "Add transaction";
  cancelEditButton.hidden = true;
  amountInput.setCustomValidity("");
  updateCategoryOptions(typeInput.value);
}

typeInput.addEventListener("change", () => {
  updateCategoryOptions(typeInput.value);
});

amountInput.addEventListener("input", () => {
  amountInput.setCustomValidity("");
});

transactionForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const amount = Number(amountInput.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    amountInput.setCustomValidity("Enter an amount greater than zero.");
    amountInput.reportValidity();
    return;
  }

  const formData = new FormData(transactionForm);
  const transactionDetails = {
    type: formData.get("type"),
    description: formData.get("description").trim(),
    category: formData.get("category"),
    amount,
    date: formData.get("date"),
    notes: formData.get("notes").trim(),
  };
  const editingId = Number(transactionForm.dataset.editingId);

  if (transactionForm.dataset.editingId) {
    const transaction = transactions.find((item) => item.id === editingId);
    if (transaction) Object.assign(transaction, transactionDetails);
  } else {
    transactions.push({ id: nextTransactionId, ...transactionDetails });
    nextTransactionId += 1;
  }

  saveTransactions();
  renderApp();
  resetTransactionForm();
});

monthlyBudgetInput.addEventListener("input", () => {
  monthlyBudgetInput.setCustomValidity("");
});

budgetForm.addEventListener("submit", (event) => {
  event.preventDefault();

  let monthlyLimit = null;
  if (monthlyBudgetInput.value !== "") {
    monthlyLimit = Number(monthlyBudgetInput.value);
    if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      monthlyBudgetInput.setCustomValidity("Enter a monthly limit greater than zero, or leave it blank.");
      monthlyBudgetInput.reportValidity();
      return;
    }
  }

  const categoryLimits = {};
  const categoryInputs = categoryBudgetFields.querySelectorAll("input[data-category]");
  for (const input of categoryInputs) {
    if (input.value === "") continue;

    const limit = Number(input.value);
    if (!Number.isFinite(limit) || limit <= 0) {
      input.setCustomValidity("Enter a limit greater than zero, or leave it blank.");
      input.reportValidity();
      return;
    }
    categoryLimits[input.dataset.category] = limit;
  }

  budgets.monthly = monthlyLimit;
  budgets.categories = categoryLimits;
  saveBudgets();
  renderBudget();
});

filterForm.addEventListener("submit", (event) => event.preventDefault());
[searchInput, typeFilter, categoryFilter, monthFilter, sortSelect].forEach((control) => {
  control.addEventListener(control === searchInput ? "input" : "change", renderTransactions);
});

monthlyChartRange.addEventListener("change", renderCharts);
categoryChartRange.addEventListener("change", renderCharts);
categoryChartMonth.addEventListener("change", renderCharts);
categoryChartYear.addEventListener("change", renderCharts);
themeToggle.addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark-theme");
  applyTheme(isDark);

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  } catch (error) {
    // Theme switching still works for this page even if browser storage is unavailable.
  }

  renderCharts();
});

cancelEditButton.addEventListener("click", resetTransactionForm);

transactionList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const transactionId = Number(button.dataset.id);
  const transactionIndex = transactions.findIndex((item) => item.id === transactionId);
  if (transactionIndex === -1) return;

  if (button.dataset.action === "delete") {
    transactions.splice(transactionIndex, 1);
    if (transactionForm.dataset.editingId === String(transactionId)) {
      resetTransactionForm();
    }
    saveTransactions();
    renderApp();
    return;
  }

  const transaction = transactions[transactionIndex];
  typeInput.value = transaction.type;
  updateCategoryOptions(transaction.type, transaction.category);
  transactionForm.elements.description.value = transaction.description;
  amountInput.value = transaction.amount;
  transactionForm.elements.date.value = transaction.date;
  transactionForm.elements.notes.value = transaction.notes;
  transactionForm.dataset.editingId = transaction.id;
  formHeading.textContent = "Edit transaction";
  submitButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  transactionForm.scrollIntoView({ behavior: "smooth", block: "center" });
  transactionForm.elements.description.focus();
});

buildCategoryBudgetFields();
loadTransactions();
loadBudgets();
loadThemePreference();
populateBudgetForm();
categoryChartMonth.value = getCurrentMonthKey();
categoryChartYear.value = String(new Date().getFullYear());
updateCategoryOptions(typeInput.value);
renderApp();
