"""Data models, domain constants, currency formatting, and date validation helpers."""

from dataclasses import dataclass
from datetime import date, datetime
from typing import Optional

INCOME_CATEGORIES: list[str] = [
    "Salary",
    "Freelance",
    "Investments",
    "Side Hustle",
    "Refunds",
    "Other Income",
]

EXPENSE_CATEGORIES: list[str] = [
    "Housing & Rent",
    "Groceries",
    "Dining Out",
    "Transportation",
    "Utilities & Bills",
    "Healthcare",
    "Entertainment",
    "Shopping",
    "Travel",
    "Subscriptions",
    "Education",
    "Other Expense",
]

PAYMENT_METHODS: list[str] = [
    "Debit Card",
    "Credit Card",
    "Bank Transfer",
    "Cash",
    "Digital Wallet",
]

CATEGORY_COLORS: dict[str, str] = {
    "Housing & Rent": "#0F766E",
    "Groceries": "#0284C7",
    "Dining Out": "#D97706",
    "Transportation": "#4F46E5",
    "Utilities & Bills": "#0891B2",
    "Healthcare": "#DC2626",
    "Entertainment": "#7C3AED",
    "Shopping": "#DB2777",
    "Travel": "#059669",
    "Subscriptions": "#6366F1",
    "Education": "#2563EB",
    "Other Expense": "#64748B",
}

CURRENCY_SYMBOLS: dict[str, str] = {
    "USD": "$",
    "EUR": "€",
    "GBP": "£",
    "INR": "₹",
}


def format_money(amount: float, currency: str = "USD") -> str:
    """Format a numeric amount with the selected currency symbol."""
    symbol = CURRENCY_SYMBOLS.get(currency, "$")
    if amount < 0:
        return f"-{symbol}{abs(amount):,.2f}"
    return f"{symbol}{amount:,.2f}"


def validate_iso_date(date_str: str) -> str:
    """Validate and normalize a YYYY-MM-DD date string using datetime."""
    try:
        parsed = datetime.strptime(date_str.strip(), "%Y-%m-%d").date()
        return parsed.isoformat()
    except ValueError as exc:
        raise ValueError(f"Invalid date '{date_str}'. Expected YYYY-MM-DD format.") from exc


def validate_month(month_str: str) -> str:
    """Validate and normalize a YYYY-MM month string using datetime."""
    try:
        parsed = datetime.strptime(month_str.strip(), "%Y-%m")
        return parsed.strftime("%Y-%m")
    except ValueError as exc:
        raise ValueError(f"Invalid month '{month_str}'. Expected YYYY-MM format.") from exc


def format_month_label(month_key: str) -> str:
    """Convert YYYY-MM (or 'all') into a human-readable month label."""
    if month_key == "all" or month_key == "All Months":
        return "All Months"
    parsed = datetime.strptime(validate_month(month_key), "%Y-%m")
    return parsed.strftime("%B %Y")


def get_previous_month_key(month_key: str) -> str:
    """Return the YYYY-MM string immediately preceding the given month."""
    parsed = datetime.strptime(validate_month(month_key), "%Y-%m")
    year = parsed.year
    month = parsed.month - 1
    if month == 0:
        month = 12
        year -= 1
    return f"{year:04d}-{month:02d}"


def current_month_str(reference_date: Optional[date] = None) -> str:
    """Return the current YYYY-MM string."""
    target = reference_date or date.today()
    return target.strftime("%Y-%m")


@dataclass
class Transaction:
    """Represents a single income or expense entry."""

    date: str
    tx_type: str
    category: str
    description: str
    amount: float
    payment_method: str = "Debit Card"
    id: Optional[int] = None
    created_at: Optional[str] = None

    def __post_init__(self) -> None:
        self.date = validate_iso_date(self.date)
        if self.tx_type not in ("income", "expense"):
            raise ValueError("Transaction type must be 'income' or 'expense'.")
        if not self.category or not self.category.strip():
            raise ValueError("Category is required.")
        self.category = self.category.strip()
        if not self.description or not self.description.strip():
            raise ValueError("Description is required.")
        self.description = self.description.strip()
        if float(self.amount) <= 0:
            raise ValueError("Amount must be greater than zero.")
        self.amount = round(float(self.amount), 2)
        self.payment_method = self.payment_method.strip() or "Debit Card"


@dataclass
class Budget:
    """Represents a monthly spending limit for an expense category."""

    category: str
    month: str
    monthly_limit: float
    id: Optional[int] = None

    def __post_init__(self) -> None:
        if not self.category or not self.category.strip():
            raise ValueError("Budget category is required.")
        self.category = self.category.strip()
        self.month = validate_month(self.month)
        if float(self.monthly_limit) <= 0:
            raise ValueError("Monthly budget limit must be greater than zero.")
        self.monthly_limit = round(float(self.monthly_limit), 2)


@dataclass
class SavingsGoal:
    """Represents a long-term savings target."""

    name: str
    target_amount: float
    current_amount: float = 0.0
    target_date: Optional[str] = None
    id: Optional[int] = None
    created_at: Optional[str] = None

    def __post_init__(self) -> None:
        if not self.name or not self.name.strip():
            raise ValueError("Goal name is required.")
        self.name = self.name.strip()
        if float(self.target_amount) <= 0:
            raise ValueError("Target amount must be greater than zero.")
        self.target_amount = round(float(self.target_amount), 2)
        if float(self.current_amount) < 0:
            raise ValueError("Current saved amount cannot be negative.")
        self.current_amount = round(float(self.current_amount), 2)
        if self.target_date:
            self.target_date = validate_iso_date(self.target_date)
