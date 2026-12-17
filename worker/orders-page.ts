// The private orders page: one self-contained HTML document, served by worker.ts only after the Access check.
// It holds no order data itself; its script fetches "<this page's path>/orders.json", which is checked the same way.
// Customer text is untrusted, so the script only ever writes it with textContent, never as HTML.
// String.raw keeps the script's backslashes as written; the document must not contain a backtick or "${".
export const ORDERS_PAGE_HTML = String.raw`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Orders | Roasted Positivity Club</title>
    <style>
      /* The site's Espresso and Vanilla (app/assets/css/main.css); this page stands alone, so they are repeated here. */
      :root { --ink: #3e2213; --paper: #fff8ec; --tint: rgb(62 34 19 / 5%); }
      * { box-sizing: border-box; }
      body { margin: 0; padding: 24px 16px 48px; background: var(--paper); color: var(--ink); font: 15px/1.45 system-ui, sans-serif; }
      main { max-width: 1100px; margin: 0 auto; }
      h1 { margin: 0 0 16px; font-size: 24px; }
      .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px; }
      input, button { border: 1px solid var(--ink); border-radius: 0; padding: 10px 14px; background: var(--paper); color: inherit; font: inherit; }
      input { flex: 1 1 260px; min-width: 0; }
      button { background: var(--ink); color: var(--paper); cursor: pointer; }
      button:disabled { opacity: 0.5; cursor: default; }
      :focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
      #count, #stock { font-size: 13px; }
      #stock { margin: -8px 0 16px; }
      .scroll { overflow-x: auto; border: 1px solid var(--ink); }
      table { width: 100%; min-width: 760px; border-collapse: collapse; }
      th, td { padding: 10px 12px; border-bottom: 1px solid var(--ink); text-align: left; vertical-align: top; }
      th { background: var(--tint); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap; }
      tbody tr:last-child td { border-bottom: 0; }
      td small { display: block; font-size: 13px; opacity: 0.85; white-space: pre-line; }
      .nowrap { white-space: nowrap; font-variant-numeric: tabular-nums; }
      #message { margin: 0; padding: 24px 12px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Orders</h1>
      <p id="stock" role="status"></p>
      <div class="bar">
        <input id="search" type="search" placeholder="Search name, phone, order ID, area…" aria-label="Search orders" autocomplete="off" />
        <button id="export" type="button" disabled>Export CSV</button>
        <span id="count" aria-live="polite"></span>
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr><th>Date</th><th>Order ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr>
          </thead>
          <tbody id="rows"></tbody>
        </table>
        <p id="message" role="status">Loading orders…</p>
      </div>
    </main>
    <script>
      (function () {
        var rows = document.getElementById("rows");
        var message = document.getElementById("message");
        var search = document.getElementById("search");
        var exportButton = document.getElementById("export");
        var count = document.getElementById("count");
        var orders = [];
        var shown = [];

        var dubai = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short" });
        function when(order) { return dubai.format(new Date(order.placed_at)); }
        function money(fils) { return "AED " + (fils / 100).toFixed(2).replace(/\.00$/, ""); }
        function address(order) { return [order.unit, order.building, order.area, order.emirate].join(", "); }
        function status(order) { return order.payment_status === "pending" ? "Pending payment" : order.payment_status; }

        // A cell of plain text, with optional smaller lines under it. textContent only: nothing here is parsed as HTML.
        function cell(row, text, smaller, className) {
          var td = row.insertCell();
          td.textContent = text;
          if (className) td.className = className;
          (smaller || []).forEach(function (line) {
            if (!line) return;
            var small = document.createElement("small");
            small.textContent = line;
            td.appendChild(small);
          });
        }

        function render() {
          var query = search.value.trim().toLowerCase();
          // Phones are stored as +9715XXXXXXXX, so "055 123 4567" is also tried without its spaces and leading 0.
          var digits = /^[\d\s]+$/.test(query) ? query.replace(/\s/g, "").replace(/^0/, "") : "";
          shown = orders.filter(function (order) {
            if (!query) return true;
            return [when(order), status(order)].concat(Object.keys(order).map(function (key) { return order[key]; }))
              .some(function (value) {
                var text = String(value).toLowerCase();
                return text.indexOf(query) !== -1 || (digits !== "" && text.indexOf(digits) !== -1);
              });
          });
          rows.textContent = "";
          shown.forEach(function (order) {
            var row = rows.insertRow();
            cell(row, when(order), null, "nowrap");
            cell(row, order.reference, null, "nowrap");
            cell(row, order.name, [order.phone, address(order), order.notes && "Notes: " + order.notes]);
            cell(row, order.quantity + " × " + order.product);
            cell(row, money(order.total), null, "nowrap");
            // The notification email only gets a line when it didn't go out.
            cell(row, status(order), [/^sent/.test(order.email_status) ? "" : "Email " + order.email_status]);
          });
          message.hidden = shown.length > 0;
          message.textContent = orders.length ? "No orders match your search." : "No orders yet.";
          count.textContent = shown.length === orders.length
            ? orders.length + (orders.length === 1 ? " order" : " orders")
            : shown.length + " of " + orders.length + " orders";
          exportButton.disabled = shown.length === 0;
        }

        // Quoted, with quotes doubled. A value that a spreadsheet would run as a formula (it starts with = + - or @)
        // gets a leading apostrophe, which spreadsheets hide; that includes the phone numbers, which start with +.
        function csvCell(value) {
          var text = String(value == null ? "" : value);
          if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
          return '"' + text.replace(/"/g, '""') + '"';
        }

        exportButton.addEventListener("click", function () {
          var lines = [["Date (Dubai)", "Order ID", "Name", "Phone", "Emirate", "Area", "Building", "Apartment / villa", "Delivery notes", "Product", "Quantity", "Total (AED)", "Payment status", "Email"]];
          shown.forEach(function (order) {
            lines.push([when(order), order.reference, order.name, order.phone, order.emirate, order.area, order.building, order.unit, order.notes, order.product, order.quantity, (order.total / 100).toFixed(2), status(order), order.email_status]);
          });
          var csv = lines.map(function (line) { return line.map(csvCell).join(","); }).join("\r\n");
          // The byte-order mark makes Excel read the file as UTF-8.
          var link = document.createElement("a");
          link.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
          link.download = "rpc-orders-" + new Date().toISOString().slice(0, 10) + ".csv";
          link.click();
          URL.revokeObjectURL(link.href);
        });

        search.addEventListener("input", render);

        fetch(location.pathname.replace(/\/$/, "") + "/orders.json", { headers: { Accept: "application/json" } })
          .then(function (response) {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
          })
          .then(function (data) {
            orders = data.orders;
            document.getElementById("stock").textContent = data.stock.left > 0
              ? data.stock.left + " of " + data.stock.quantity + " left in stock"
              : "Out of stock: all " + data.stock.quantity + " have been ordered";
            render();
          })
          .catch(function () {
            // An expired sign-in shows up here too: Access answers the request with its login page.
            message.textContent = "Couldn't load the orders. Reload the page to sign in again.";
          });
      })();
    </script>
  </body>
</html>
`;
