"""LedgerFlow — Personal Expense Tracker (Streamlit Application)."""

from datetime import date, datetime

import pandas as pd
import streamlit as st

from tracker.analytics import (
    calculate_summary_metrics,
    get_budget_progress,
    get_category_breakdown,
    pct_delta,
    transactions_to_dataframe,
)
from tracker.charts import (
    build_budget_comparison_chart,
    build_category_donut,
)
from tracker.database import ExpenseDatabase
from tracker.models import (
    CURRENCY_SYMBOLS,
    EXPENSE_CATEGORIES,
    INCOME_CATEGORIES,
    PAYMENT_METHODS,
    Budget,
    Transaction,
    current_month_str,
    format_money,
    format_month_label,
    get_previous_month_key,
)

st.set_page_config(
    page_title="LedgerFlow — Personal Expense Tracker",
    page_icon="💳",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Clean typography, tabular numerals, and subtle card styling
st.markdown(
    """
    <style>
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@600;700&display=swap');
        html, body, [class*="css"] {
            font-family: 'DM Sans', sans-serif;
            color: #0F172A;
        }
        h1, h2, h3 {
            font-family: 'Plus Jakarta Sans', sans-serif;
            letter-spacing: -0.02em;
        }
        [data-testid="stMetricValue"] {
            font-family: 'JetBrains Mono', monospace;
            font-variant-numeric: tabular-nums;
        }
        .stApp {
            background-color: #F8FAFC;
        }
        div[data-testid="stMetric"] {
            background-color: #FFFFFF;
            border: 1px solid #E2E8F0;
            border-radius: 10px;
            padding: 16px 20px;
        }
    </style>
    """,
    unsafe_allow_html=True,
)


@st.cache_resource
def get_db() -> ExpenseDatabase:
    db = ExpenseDatabase()
    db.seed_sample_data()
    return db


db = get_db()
all_rows = db.get_transactions()
df_all = transactions_to_dataframe(all_rows)

# ------------------------------------------------------------------------------
# Sidebar Navigation, Reporting Period, Currency & Quick Add
# ------------------------------------------------------------------------------
st.sidebar.title("LedgerFlow")
st.sidebar.caption("Personal Finance Workspace")

page = st.sidebar.radio(
    "Navigation",
    options=[
        "Overview Dashboard",
        "Transactions",
        "Budgets",
    ],
)

st.sidebar.divider()

available_months = sorted(df_all["month"].unique().tolist(), reverse=True) if not df_all.empty else [current_month_str()]
period_options = ["all"] + available_months
selected_period = st.sidebar.selectbox(
    "Reporting Period",
    options=period_options,
    index=1 if available_months else 0,
    format_func=format_month_label,
)
active_month = None if selected_period == "all" else selected_period
budget_target_month = active_month or (available_months[0] if available_months else current_month_str())

currency = st.sidebar.selectbox("Display Currency", options=list(CURRENCY_SYMBOLS.keys()), index=0)
symbol = CURRENCY_SYMBOLS[currency]

st.sidebar.divider()
with st.sidebar.expander("Quick Record Transaction", expanded=False):
    with st.form("sidebar_quick_add", clear_on_submit=True):
        q_type = st.selectbox("Type", ["expense", "income"])
        q_date = st.date_input("Date", value=date.today())
        q_cat = st.selectbox("Category", EXPENSE_CATEGORIES if q_type == "expense" else INCOME_CATEGORIES)
        q_desc = st.text_input("Description", placeholder="e.g. Trader Joe's Groceries")
        q_amount = st.number_input(f"Amount ({symbol})", min_value=0.01, step=5.0, format="%.2f")
        q_method = st.selectbox("Payment Method", PAYMENT_METHODS)
        if st.form_submit_button("Save Transaction", use_container_width=True):
            try:
                db.add_transaction(
                    Transaction(
                        date=q_date.isoformat(),
                        tx_type=q_type,
                        category=q_cat,
                        description=q_desc,
                        amount=q_amount,
                        payment_method=q_method,
                    )
                )
                st.success("Transaction saved.")
                st.rerun()
            except ValueError as err:
                st.error(str(err))


# ==============================================================================
# 1. Overview Dashboard
# ==============================================================================
if page == "Overview Dashboard":
    st.title("Financial Overview")
    st.caption(f"Personal Finance / Overview · {format_month_label(selected_period)}")

    metrics = calculate_summary_metrics(df_all, month=active_month)
    prev_metrics = None
    if active_month:
        prev_key = get_previous_month_key(active_month)
        if not df_all.empty and (df_all["month"] == prev_key).any():
            prev_metrics = calculate_summary_metrics(df_all, month=prev_key)

    inc_delta = pct_delta(metrics["total_income"], prev_metrics["total_income"] if prev_metrics else None)
    exp_delta = pct_delta(metrics["total_expenses"], prev_metrics["total_expenses"] if prev_metrics else None)
    net_delta = pct_delta(metrics["net_balance"], prev_metrics["net_balance"] if prev_metrics else None)

    c1, c2, c3, c4 = st.columns(4)
    c1.metric(
        "Total Income",
        format_money(metrics["total_income"], currency),
        delta=f"{inc_delta:+.1f}% vs prev" if inc_delta is not None else None,
    )
    c2.metric(
        "Total Expenses",
        format_money(metrics["total_expenses"], currency),
        delta=f"{exp_delta:+.1f}% vs prev" if exp_delta is not None else None,
        delta_color="inverse",
    )
    c3.metric(
        "Net Balance",
        format_money(metrics["net_balance"], currency),
        delta=f"{net_delta:+.1f}% vs prev" if net_delta is not None else None,
    )
    c4.metric(
        "Savings Rate",
        f"{metrics['savings_rate']:.1f}%",
        delta=f"{metrics['transaction_count']} entries",
        delta_color="off",
    )

    col_left, col_right = st.columns([1.25, 1.0])
    with col_left:
        st.subheader("Expense Breakdown")
        cat_df = get_category_breakdown(df_all, tx_type="expense", month=active_month)
        st.plotly_chart(build_category_donut(cat_df, currency_symbol=symbol), use_container_width=True)

    with col_right:
        st.subheader(f"Budget Watchlist ({format_month_label(budget_target_month)})")
        budgets = db.get_budgets(month=budget_target_month)
        progress_df = get_budget_progress(df_all, budgets, month=budget_target_month)
        if progress_df.empty:
            st.info(f"No category budgets configured for {format_month_label(budget_target_month)}.")
        else:
            for _, row in progress_df.head(5).iterrows():
                pct_val = min(float(row["pct_used"]) / 100.0, 1.0)
                st.markdown(
                    f"**{row['category']}** — {format_money(row['spent'], currency)} / "
                    f"{format_money(row['monthly_limit'], currency)} · **{row['status']}** ({row['pct_used']:.0f}%)"
                )
                st.progress(pct_val)

    st.subheader("Recent Transactions")
    recent_rows = db.get_transactions(month=active_month)[:6]
    if recent_rows:
        recent_df = pd.DataFrame(recent_rows)[["date", "type", "category", "description", "payment_method", "amount"]]
        st.dataframe(recent_df, use_container_width=True, hide_index=True)
    else:
        st.info("No transactions recorded for this period yet.")


# ==============================================================================
# 2. Transactions Ledger (Add, Filter, Sort, Edit, Delete)
# ==============================================================================
elif page == "Transactions":
    st.title("Transactions Ledger")
    st.caption(f"Personal Finance / Transactions · {format_month_label(selected_period)}")

    with st.expander("Record New Transaction", expanded=False):
        with st.form("add_tx_form", clear_on_submit=True):
            f1, f2, f3 = st.columns(3)
            tx_type = f1.selectbox("Type", ["expense", "income"])
            tx_date = f2.date_input("Date", value=date.today())
            tx_amount = f3.number_input(f"Amount ({symbol})", min_value=0.01, step=10.0, format="%.2f")

            f4, f5, f6 = st.columns(3)
            cat_options = EXPENSE_CATEGORIES if tx_type == "expense" else INCOME_CATEGORIES
            tx_cat = f4.selectbox("Category", cat_options)
            tx_method = f5.selectbox("Payment Method", PAYMENT_METHODS)
            tx_desc = f6.text_input("Description", placeholder="Merchant or note")

            if st.form_submit_button("Save Transaction", type="primary"):
                try:
                    db.add_transaction(
                        Transaction(
                            date=tx_date.isoformat(),
                            tx_type=tx_type,
                            category=tx_cat,
                            description=tx_desc,
                            amount=tx_amount,
                            payment_method=tx_method,
                        )
                    )
                    st.success("Transaction recorded.")
                    st.rerun()
                except ValueError as err:
                    st.error(str(err))

    flt1, flt2, flt3, flt4 = st.columns([2, 1, 1, 1.2])
    search_query = flt1.text_input("Search description or category", "")
    filter_type = flt2.selectbox("Type", ["All", "expense", "income"])
    filter_cat = flt3.selectbox("Category", ["All"] + sorted(set(EXPENSE_CATEGORIES + INCOME_CATEGORIES)))
    sort_option = flt4.selectbox("Sort By", ["Date (Newest)", "Date (Oldest)", "Amount (Highest)", "Amount (Lowest)"])

    filtered = db.get_transactions(
        tx_type=None if filter_type == "All" else filter_type,
        category=None if filter_cat == "All" else filter_cat,
        month=active_month,
        search=search_query,
    )

    if filtered:
        if sort_option == "Date (Oldest)":
            filtered.sort(key=lambda r: (r["date"], r["id"]))
        elif sort_option == "Amount (Highest)":
            filtered.sort(key=lambda r: r["amount"], reverse=True)
        elif sort_option == "Amount (Lowest)":
            filtered.sort(key=lambda r: r["amount"])

        inflow = sum(r["amount"] for r in filtered if r["type"] == "income")
        outflow = sum(r["amount"] for r in filtered if r["type"] == "expense")
        st.caption(
            f"Showing {len(filtered)} entries · Income: +{format_money(inflow, currency)} · Expenses: -{format_money(outflow, currency)}"
        )

        tx_table = pd.DataFrame(filtered)
        st.dataframe(
            tx_table[["id", "date", "type", "category", "description", "payment_method", "amount"]],
            use_container_width=True,
            hide_index=True,
        )

        edit_col, del_col = st.columns(2)
        with edit_col:
            with st.expander("Edit Existing Transaction", expanded=False):
                selected_edit_id = st.selectbox(
                    "Transaction to Edit",
                    options=[r["id"] for r in filtered],
                    format_func=lambda tid: next(
                        f"#{r['id']} · {r['date']} · {r['description']} ({format_money(r['amount'], currency)})"
                        for r in filtered
                        if r["id"] == tid
                    ),
                )
                target_tx = db.get_transaction_by_id(int(selected_edit_id))
                if target_tx:
                    with st.form("edit_tx_form"):
                        e_type = st.selectbox("Type", ["expense", "income"], index=0 if target_tx["type"] == "expense" else 1)
                        e_date = st.date_input("Date", value=datetime.strptime(target_tx["date"], "%Y-%m-%d").date())
                        e_cats = EXPENSE_CATEGORIES if e_type == "expense" else INCOME_CATEGORIES
                        cat_idx = e_cats.index(target_tx["category"]) if target_tx["category"] in e_cats else 0
                        e_cat = st.selectbox("Category", e_cats, index=cat_idx)
                        method_idx = PAYMENT_METHODS.index(target_tx["payment_method"]) if target_tx["payment_method"] in PAYMENT_METHODS else 0
                        e_method = st.selectbox("Payment Method", PAYMENT_METHODS, index=method_idx)
                        e_desc = st.text_input("Description", value=target_tx["description"])
                        e_amount = st.number_input(f"Amount ({symbol})", min_value=0.01, value=float(target_tx["amount"]), step=5.0, format="%.2f")
                        if st.form_submit_button("Save Changes", type="primary"):
                            try:
                                db.update_transaction(
                                    int(selected_edit_id),
                                    Transaction(
                                        date=e_date.isoformat(),
                                        tx_type=e_type,
                                        category=e_cat,
                                        description=e_desc,
                                        amount=e_amount,
                                        payment_method=e_method,
                                    ),
                                )
                                st.success(f"Updated transaction #{selected_edit_id}.")
                                st.rerun()
                            except ValueError as err:
                                st.error(str(err))

        with del_col:
            with st.expander("Delete Transaction", expanded=False):
                del_id = st.selectbox(
                    "Transaction to Delete",
                    options=[r["id"] for r in filtered],
                    format_func=lambda tid: next(
                        f"#{r['id']} · {r['date']} · {r['description']} ({format_money(r['amount'], currency)})"
                        for r in filtered
                        if r["id"] == tid
                    ),
                    key="del_tx_select",
                )
                if st.button("Delete Selected Transaction", type="secondary"):
                    if db.delete_transaction(int(del_id)):
                        st.success(f"Deleted transaction #{del_id}.")
                        st.rerun()
    else:
        st.info("No matching transactions found.")


# ==============================================================================
# 3. Budgets
# ==============================================================================
elif page == "Budgets":
    st.title(f"Monthly Budgets ({format_month_label(budget_target_month)})")

    budgets = db.get_budgets(month=budget_target_month)
    progress_df = get_budget_progress(df_all, budgets, month=budget_target_month)

    total_budgeted = float(progress_df["monthly_limit"].sum()) if not progress_df.empty else 0.0
    total_spent = float(progress_df["spent"].sum()) if not progress_df.empty else 0.0
    total_remaining = total_budgeted - total_spent

    b_m1, b_m2, b_m3 = st.columns(3)
    b_m1.metric("Total Monthly Budget", format_money(total_budgeted, currency))
    b_m2.metric("Spent Against Budgets", format_money(total_spent, currency))
    b_m3.metric("Remaining Headroom", format_money(total_remaining, currency))

    form_col, chart_col = st.columns([1.0, 1.8])
    with form_col:
        st.subheader("Set Category Limit")
        with st.form("budget_form"):
            b_cat = st.selectbox("Category", EXPENSE_CATEGORIES)
            b_limit = st.number_input(
                f"Monthly Limit ({symbol})",
                min_value=10.0,
                step=25.0,
                value=450.0,
                format="%.2f",
            )
            if st.form_submit_button("Save Budget Limit", type="primary", use_container_width=True):
                db.upsert_budget(Budget(category=b_cat, month=budget_target_month, monthly_limit=b_limit))
                st.success(f"Updated {b_cat} budget for {budget_target_month}.")
                st.rerun()

    with chart_col:
        st.subheader("Budget vs. Actual Spend")
        if not progress_df.empty:
            st.plotly_chart(
                build_budget_comparison_chart(progress_df, currency_symbol=symbol),
                use_container_width=True,
            )
        else:
            st.info(f"No budgets configured for {format_month_label(budget_target_month)} yet.")

    if not progress_df.empty:
        st.subheader("Category Allocations")
        st.dataframe(
            progress_df[["category", "monthly_limit", "spent", "remaining", "pct_used", "status"]],
            use_container_width=True,
            hide_index=True,
        )

        rem_budget_id = st.selectbox(
            "Remove a category budget",
            options=progress_df["id"].tolist(),
            format_func=lambda bid: next(
                f"{row['category']} ({format_money(row['monthly_limit'], currency)})"
                for _, row in progress_df.iterrows()
                if int(row["id"]) == int(bid)
            ),
        )
        if st.button("Remove Selected Budget"):
            if db.delete_budget(int(rem_budget_id)):
                st.success("Budget removed.")
                st.rerun()
