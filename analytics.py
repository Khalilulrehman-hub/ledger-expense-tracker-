"""Pandas-based financial analytics, habit insights, and budget calculations."""

from datetime import date, datetime
from typing import Optional

import pandas as pd


def transactions_to_dataframe(rows: list[dict]) -> pd.DataFrame:
    """Convert raw SQLite transaction dictionaries into a typed Pandas DataFrame."""
    columns = ["id", "date", "type", "category", "description", "amount", "payment_method", "created_at"]
    if not rows:
        return pd.DataFrame(columns=columns)

    df = pd.DataFrame(rows)
    df["date"] = pd.to_datetime(df["date"])
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0.0)
    df["month"] = df["date"].dt.strftime("%Y-%m")
    return df


def calculate_summary_metrics(df: pd.DataFrame, month: Optional[str] = None) -> dict[str, float]:
    """Compute Total Income, Total Expenses, Net Balance, and Savings Rate (%)."""
    if df.empty:
        return {
            "total_income": 0.0,
            "total_expenses": 0.0,
            "net_balance": 0.0,
            "savings_rate": 0.0,
            "transaction_count": 0,
        }

    scoped = df[df["month"] == month] if month else df
    income = float(scoped.loc[scoped["type"] == "income", "amount"].sum())
    expenses = float(scoped.loc[scoped["type"] == "expense", "amount"].sum())
    net = income - expenses
    savings_rate = (net / income * 100.0) if income > 0 else 0.0

    return {
        "total_income": round(income, 2),
        "total_expenses": round(expenses, 2),
        "net_balance": round(net, 2),
        "savings_rate": round(savings_rate, 1),
        "transaction_count": int(len(scoped)),
    }


def pct_delta(current: float, previous: Optional[float]) -> Optional[float]:
    """Compute percentage change between current and previous values."""
    if previous is None or previous == 0:
        return None
    return round(((current - previous) / abs(previous)) * 100.0, 1)


def get_monthly_cashflow(df: pd.DataFrame) -> pd.DataFrame:
    """Aggregate monthly income, expenses, and net savings sorted chronologically."""
    if df.empty:
        return pd.DataFrame(columns=["month", "income", "expense", "net_savings"])

    grouped = (
        df.groupby(["month", "type"], as_index=False)["amount"]
        .sum()
        .pivot(index="month", columns="type", values="amount")
        .fillna(0.0)
        .reset_index()
    )
    if "income" not in grouped.columns:
        grouped["income"] = 0.0
    if "expense" not in grouped.columns:
        grouped["expense"] = 0.0

    grouped["net_savings"] = grouped["income"] - grouped["expense"]
    return grouped.sort_values("month").reset_index(drop=True)


def get_category_breakdown(
    df: pd.DataFrame,
    tx_type: str = "expense",
    month: Optional[str] = None,
) -> pd.DataFrame:
    """Return category totals and percentage share for income or expenses."""
    if df.empty:
        return pd.DataFrame(columns=["category", "amount", "share_pct", "count"])

    scoped = df[df["type"] == tx_type]
    if month:
        scoped = scoped[scoped["month"] == month]
    if scoped.empty:
        return pd.DataFrame(columns=["category", "amount", "share_pct", "count"])

    summary = (
        scoped.groupby("category", as_index=False)
        .agg(amount=("amount", "sum"), count=("amount", "count"))
        .sort_values("amount", ascending=False)
        .reset_index(drop=True)
    )
    total = float(summary["amount"].sum())
    summary["share_pct"] = (summary["amount"] / total * 100.0).round(1) if total > 0 else 0.0
    return summary


def get_budget_progress(
    df: pd.DataFrame,
    budgets: list[dict],
    month: str,
) -> pd.DataFrame:
    """Compare actual monthly category spending against configured budget limits."""
    cols = ["id", "category", "month", "monthly_limit", "spent", "remaining", "pct_used", "status"]
    if not budgets:
        return pd.DataFrame(columns=cols)

    budgets_df = pd.DataFrame(budgets)
    budgets_df = budgets_df[budgets_df["month"] == month].copy()
    if budgets_df.empty:
        return pd.DataFrame(columns=cols)

    if df.empty:
        spent_map: dict[str, float] = {}
    else:
        month_expenses = df[(df["type"] == "expense") & (df["month"] == month)]
        spent_map = month_expenses.groupby("category")["amount"].sum().to_dict()

    budgets_df["spent"] = budgets_df["category"].map(lambda cat: round(float(spent_map.get(cat, 0.0)), 2))
    budgets_df["remaining"] = (budgets_df["monthly_limit"] - budgets_df["spent"]).round(2)
    budgets_df["pct_used"] = (budgets_df["spent"] / budgets_df["monthly_limit"] * 100.0).round(1)

    def classify_status(pct: float) -> str:
        if pct > 100.0:
            return "Over Budget"
        if pct >= 80.0:
            return "Approaching"
        return "On Track"

    budgets_df["status"] = budgets_df["pct_used"].map(classify_status)
    return budgets_df.sort_values("pct_used", ascending=False).reset_index(drop=True)


def get_daily_spending_trend(df: pd.DataFrame, month: str) -> pd.DataFrame:
    """Compute daily and cumulative expenses for a specific YYYY-MM month."""
    if df.empty:
        return pd.DataFrame(columns=["date", "daily_spend", "cumulative_spend"])

    scoped = df[(df["type"] == "expense") & (df["month"] == month)].copy()
    if scoped.empty:
        return pd.DataFrame(columns=["date", "daily_spend", "cumulative_spend"])

    daily = (
        scoped.groupby("date", as_index=False)["amount"]
        .sum()
        .rename(columns={"amount": "daily_spend"})
        .sort_values("date")
        .reset_index(drop=True)
    )
    daily["cumulative_spend"] = daily["daily_spend"].cumsum().round(2)
    return daily


def get_weekday_breakdown(df: pd.DataFrame, month: Optional[str] = None) -> pd.DataFrame:
    """Aggregate total expenses by day of week (Sun-Sat)."""
    day_order = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    if df.empty:
        return pd.DataFrame({"day": day_order, "amount": [0.0] * 7})

    scoped = df[df["type"] == "expense"].copy()
    if month:
        scoped = scoped[scoped["month"] == month]
    if scoped.empty:
        return pd.DataFrame({"day": day_order, "amount": [0.0] * 7})

    scoped["day"] = scoped["date"].dt.strftime("%a")
    grouped = scoped.groupby("day")["amount"].sum().to_dict()
    return pd.DataFrame({"day": day_order, "amount": [round(float(grouped.get(d, 0.0)), 2) for d in day_order]})


def get_payment_breakdown(df: pd.DataFrame, month: Optional[str] = None) -> pd.DataFrame:
    """Aggregate expenses by payment method."""
    if df.empty:
        return pd.DataFrame(columns=["payment_method", "amount"])

    scoped = df[df["type"] == "expense"]
    if month:
        scoped = scoped[scoped["month"] == month]
    if scoped.empty:
        return pd.DataFrame(columns=["payment_method", "amount"])

    return (
        scoped.groupby("payment_method", as_index=False)["amount"]
        .sum()
        .sort_values("amount", ascending=False)
        .reset_index(drop=True)
    )


def get_habit_insights(df: pd.DataFrame, month: Optional[str] = None) -> dict:
    """Compute top spending category, average expense entry, and largest single expense."""
    breakdown = get_category_breakdown(df, tx_type="expense", month=month)
    top_category = breakdown.iloc[0].to_dict() if not breakdown.empty else None

    if df.empty:
        return {"top_category": None, "average_expense": 0.0, "largest_expense": None}

    scoped = df[df["type"] == "expense"]
    if month:
        scoped = scoped[scoped["month"] == month]
    if scoped.empty:
        return {"top_category": None, "average_expense": 0.0, "largest_expense": None}

    avg_expense = round(float(scoped["amount"].mean()), 2)
    largest_row = scoped.loc[scoped["amount"].idxmax()]
    largest_expense = {
        "description": str(largest_row["description"]),
        "category": str(largest_row["category"]),
        "amount": round(float(largest_row["amount"]), 2),
        "date": largest_row["date"].strftime("%Y-%m-%d"),
    }
    return {
        "top_category": top_category,
        "average_expense": avg_expense,
        "largest_expense": largest_expense,
    }


def months_until_target(target_date_str: Optional[str], reference: Optional[date] = None) -> Optional[int]:
    """Calculate remaining months until a goal's target date using datetime."""
    if not target_date_str:
        return None
    ref = reference or date.today()
    target = datetime.strptime(target_date_str, "%Y-%m-%d").date()
    diff_months = (target.year - ref.year) * 12 + (target.month - ref.month)
    return max(diff_months, 1)
