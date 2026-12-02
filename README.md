# LedgerFlow — Personal Expense Tracker

A complete, beginner-friendly personal finance application built with **Python**, **Streamlit**, **Pandas**, **SQLite**, **Plotly**, and **pytest**, paired with a live Node/React interactive web interface sharing the same SQLite database (`data/expense_tracker.db`).

## Features

- **Overview Dashboard**: Real-time summary KPIs (Total Income, Total Expenses, Net Balance, Savings Rate), monthly cashflow bar/line chart, and category breakdown donut chart.
- **Transaction Ledger**: Record, edit, delete, search, filter, and sort income & expense transactions with date validation (`datetime`).
- **Monthly Budgets**: Set category spending limits per month, track progress bars, daily safe-spend allowance, and over-budget alerts.
- **Savings Goals**: Create financial targets with target dates, track completion percentage, and log contributions.
- **Reports & Insights**: Daily cumulative spending trends, day-of-week habits, payment method breakdown, and CSV import/export.

## Project Structure

```text
├── app.py                  # Streamlit multi-page application entry point
├── tracker/
│   ├── __init__.py
│   ├── models.py           # Dataclasses, categories, and datetime validation helpers
│   ├── database.py         # SQLite persistence layer and sample data seeder
│   ├── analytics.py        # Pandas aggregations and financial calculations
│   └── charts.py           # Interactive Plotly chart builders
├── tests/
│   └── test_tracker.py     # pytest unit & integration tests
├── data/
│   └── expense_tracker.db  # Shared SQLite database (created automatically)
└── requirements.txt
```

## Running the Streamlit App

1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Launch Streamlit:
   ```bash
   streamlit run app.py
   ```
3. Run the automated test suite:
   ```bash
   pytest -v
   ```
