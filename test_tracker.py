"""Automated tests for LedgerFlow models, SQLite database, and analytics."""

from datetime import date
import unittest

from tracker.database import ExpenseDatabase
from tracker.models import (
    Budget,
    SavingsGoal,
    Transaction,
    format_money,
    format_month_label,
    get_previous_month_key,
    validate_iso_date,
    validate_month,
)

try:
    import pandas as pd
    from tracker.analytics import (
        calculate_summary_metrics,
        get_budget_progress,
        get_category_breakdown,
        get_habit_insights,
        get_monthly_cashflow,
        get_payment_breakdown,
        get_weekday_breakdown,
        pct_delta,
        transactions_to_dataframe,
    )
    HAS_PANDAS = True
except ImportError:
    HAS_PANDAS = False


class TestModelsValidation(unittest.TestCase):
    def test_valid_iso_date_and_month(self) -> None:
        self.assertEqual(validate_iso_date("2026-11-21"), "2026-11-21")
        self.assertEqual(validate_month("2026-11"), "2026-11")
        self.assertEqual(get_previous_month_key("2026-01"), "2025-12")
        self.assertEqual(format_month_label("2026-11"), "November 2026")
        self.assertEqual(format_money(1234.5, "USD"), "$1,234.50")
        self.assertEqual(format_money(-50.0, "EUR"), "-€50.00")

    def test_invalid_date_raises_value_error(self) -> None:
        with self.assertRaises(ValueError):
            validate_iso_date("21-11-2026")
        with self.assertRaises(ValueError):
            validate_month("2026/11")

    def test_transaction_validation(self) -> None:
        tx = Transaction("2026-11-10", "expense", "Groceries", "Market", 45.678)
        self.assertEqual(tx.amount, 45.68)
        with self.assertRaises(ValueError):
            Transaction("2026-11-10", "transfer", "Groceries", "Bad", 10.0)
        with self.assertRaises(ValueError):
            Transaction("2026-11-10", "expense", "Groceries", "Zero", 0.0)


class TestExpenseDatabase(unittest.TestCase):
    def setUp(self) -> None:
        self.db = ExpenseDatabase(":memory:")

    def test_transaction_crud_and_filtering(self) -> None:
        tx_id = self.db.add_transaction(
            Transaction("2026-11-05", "income", "Salary", "Monthly Pay", 5000.0, "Bank Transfer")
        )
        self.db.add_transaction(
            Transaction("2026-11-06", "expense", "Groceries", "Whole Foods", 125.50, "Credit Card")
        )

        fetched = self.db.get_transaction_by_id(tx_id)
        self.assertIsNotNone(fetched)
        self.assertEqual(fetched["description"], "Monthly Pay")

        all_tx = self.db.get_transactions()
        self.assertEqual(len(all_tx), 2)

        only_food = self.db.get_transactions(search="whole")
        self.assertEqual(len(only_food), 1)
        self.assertEqual(only_food[0]["category"], "Groceries")

        updated = self.db.update_transaction(
            tx_id,
            Transaction("2026-11-05", "income", "Salary", "Updated Pay", 5200.0, "Bank Transfer"),
        )
        self.assertTrue(updated)
        self.assertEqual(self.db.get_transactions(tx_type="income")[0]["amount"], 5200.0)

        self.assertTrue(self.db.delete_transaction(tx_id))
        self.assertEqual(len(self.db.get_transactions()), 1)

    def test_budget_upsert_delete_and_savings_goals(self) -> None:
        budget_id = self.db.upsert_budget(Budget("Groceries", "2026-11", 400.0))
        self.db.upsert_budget(Budget("Groceries", "2026-11", 550.0))
        budgets = self.db.get_budgets("2026-11")
        self.assertEqual(len(budgets), 1)
        self.assertEqual(budgets[0]["monthly_limit"], 550.0)
        self.assertTrue(self.db.delete_budget(budget_id))
        self.assertEqual(len(self.db.get_budgets("2026-11")), 0)

        goal_id = self.db.add_savings_goal(SavingsGoal("Emergency Fund", 10000.0, 2000.0, "2027-06-01"))
        self.assertTrue(self.db.contribute_to_goal(goal_id, 500.0))
        goals = self.db.get_savings_goals()
        self.assertEqual(goals[0]["current_amount"], 2500.0)
        self.assertTrue(self.db.delete_savings_goal(goal_id))
        self.assertEqual(len(self.db.get_savings_goals()), 0)

    def test_csv_roundtrip_seeder_and_clear(self) -> None:
        seeded = self.db.seed_sample_data(reference_date=date(2026, 11, 21))
        self.assertTrue(seeded)
        initial_count = len(self.db.get_transactions())
        self.assertGreater(initial_count, 20)

        csv_data = self.db.export_transactions_csv()
        fresh_db = ExpenseDatabase(":memory:")
        imported_count = fresh_db.import_transactions_csv(csv_data)
        self.assertEqual(imported_count, initial_count)

        self.db.clear_all_data()
        self.assertEqual(len(self.db.get_transactions()), 0)
        self.assertEqual(len(self.db.get_budgets()), 0)
        self.assertEqual(len(self.db.get_savings_goals()), 0)


@unittest.skipUnless(HAS_PANDAS, "Pandas not installed in current test environment")
class TestAnalytics(unittest.TestCase):
    def test_summary_habits_and_budget_progress(self) -> None:
        db = ExpenseDatabase(":memory:")
        db.add_transaction(Transaction("2026-11-01", "income", "Salary", "Payroll", 4000.0, "Bank Transfer"))
        db.add_transaction(Transaction("2026-11-02", "expense", "Groceries", "Supermarket", 450.0, "Credit Card"))
        db.add_transaction(Transaction("2026-11-03", "expense", "Dining Out", "Dinner", 250.0, "Debit Card"))
        db.upsert_budget(Budget("Groceries", "2026-11", 500.0))
        db.upsert_budget(Budget("Dining Out", "2026-11", 200.0))

        df = transactions_to_dataframe(db.get_transactions())
        metrics = calculate_summary_metrics(df, month="2026-11")
        self.assertEqual(metrics["total_income"], 4000.0)
        self.assertEqual(metrics["total_expenses"], 700.0)
        self.assertEqual(metrics["net_balance"], 3300.0)
        self.assertEqual(metrics["savings_rate"], 82.5)
        self.assertEqual(pct_delta(4400.0, 4000.0), 10.0)

        cashflow = get_monthly_cashflow(df)
        self.assertEqual(len(cashflow), 1)

        breakdown = get_category_breakdown(df, tx_type="expense", month="2026-11")
        self.assertEqual(breakdown.iloc[0]["category"], "Groceries")

        weekday = get_weekday_breakdown(df, month="2026-11")
        self.assertEqual(len(weekday), 7)

        payment = get_payment_breakdown(df, month="2026-11")
        self.assertEqual(len(payment), 2)

        insights = get_habit_insights(df, month="2026-11")
        self.assertEqual(insights["average_expense"], 350.0)
        self.assertEqual(insights["largest_expense"]["description"], "Supermarket")

        progress = get_budget_progress(df, db.get_budgets("2026-11"), month="2026-11")
        statuses = dict(zip(progress["category"], progress["status"]))
        self.assertEqual(statuses["Groceries"], "Approaching")
        self.assertEqual(statuses["Dining Out"], "Over Budget")


if __name__ == "__main__":
    unittest.main()
