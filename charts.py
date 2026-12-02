"""Plotly chart builders for the Streamlit financial dashboard."""

import pandas as pd
import plotly.graph_objects as go

from tracker.models import CATEGORY_COLORS

FONT_FAMILY = "DM Sans, Plus Jakarta Sans, sans-serif"


def build_cashflow_chart(monthly_df: pd.DataFrame, currency_symbol: str = "$") -> go.Figure:
    """Create a grouped bar + net savings line chart across months."""
    fig = go.Figure()
    if monthly_df.empty:
        fig.update_layout(title="Monthly Cashflow (No data yet)", template="plotly_white")
        return fig

    fig.add_trace(
        go.Bar(
            x=monthly_df["month"],
            y=monthly_df["income"],
            name="Income",
            marker_color="#0F766E",
            hovertemplate=f"<b>%{{x}}</b><br>Income: {currency_symbol}%{{y:,.2f}}<extra></extra>",
        )
    )
    fig.add_trace(
        go.Bar(
            x=monthly_df["month"],
            y=monthly_df["expense"],
            name="Expenses",
            marker_color="#DC2626",
            hovertemplate=f"<b>%{{x}}</b><br>Expenses: {currency_symbol}%{{y:,.2f}}<extra></extra>",
        )
    )
    fig.add_trace(
        go.Scatter(
            x=monthly_df["month"],
            y=monthly_df["net_savings"],
            name="Net Savings",
            mode="lines+markers",
            line=dict(color="#0284C7", width=2.5),
            marker=dict(size=7),
            hovertemplate=f"<b>%{{x}}</b><br>Net Savings: {currency_symbol}%{{y:,.2f}}<extra></extra>",
        )
    )

    fig.update_layout(
        barmode="group",
        template="plotly_white",
        font=dict(family=FONT_FAMILY, color="#0F172A"),
        margin=dict(l=16, r=16, t=36, b=16),
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
        yaxis=dict(tickprefix=currency_symbol, gridcolor="#E2E8F0"),
        xaxis=dict(title=None, type="category"),
        height=350,
    )
    return fig


def build_category_donut(category_df: pd.DataFrame, currency_symbol: str = "$") -> go.Figure:
    """Create an interactive donut chart for category spending distribution."""
    if category_df.empty:
        fig = go.Figure()
        fig.update_layout(title="Spending by Category (No expenses yet)", template="plotly_white")
        return fig

    colors = [CATEGORY_COLORS.get(cat, "#64748B") for cat in category_df["category"]]
    fig = go.Figure(
        data=[
            go.Pie(
                labels=category_df["category"],
                values=category_df["amount"],
                hole=0.6,
                marker=dict(colors=colors, line=dict(color="#FFFFFF", width=2)),
                textinfo="percent",
                hovertemplate=f"<b>%{{label}}</b><br>{currency_symbol}%{{value:,.2f}} (%{{percent}})<extra></extra>",
            )
        ]
    )
    total = float(category_df["amount"].sum())
    fig.update_layout(
        template="plotly_white",
        font=dict(family=FONT_FAMILY, color="#0F172A"),
        margin=dict(l=16, r=16, t=24, b=16),
        height=350,
        annotations=[
            dict(
                text=f"<b>{currency_symbol}{total:,.0f}</b><br><span style='font-size:11px;color:#64748B'>Expenses</span>",
                x=0.5,
                y=0.5,
                font_size=16,
                showarrow=False,
            )
        ],
    )
    return fig


def build_budget_comparison_chart(budget_df: pd.DataFrame, currency_symbol: str = "$") -> go.Figure:
    """Horizontal bar chart comparing monthly budget limits against actual spend."""
    fig = go.Figure()
    if budget_df.empty:
        fig.update_layout(title="Budget vs Actual (No budgets set)", template="plotly_white")
        return fig

    ordered = budget_df.sort_values("pct_used", ascending=True)
    fig.add_trace(
        go.Bar(
            y=ordered["category"],
            x=ordered["monthly_limit"],
            name="Monthly Limit",
            orientation="h",
            marker_color="#CBD5E1",
            hovertemplate=f"<b>%{{y}}</b><br>Limit: {currency_symbol}%{{x:,.2f}}<extra></extra>",
        )
    )
    fig.add_trace(
        go.Bar(
            y=ordered["category"],
            x=ordered["spent"],
            name="Actual Spent",
            orientation="h",
            marker_color=[
                "#DC2626" if s == "Over Budget" else "#D97706" if s == "Approaching" else "#0F766E"
                for s in ordered["status"]
            ],
            hovertemplate=f"<b>%{{y}}</b><br>Spent: {currency_symbol}%{{x:,.2f}}<extra></extra>",
        )
    )
    fig.update_layout(
        barmode="overlay",
        template="plotly_white",
        font=dict(family=FONT_FAMILY, color="#0F172A"),
        margin=dict(l=16, r=16, t=24, b=16),
        xaxis=dict(tickprefix=currency_symbol, gridcolor="#E2E8F0"),
        height=max(280, len(ordered) * 44),
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
    )
    return fig


def build_daily_trend_chart(daily_df: pd.DataFrame, currency_symbol: str = "$") -> go.Figure:
    """Cumulative and daily spending area/bar chart for a month."""
    fig = go.Figure()
    if daily_df.empty:
        fig.update_layout(title="Daily Spending Trend (No data)", template="plotly_white")
        return fig

    fig.add_trace(
        go.Bar(
            x=daily_df["date"],
            y=daily_df["daily_spend"],
            name="Daily Spend",
            marker_color="#94A3B8",
            hovertemplate=f"%{{x|%b %d}}<br>Daily: {currency_symbol}%{{y:,.2f}}<extra></extra>",
        )
    )
    fig.add_trace(
        go.Scatter(
            x=daily_df["date"],
            y=daily_df["cumulative_spend"],
            name="Cumulative Spend",
            mode="lines+markers",
            line=dict(color="#0F766E", width=2.5),
            fill="tozeroy",
            fillcolor="rgba(15, 118, 110, 0.08)",
            hovertemplate=f"%{{x|%b %d}}<br>Cumulative: {currency_symbol}%{{y:,.2f}}<extra></extra>",
        )
    )
    fig.update_layout(
        template="plotly_white",
        font=dict(family=FONT_FAMILY, color="#0F172A"),
        margin=dict(l=16, r=16, t=24, b=16),
        yaxis=dict(tickprefix=currency_symbol, gridcolor="#E2E8F0"),
        height=340,
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
    )
    return fig


def build_weekday_chart(weekday_df: pd.DataFrame, currency_symbol: str = "$") -> go.Figure:
    """Bar chart showing spending totals by day of week."""
    fig = go.Figure(
        data=[
            go.Bar(
                x=weekday_df["day"],
                y=weekday_df["amount"],
                marker_color="#0284C7",
                hovertemplate=f"<b>%{{x}}</b><br>Total Spent: {currency_symbol}%{{y:,.2f}}<extra></extra>",
            )
        ]
    )
    fig.update_layout(
        template="plotly_white",
        font=dict(family=FONT_FAMILY, color="#0F172A"),
        margin=dict(l=16, r=16, t=20, b=16),
        yaxis=dict(tickprefix=currency_symbol, gridcolor="#E2E8F0"),
        height=340,
    )
    return fig
