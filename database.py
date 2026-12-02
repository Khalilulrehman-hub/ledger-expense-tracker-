"""SQLite database persistence layer for transactions, budgets, and savings goals."""

from contextlib import contextmanager
import csv
from datetime import date, datetime, timedelta
import io
from pathlib import Path
import sqlite3
from typing import Iterator, Optional

from tracker.models import Budget, SavingsGoal, Transaction, validate_iso_date, validate_month

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "expense_tracker.db"


class ExpenseDatabase:
    """Manages SQLite connections, schema setup, and CRUD operations."""

    def __init__(self, db_path: Path | str = DEFAULT_DB_PATH) -> None:
        self.db_path = Path(db_path)
        self._is_memory = str(db_path) == ":memory:"
        self._memory_conn: Optional[sqlite3.Connection] = None
        if self._is_memory:
            self._memory_conn = sqlite3.connect(":memory:")
            self._memory_conn.row_factory = sqlite3.Row
        else:
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.initialize_schema()

    @contextmanager
    def _connection(self) -> Iterator[sqlite3.Connection]:
        """Provide a transactional SQLite connection with row dictionary access."""
        if self._is_memory and self._memory_conn is not None:
            conn = self._memory_conn
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            return

        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def initialize_schema(self) -> None:
        """Create required tables if they do not already exist."""
        with self._connection() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS transactions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    date TEXT NOT NULL,
                    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
                    category TEXT NOT NULL,
                    description TEXT NOT NULL,
                    amount REAL NOT NULL CHECK(amount > 0),
                    payment_method TEXT NOT NULL DEFAULT 'Debit Card',
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS budgets (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    category TEXT NOT NULL,
                    month TEXT NOT NULL,
                    monthly_limit REAL NOT NULL CHECK(monthly_limit > 0),
                    UNIQUE(category, month)
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS savings_goals (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    target_amount REAL NOT NULL CHECK(target_amount > 0),
                    current_amount REAL NOT NULL DEFAULT 0 CHECK(current_amount >= 0),
                    target_date TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                )
                """
            )

    # ------------------------------------------------------------------
    # Transactions CRUD
    # ------------------------------------------------------------------
    def add_transaction(self, tx: Transaction) -> int:
        """Insert a validated Transaction and return its new row ID."""
        now_iso = datetime.now().isoformat(timespec="seconds")
        with self._connection() as conn:
            cursor = conn.execute(
                """
                INSERT INTO transactions (date, type, category, description, amount, payment_method, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (tx.date, tx.tx_type, tx.category, tx.description, tx.amount, tx.payment_method, now_iso),
            )
            return int(cursor.lastrowid)

    def get_transactions(
        self,
        tx_type: Optional[str] = None,
        category: Optional[str] = None,
        month: Optional[str] = None,
        search: Optional[str] = None,
    ) -> list[dict]:
        """Fetch transactions ordered newest first with optional filters."""
        query = "SELECT id, date, type, category, description, amount, payment_method, created_at FROM transactions WHERE 1=1"
        params: list[object] = []

        if tx_type in ("income", "expense"):
            query += " AND type = ?"
            params.append(tx_type)
        if category:
            query += " AND category = ?"
            params.append(category)
        if month:
            normalized_month = validate_month(month)
            query += " AND substr(date, 1, 7) = ?"
            params.append(normalized_month)
        if search and search.strip():
            query += " AND (LOWER(description) LIKE ? OR LOWER(category) LIKE ?)"
            pattern = f"%{search.strip().lower()}%"
            params.extend([pattern, pattern])

        query += " ORDER BY date DESC, id DESC"
        with self._connection() as conn:
            rows = conn.execute(query, params).fetchall()
            return [dict(row) for row in rows]

    def get_transaction_by_id(self, tx_id: int) -> Optional[dict]:
        """Fetch a single transaction by its ID."""
        with self._connection() as conn:
            row = conn.execute(
                "SELECT id, date, type, category, description, amount, payment_method, created_at FROM transactions WHERE id = ?",
                (tx_id,),
            ).fetchone()
            return dict(row) if row is not None else None

    def clear_all_data(self) -> None:
        """Delete all transactions, budgets, and savings goals."""
        with self._connection() as conn:
            conn.execute("DELETE FROM transactions")
            conn.execute("DELETE FROM budgets")
            conn.execute("DELETE FROM savings_goals")

    def update_transaction(self, tx_id: int, tx: Transaction) -> bool:
        """Update an existing transaction by ID. Returns True if found."""
        with self._connection() as conn:
            cursor = conn.execute(
                """
                UPDATE transactions
                SET date = ?, type = ?, category = ?, description = ?, amount = ?, payment_method = ?
                WHERE id = ?
                """,
                (tx.date, tx.tx_type, tx.category, tx.description, tx.amount, tx.payment_method, tx_id),
            )
            return cursor.rowcount > 0

    def delete_transaction(self, tx_id: int) -> bool:
        """Delete a transaction by ID. Returns True if a row was removed."""
        with self._connection() as conn:
            cursor = conn.execute("DELETE FROM transactions WHERE id = ?", (tx_id,))
            return cursor.rowcount > 0

    # ------------------------------------------------------------------
    # Budgets CRUD
    # ------------------------------------------------------------------
    def upsert_budget(self, budget: Budget) -> int:
        """Create or update a monthly budget limit for a category."""
        with self._connection() as conn:
            conn.execute(
                """
                INSERT INTO budgets (category, month, monthly_limit)
                VALUES (?, ?, ?)
                ON CONFLICT(category, month) DO UPDATE SET monthly_limit = excluded.monthly_limit
                """,
                (budget.category, budget.month, budget.monthly_limit),
            )
            row = conn.execute(
                "SELECT id FROM budgets WHERE category = ? AND month = ?",
                (budget.category, budget.month),
            ).fetchone()
            return int(row["id"])

    def get_budgets(self, month: Optional[str] = None) -> list[dict]:
        """Fetch budgets, optionally filtered to a single YYYY-MM month."""
        with self._connection() as conn:
            if month:
                normalized_month = validate_month(month)
                rows = conn.execute(
                    "SELECT id, category, month, monthly_limit FROM budgets WHERE month = ? ORDER BY category ASC",
                    (normalized_month,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT id, category, month, monthly_limit FROM budgets ORDER BY month DESC, category ASC"
                ).fetchall()
            return [dict(row) for row in rows]

    def delete_budget(self, budget_id: int) -> bool:
        """Delete a budget entry by ID."""
        with self._connection() as conn:
            cursor = conn.execute("DELETE FROM budgets WHERE id = ?", (budget_id,))
            return cursor.rowcount > 0

    # ------------------------------------------------------------------
    # Savings Goals CRUD
    # ------------------------------------------------------------------
    def add_savings_goal(self, goal: SavingsGoal) -> int:
        """Create a new savings goal."""
        now_iso = datetime.now().isoformat(timespec="seconds")
        with self._connection() as conn:
            cursor = conn.execute(
                """
                INSERT INTO savings_goals (name, target_amount, current_amount, target_date, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (goal.name, goal.target_amount, goal.current_amount, goal.target_date, now_iso),
            )
            return int(cursor.lastrowid)

    def get_savings_goals(self) -> list[dict]:
        """Return all savings goals ordered by creation."""
        with self._connection() as conn:
            rows = conn.execute(
                "SELECT id, name, target_amount, current_amount, target_date, created_at FROM savings_goals ORDER BY id ASC"
            ).fetchall()
            return [dict(row) for row in rows]

    def contribute_to_goal(self, goal_id: int, amount: float) -> bool:
        """Add (or subtract if negative, clamped at 0) funds toward a savings goal."""
        if float(amount) == 0:
            raise ValueError("Contribution amount cannot be zero.")
        with self._connection() as conn:
            cursor = conn.execute(
                """
                UPDATE savings_goals
                SET current_amount = MAX(0, ROUND(current_amount + ?, 2))
                WHERE id = ?
                """,
                (float(amount), goal_id),
            )
            return cursor.rowcount > 0

    def delete_savings_goal(self, goal_id: int) -> bool:
        """Delete a savings goal by ID."""
        with self._connection() as conn:
            cursor = conn.execute("DELETE FROM savings_goals WHERE id = ?", (goal_id,))
            return cursor.rowcount > 0

    # ------------------------------------------------------------------
    # CSV Export / Import & Sample Seeding
    # ------------------------------------------------------------------
    def export_transactions_csv(self, month: Optional[str] = None) -> str:
        """Export transactions as a clean UTF-8 CSV string."""
        rows = self.get_transactions(month=month)
        output = io.StringIO()
        writer = csv.DictWriter(
            output,
            fieldnames=["date", "type", "category", "description", "amount", "payment_method"],
        )
        writer.writeheader()
        for row in rows:
            writer.writerow(
                {
                    "date": row["date"],
                    "type": row["type"],
                    "category": row["category"],
                    "description": row["description"],
                    "amount": f"{row['amount']:.2f}",
                    "payment_method": row["payment_method"],
                }
            )
        return output.getvalue()

    def import_transactions_csv(self, csv_text: str) -> int:
        """Import transactions from a CSV string. Returns number of inserted rows."""
        reader = csv.DictReader(io.StringIO(csv_text.strip()))
        inserted = 0
        for row in reader:
            tx = Transaction(
                date=validate_iso_date(row["date"]),
                tx_type=row["type"].strip().lower(),
                category=row["category"].strip(),
                description=row["description"].strip(),
                amount=float(row["amount"]),
                payment_method=(row.get("payment_method") or "Debit Card").strip(),
            )
            self.add_transaction(tx)
            inserted += 1
        return inserted

    def seed_sample_data(self, reference_date: Optional[date] = None, force: bool = False) -> bool:
        """Populate realistic 4-month personal finance sample data if database is empty."""
        if not force and self.get_transactions():
            return False

        if force:
            with self._connection() as conn:
                conn.execute("DELETE FROM transactions")
                conn.execute("DELETE FROM budgets")
                conn.execute("DELETE FROM savings_goals")

        today = reference_date or date.today()
        # Generate 4 months ending in today's month
        months: list[date] = []
        year, month = today.year, today.month
        for _ in range(4):
            months.append(date(year, month, 1))
            month -= 1
            if month == 0:
                month = 12
                year -= 1
        months.reverse()

        for idx, m_start in enumerate(months):
            max_day = today.day if (m_start.year == today.year and m_start.month == today.month) else 28

            def d(day_num: int) -> str:
                clamped = min(day_num, max_day)
                return m_start.replace(day=clamped).isoformat()

            self.add_transaction(Transaction(d(1), "income", "Salary", "Monthly Net Payroll", 5400.00, "Bank Transfer"))
            if idx % 2 == 0:
                self.add_transaction(Transaction(d(12), "income", "Freelance", "UX Audit Retainer", 850.00, "Bank Transfer"))
            else:
                self.add_transaction(Transaction(d(15), "income", "Investments", "Quarterly Index Dividend", 320.00, "Bank Transfer"))

            self.add_transaction(Transaction(d(1), "expense", "Housing & Rent", "Apartment Lease", 1650.00, "Bank Transfer"))
            self.add_transaction(Transaction(d(3), "expense", "Utilities & Bills", "Electric & Fiber Internet", 168.40, "Debit Card"))
            self.add_transaction(Transaction(d(4), "expense", "Groceries", "Trader Joe's Weekly Run", 142.85, "Credit Card"))
            if max_day >= 10:
                self.add_transaction(Transaction(d(9), "expense", "Subscriptions", "Cloud Storage & Music Plan", 29.99, "Credit Card"))
                self.add_transaction(Transaction(d(10), "expense", "Transportation", "City Transit & Fuel", 94.50, "Debit Card"))
            if max_day >= 14:
                self.add_transaction(Transaction(d(13), "expense", "Dining Out", "Bistro Dinner with Friends", 76.20, "Credit Card"))
                self.add_transaction(Transaction(d(14), "expense", "Groceries", "Whole Foods Market", 164.10, "Credit Card"))
            if max_day >= 19:
                self.add_transaction(Transaction(d(17), "expense", "Healthcare", "Pharmacy & Dental Copay", 62.00, "Debit Card"))
                self.add_transaction(Transaction(d(19), "expense", "Entertainment", "Cinema & Concert Tickets", 88.00, "Digital Wallet"))
            if max_day >= 24:
                self.add_transaction(Transaction(d(22), "expense", "Shopping", "Running Shoes & Apparel", 134.50, "Credit Card"))
                self.add_transaction(Transaction(d(25), "expense", "Groceries", "Neighborhood Co-op", 118.40, "Debit Card"))
                self.add_transaction(Transaction(d(27), "expense", "Dining Out", "Weekend Coffee & Brunch", 48.75, "Digital Wallet"))

            month_key = m_start.strftime("%Y-%m")
            default_budgets = {
                "Housing & Rent": 1700.0,
                "Groceries": 500.0,
                "Dining Out": 200.0,
                "Transportation": 180.0,
                "Utilities & Bills": 220.0,
                "Entertainment": 150.0,
                "Shopping": 200.0,
                "Subscriptions": 60.0,
            }
            for cat, limit_val in default_budgets.items():
                self.upsert_budget(Budget(cat, month_key, limit_val))

        self.add_savings_goal(
            SavingsGoal(
                name="Emergency Fund (6 Months)",
                target_amount=15000.0,
                current_amount=9850.0,
                target_date=(today + timedelta(days=240)).isoformat(),
            )
        )
        self.add_savings_goal(
            SavingsGoal(
                name="Autumn Kyoto Travel Fund",
                target_amount=4200.0,
                current_amount=2650.0,
                target_date=(today + timedelta(days=180)).isoformat(),
            )
        )
        self.add_savings_goal(
            SavingsGoal(
                name="Home Studio Upgrade",
                target_amount=2400.0,
                current_amount=1450.0,
                target_date=(today + timedelta(days=90)).isoformat(),
            )
        )
        return True
