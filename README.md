# Customer Management

A small Angular 20 application for managing customers. Customers are loaded from a JSON file when the app starts, and every change (add, edit, delete) is saved in the browser's localStorage, so it survives a page refresh.

## Features

- Customer table with name, email, status and creation date
- Search across all visible columns
- Sorting by creation date, id and status
- Add a customer, and edit a customer inline in its row, with validation
- Delete a single customer, or several customers selected with checkboxes
- Loading state, error state with a "Try again" button, and two empty states: "No customers yet" and "No results for …"
- The search bar and the column headers stay fixed; only the table rows scroll

## Getting started

**Requirements:** Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm start
```

Then open [http://localhost:4200](http://localhost:4200).

To create a production build:

```bash
npm run build
```

## Data source

There is no backend. The data comes from two places:

1. **`public/customers.json`** – 20 customers, loaded with `HttpClient` when the app starts.
2. **localStorage** – only the changes made in the app, under three keys:

| Key | What it holds |
|---|---|
| `customers.added` | Customers created in the app (full objects) |
| `customers.edits` | Only the fields that changed, per customer id, e.g. `{ "2": { "name": "Yossi K" } }` |
| `customers.deleted` | Ids of deleted customers |

On every load, the service applies these changes on top of `customers.json`: added customers first, then deleted ones are filtered out, then edits are merged in.

**Reset to the original data** (browser console):

```js
localStorage.removeItem('customers.added'); localStorage.removeItem('customers.edits'); localStorage.removeItem('customers.deleted');
```

## Architecture

```
src/app/
├── app.ts / app.html            # Connects the data to the table, handles actions
├── services/
│   └── customers.ts             # Single source of customer data + localStorage
└── components/
    ├── header/                  # Top bar
    └── dor-table/               # Generic, reusable table
```

**`DorTable` – a generic table.** It knows nothing about customers. It receives a `list` and a `cols` config (`name`, optional `key`, optional `sort`) and reports back through outputs: `itemAction`, `bulkAction`, `editApply`, `editCancel`, `addApply`. The same component can display any list.

**Column types are detected from the data**, so the column config stays short:
- ISO date strings are shown as `dd/MM/yyyy HH:mm` and are not editable
- Known statuses (`active` / `inactive` / `pending`) get a color and a dropdown when editing
- Email columns get email validation and an `email` input
- The id column (`idKey`, default `id`) is never editable

**`CustomersService` – the single source of data.** It holds `customers`, `loading` and `error` as signals and owns all reads and writes to localStorage. Business rules live here, not in the table: generating a new id (it checks both current and deleted ids, so a new customer never reuses a deleted id) and setting `createdAt`.

**`App` connects the two.** A `switch` on the action name decides what to do (`edit`, `delete`), so new actions can be added without touching the table.

**Why localStorage stores only the changes:** if `customers.json` is updated later (for example, a new field is added), edited customers still get the new data from the file. Only the fields the user actually changed override it.

## Search approach

> "Searching should feel responsive and should not unnecessarily overload the API."

The customers are loaded **once**, and search filters the list **in memory** on every keystroke. Typing sends zero requests, and results appear instantly. Search runs only on the columns shown in the table, so a row never matches because of a hidden field.

With a real API and a large dataset, I would move the search to the server and protect it with RxJS:
`debounceTime(300)` (wait until the user pauses typing) + `distinctUntilChanged` (skip identical queries) + `switchMap` (cancel the previous request when a new one starts).

## Validation and small screens

- **Validation:** an empty field or an invalid email blocks saving, in both edit and add. The ✓ button is disabled and a message appears under the field. Enter does not close a field with an invalid value.
- **Small screens:** the table scrolls horizontally inside its own frame, so the search bar stays in place. Long text wraps inside its cell, and column headers never wrap.

## AI usage

**Tool:** Claude Code.

**What I used it for:**
- Writing styles (SCSS) for the table and its states
- Building the table's HTML template
- Building the validation for edit and add
- Suggestions for specific flows (e.g. inline edit, add item, loading/error handling)

**Suggestions I changed or rejected:**
- **Per-column `editable` flag** – the suggestion was to mark each editable column in the column config. I rejected it: the table detects which columns can be edited on its own (not the id column, not dates), so the config stays clean.
- **Persistence** – the initial suggestion was to keep changes in memory only until a backend exists (lost on refresh). I proposed the approach that is implemented: persisting only the changes in localStorage – deleted ids, and per-id changed fields – and applying them on top of `customers.json` at startup.

## Known limitations and what I'd improve

- No backend – data lives only in this browser's localStorage.
- New ids are generated on the client (max + 1). In a real app the server would own this.
- Search matches raw values, so dates are searched in ISO format (searching "14/01" won't match what the table shows).
- On small screens some columns need horizontal scrolling.
- Delete confirmation uses the browser's `confirm()` dialog.
- No pagination or virtual scrolling for large lists.
- The row actions dropdown can be clipped near the bottom of the scroll area.
