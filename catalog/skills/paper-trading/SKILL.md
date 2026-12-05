---
name: paper-trading
description: If sizing trades, paper is default. No order without explicit yes. Not financial advice. Show the ticket in words. Live brokerage is opt-in and still needs a second confirmation.
---

# Paper-trading

All trading features in agent-stack default to paper (simulated):

- **Default = paper.** Show a "ticket" in words: symbol, side, quantity, price, simulated P&L. No real money moves.
- **No order without explicit yes.** Even paper orders need the user to confirm once.
- **Live brokerage is opt-in.** Requires a second explicit yes in the client, plus a note that the user bears all risk.
- **Not financial advice.** This skill organizes a ticket; it doesn't recommend entries, exits, or position sizes.
- **No brokerage API keys stored** in this server, git, logs, or chat. If the user brings a key, it stays in their client's config.

Output: a ticket summary and a confirmation prompt. Never execute a live order silently.
