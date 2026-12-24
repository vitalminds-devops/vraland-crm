# Changelog

All notable changes to this project are listed here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.77.1] - 2026-12-24

### Changed

- Property access: choose the person by typing part of their name or email, instead of scrolling a list of everyone.
- The billing export reads all bills at once, so it stays quick with many bills.

### Fixed

- Under Reserved + sold, a sale counts from its first payment of any kind (reservation, full payment or monthly), so it counts however the payment was recorded; an older won sale with no payment counts from its win. Dashboard Sales by month now includes these, as the reports do.
- Someone without organization-wide access no longer sees an opportunity's full Expected commission before it is won, or when none of the shares are theirs: it shows —.
- A reservation paid in parts counts as one sale, in the month it was first paid: dashboard Sales by role and the Leaderboard's Sales. The Leaderboard no longer counts a reservation that was lost or cancelled.

## [0.77.0] - 2026-12-24

### Added

- Search boxes on My team (name, email, phone or role), a user's documents and Notifications.

### Changed

- Export bills shows Per bill and Per item side by side, and its Export button stays in view while scrolling.

### Fixed

- A sale's value is now its bill total (unit price less the reservation discount, plus VAT and fees), the same amount Expected uses, else the opportunity's Value when it has no bill: dashboard Sales by month, Reports Sales, Forecast, the Leaderboard and Charts. Sold and Expected now differ only by bills with no reservation paid yet.

## [0.76.3] - 2026-12-24

### Changed

- Dashboard Sales by month shows every month since the first sale, not only the last six (the chart draws up to two years; the totals count every month), with the forecast for the next six after it.

## [0.76.2] - 2026-12-24

### Fixed

- Dashboard Sales by month shows the amount paid above each green Paid bar, which can be very short beside a sale's full value.
- On a won opportunity, someone without organization-wide access sees Expected commission as the total of the shares they may see, not everyone's.
- Under Reserved + sold, a reserved sale that was later lost or cancelled no longer counts as sold: dashboard Sales by role and Sales by month, Reports Sales, Forecast, Leaderboard and Charts.

## [0.76.1] - 2026-12-24

### Changed

- Dashboard: Count as sold is set on each card again (Properties, Sales by role, Sales by month), not once for the whole page.
- Dashboard Sales by month keeps its "Sale value, not payments" note.

## [0.76.0] - 2026-12-24

### Added

- Reports → Commissions has the Count as sold switch. By default it also lists the commission expected on sales reserved in the period, worked out at today's rates and marked "expected, not recorded yet"; Won only shows recorded commissions alone.
- Reports → Leaderboard has the Count as sold switch: by default Sold, units, parking and sales value count from the paid reservation, the same as its Sales column; Won only counts wins alone.
- Reports → Forecast has the Count as sold switch: by default its six-month projection learns from sales counted from the paid reservation, not Won only.
- Search boxes on archived developments, archived documents, archived users, pending approvals and the Recalculate sales list (by code, title or person).
- Reports opens on a new Charts tab with every report chart in one place: sales by month, the leaderboard, commissions, units and parking sold per person, monthly payments collected per person (with View billing), and the six-month projection. Each chart has its own form: sales by month as columns with a line for the number of sales, the leaderboard as bars, commissions as a donut of each person's share, units and parking as paired columns, and monthly payments as coloured columns. Each person keeps their colour on every chart, from a set of clearly different colours; the number-of-sales line and Parking use a warm contrasting colour.
- Dashboard has one Count as sold switch beside the period: Reserved + sold (default) or Won only. It sets Properties, Sales by role and Sales by month; by default a sale counts when its reservation is paid.
- Dashboard Sales by month shows a Paid bar beside each month's sales: what those buyers have paid so far.
- Reports → Sales has the Reserved + sold | Won only switch; by default a sale counts on the day its reservation was paid. The export follows it.

### Changed

- Reports is simpler: one header with tabs (Sales, Forecast, Leaderboard, Commissions) and one row of filters. Development and Property type sit under More filters, Clear filters resets them, and Sales' Count as sold switch sits in that row. "Assigned to" now reads Agent, on screen and in exports.
- Dashboard is grouped into To do, Sales, and Pipeline and properties, with Sales by month at the bottom.

### Fixed

- An AR prints on one legal (8.5 × 13 in) sheet with narrower margins, so the signatures no longer spill onto a second page.
- Searches find a person by full name, either way round ("Juan Cruz" or "Cruz Juan"): contacts, billing, payments, receipts and the audit log.
- The pipeline list and the CTS list can be searched by the contact's name.
- Search boxes on billing, payments, documents, properties, the pipeline list and the archives apply once you stop typing, without pressing Enter.
- Dashboard Sales by person counts both sales won and reservations paid in the period, shows each apart, and adds what those sales are expected to bring in.
- Dashboard Properties counts reserved units and parking as sold, since a paid reservation is a sale.

## [0.75.0] - 2026-12-23

### Added

- An AR can name the month paid or the month the payment is for: choose Month on the AR page. Templates can also use {payment_for_due}.

### Changed

- Without organization-wide access, the Commissions report and an opportunity show only the commission shares of people you may see: an agent their own, a team lead their team's.
- Recalculate's preview and export read all the sales at once, so they load much faster for long date ranges.
- The All bills export is quicker for many bills.

## [0.74.1] - 2026-12-23

### Changed

- Leaderboard: Won / leads is labelled "(period)", so it isn't read against the pipeline counts beside it.

### Fixed

- Commission is released per unit line by that line's own payments; parking and House improvement no longer speed it up, and a sale with two units follows the one behind.
- A sale where any unit has no listed price takes its commission from the bill instead of leaving that unit out.
- An incentive can't be set on a role that earns no commission, where it would never be paid.
- Two sales won at the same moment can no longer both earn, or both miss, a sales-target bonus.
- Recalculate saves in win-date order, and says how many sales it skipped instead of showing an error when the rest were saved.
- The Commissions report applies a development filter when one is given.
- Billing exports show each bill's status as of the chosen date.
- Exports cut very long text to Excel's cell limit and drop characters Excel refuses, so files open without repair.
- On an AR, payment names and due dates never break across lines, in any viewer.

## [0.74.0] - 2026-12-23

### Added

- Aging export can list only bills that are late.

### Changed

- An AR's schedule table ends with the remaining balance (what is still to pay) instead of the whole schedule, and its cells no longer wrap.
- Billing Export is a clearer dialog: Balances as of, a choice per bill or per item with a short note on each, and Excel or CSV.
- The Leaderboard breakdown counts each person's Leads, Opportunity and Won as the pipeline board shows them now, and no longer lists activities.
- The Leaderboard summary drops People included and Activities and the repeated "in this period" lines; everything there is for the chosen period.
- The account card at the foot of the sidebar shows an arrow, so it's clear it opens a menu.

### Fixed

- Aging export: bills without a payment schedule show what they owe under No schedule instead of 0.00, and cells where nothing is owed are left empty so late amounts stand out.

## [0.73.0] - 2026-12-23

### Added

- An AR's payment schedule has a Status column: PAID rows are lined through, the rest say UNPAID.

### Changed

- An AR says the month it was paid in, as RESERVATION FEE – JANUARY 2027.
- An AR's payment schedule prints at 11 pt instead of 8.5 pt.

### Fixed

- On an AR with a long payment schedule, the Received by block stays together on one page instead of leaving Date Received alone on the next, and the schedule table is a little tighter.

## [0.72.0] - 2026-12-23

### Added

- Billing Export has Aging: each bill's unpaid amounts by days overdue on its schedule (not yet due, then 1–30, 31–60, 61–90 days and on in 30-day steps, as far as the most overdue payment), with a totals row at the bottom.
- Billing Export asks for an As of date (today by default): every billing export counts only payments made by then, and Aging counts overdue days to it.

### Fixed

- The Downpayment only export lists only bills with at least one downpayment month fully paid; a reservation or part of a month is no longer enough.

## [0.71.0] - 2026-12-23

### Added

- The Recalculate page can export its preview.

### Changed

- Exports download as Excel files (.xlsx) with bold, frozen headings and columns sized to fit, so amounts no longer show as ########, and amounts are numbers that add up. Contacts still export as CSV for importing.

### Fixed

- The Recalculate page's rows line up under their headings again.

## [0.70.0] - 2026-12-23

### Added

- The All bills export has Next due and Next due amount columns: the earliest payment still owed on each bill.

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.
- Reports → Commissions shows the unit on each sale, and the export has a Unit column.

## [0.69.2] - 2026-12-23

### Changed

- Recalculating commissions is its own page: pick the win dates (and optionally a person or development), preview each sale's commission now and after, tick the ones to redo, and give a reason. The history shows the reason and each sale's before and after. Sales with commission already released are marked.

### Fixed

- A sales-target incentive counts the sales won in the same month as the sale, so recalculating old sales no longer shifts this month's bonus.

## [0.69.1] - 2026-12-23

### Changed

- Commission is computed on the units' listed price in Properties, not the billed price. Use Recalculate all to update sales already won.

## [0.69.0] - 2026-12-23

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Reports → Commissions has Recalculate all: redo every sale won between two dates with today's commission rules. A history shows who ran it, when and for which dates.

### Changed

- A Leaderboard person's breakdown is one tidy row of figures, with units by type beside them.

## [0.68.1] - 2026-12-23

### Changed

- The Leaderboard no longer has an Activities column; activities show in each person's breakdown.

## [0.68.0] - 2026-12-23

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Reports has a Commissions tab: each person's commission per won sale, released over 30 installments as the buyer pays and the rest at turnover, with incentive, 10% tax and net. It can be exported to CSV.

## [0.67.0] - 2026-12-23

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Leaderboard results can be ranked by sales value, collected or units, and show each person's payment count.

### Changed

- Leaderboard results are a compact ranked table; click a row for the breakdown.

## [0.66.0] - 2026-12-23

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Roles can have an incentive on Settings → Commissions: a fixed ₱ per sale, an extra % per sale, or a ₱ bonus at a monthly sales target. It is added to the commission when a sale is won.

## [0.65.3] - 2026-12-23

### Changed

- The billing export menu says "Downpayment only".

## [0.65.2] - 2026-12-23

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.
- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- A payment schedule with no monthly payment set now fills 30 even months from next month, and an item with no price says "Set a price first."

## [0.65.1] - 2026-12-23

### Changed

- Bill history shows what each change was, such as "Unit price 2,000 → 30,000", one per line.
- The payment schedule's Save button and total stay in view while scrolling, and months, monthly payment and first due date sit together.

## [0.65.0] - 2026-12-22

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Billing's Export has Downpayments: every bill with monthly downpayments, its downpayment, paid and balance, then DP 1, DP 2 … with what is still owed each month.

## [0.64.0] - 2026-12-22

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- The bill has a History tab: every change to the bill, its schedule, payments, files and units, newest first, with who made it and what it touched.

### Changed
- Billing exports spread the downpayment over Month 1, Month 2, … columns (as many as the longest schedule), each showing what is still owed that month; shorter schedules leave the extra months blank.
- Property interest reads in two parts: Looking for (property type, budget) and Buying capacity (employment, annual income, financing), with missing ones as + chips.
- View on ARs and transaction slips is a button like the documents' View.
- A contact's Notes are a board of coloured sticky notes, each with who wrote it and when; pinned notes show a pin, and the Notes tab counts the note added with the contact.
- A contact's documents are managed right on their Documents tab: upload, view, add, archive and restore, with contracts to sell and ARs. The separate Manage documents page now opens that tab.
- View on a document is a button the same size as Upload, in its own column.
- Document rows line up: View and Upload/Replace sit in fixed columns, with smaller, evenly sized buttons and space between icon and text.
- A contact's Documents tab is the bill's Documents panel: buyer requirements, contracts to sell grouped by unit across their opportunities with Upload and View, and their ARs.
- The calendar's Back to calendar sits at the left of the header like every other page, not among the calendar tools.
- Manage documents drops the Add standard checklist button; documents are added one at a time with Add document.
- The bill's Documents tab drops its Open link; everything is uploaded and viewed right there.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Parking picked in Add or change unit is added to the bill, even when the opportunity already held it.

## [0.63.1] - 2026-12-22

### Changed

- Payment, opportunity, task, property, commission and report exports read like the billing export: clearer column order, readable dates, labels instead of codes, comma amounts and % signs.

## [0.63.0] - 2026-12-22

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Billing exports split the balance into Reservation balance, Downpayment balance, Balance due and Total balance, from each line's schedule.
- Billing's Export can download every bill, or only units, House improvement or parking, one row per line with its total, paid and balance.

### Changed
- Billing and payments exports head the agent column Assigned to, as the Billing list does.
- Billing exports read left to right: opportunity, contact, units, stage, status, team lead, then Total, Paid, Paid (%), Total balance and its parts. Rows are sorted by contact, and each line in a units, House improvement or parking export shows its own status.
- Exports (billing, payments, commissions and reports) write amounts with thousands commas (2,877,500.00) and drop (PHP) from the headings.
- Sign out and the light/dark switch moved from the top bar into the profile menu at the bottom of the sidebar, with Account settings.
- On every detail page Back sits at the left, apart from the actions on the right, and the opportunity's ⋯ is the same bordered button as the bill's.
- A "+ Field" chip on a contact opens the edit form right at that field, with the cursor in it; + Contact channels lands on the channel ticks.
- When a form can't be saved, it scrolls to the first field to fix, outlines each one in red with its message, and says how many to check.
- Errors the server finds on contacts, properties, developments, marketing, tasks and account forms show on their fields, and the form moves to the first one.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Exports open cleanly in Excel: "·", "–" and "₱" no longer show as "Â·" and similar symbols.

## [0.62.5] - 2026-12-22

### Changed
- Manage documents uses the bill's checklist: one panel with a progress bar, required documents missing first with Preview, Upload and Archive on each, and contracts to sell in their own section.
- A contact's Documents match the bill's: a progress bar, required documents missing first with View and Upload on each, and ARs in their own section. The bill and the contact share one checklist design.
- Contact details list what is known in rows with a label column, and what is missing as "+ Field" chips ("None yet" when a section is empty), with one Edit in the header.
- A contact's Overview reads like the bill: opportunities and details on the left, the Overview facts in a slim right column; the details panel matches the other panels, and units no longer repeat the development.
- A contact's Overview tab now holds their details too; the separate Details tab is gone.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- A bill, unit or parking line with no reservation fee (0) takes monthly payments without a reservation first.
- Record payment fills Monthly with the line's monthly payment from its schedule (MCC included), not only the quoted amount.
- The CTS picker no longer writes "Parking · Parking …" for a line already named Parking.

## [0.62.4] - 2026-12-22

### Changed
- A contact's page opens on an Overview tab: assigned to, stage, offer type and consent, beside every opportunity with its place, units and parking, and stage.
- A contact's page has Details, Property interest, Documents and Notes tabs, and always shows empty fields with Add (no Show empty fields switch).
- A contact's page has Details and Notes tabs, with the name, code and stage in the header and Overview and Documents on the right.
- A contact at the Opportunity stage shows a dark blue stage bar.
- The Contacts stage column is calmer: a lost deal shows in grey as "Lost at reservation", several lost deals fold into "Lost · 2 deals", and a live deal notes the lost ones ("Reservation · +1 lost") with its development underneath.
- Contacts' Archived, Import CSV and Export moved into a ⋯ menu beside Add contact. The Team leads view drops its title and sort row.
- Contacts' Team leads view is one table: each team lead with a bar and their contact count, most contacts first, a Total, and their contacts opening underneath.
- Contacts' view switch reads All contacts and Team leads, with the chosen one highlighted.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- A contact living abroad (Australia, say) can move along the pipeline; the stage check no longer asks them for a barangay and reports the address as missing.

## [0.62.3] - 2026-12-22

### Changed
- Billing's Billed card says what it covers: active opportunities, their units and parking, and lost or cancelled ones apart, so it matches the pipeline.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Dashboard team sales counts each team lead under one role, their best-paid selling role, instead of a separate row per role combination (such as Administrator, Sales Administrator).
- Someone holding two team lead roles (Broker and Master broker) is listed once in the Team lead picker.
- A seller holding two paying roles earns the higher rate every time, and when several commission splits match, the one paying the seller most applies.

## [0.62.2] - 2026-12-21

### Changed
- A printed computation sheet and the AR's payment schedule show their column headings once, at the top of the schedule, not again on each page.

## [0.62.1] - 2026-12-21

### Changed
- A printed computation sheet shows its TOTAL once, after the last payment, not at the foot of every page.
- Paperwork fills the page width like the other lists, without wide empty margins.

## [0.62.0] - 2026-12-21

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Payments can be filtered by type (Reservation, Monthly, Full payment), and the export follows the filter.

## [0.61.4] - 2026-12-21

### Changed
- The opportunity page matches the bill: the contact as the title, Overview, History and Tasks tabs, and one Details card for contacts, assigned to, team lead, offer type and probability.

## [0.61.3] - 2026-12-21

### Changed
- The Billing list shows who each opportunity is assigned to, and drops the per-row record payment button (record it from the bill).

## [0.61.2] - 2026-12-21

### Changed
- The AR's payment schedule is tidier: wider money columns so big MCC amounts don't collide, one font, a shaded header with a rule under it, and a ruled total.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Won no longer waits for a signed CTS on a bill line the CTS can't make (a unit of another development); the CTS page and the Won check follow one rule.
- A parking CTS for a space set up as a unit on a Parking floor reads as Parking, without the unit type or its floor area.
- The CTS page names parking lines as parking (Parking · Slot 106), including slots added as units on a Parking floor.

## [0.61.1] - 2026-12-21

### Changed
- Transaction slips moved from each payment to the bill's Documents tab, listed with what each paid.

## [0.61.0] - 2026-12-21

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Every AR shows the payment schedule table before the buyer's signature, as the computation sheet lays it out, unless its template already has its own, with space after it and the buyer's name close below the signature line.
- Settings → Commissions can export every earned commission to CSV.
- Every required document on the bill's Documents tab has an Upload button, not only the contracts to sell.
- The bill's Overview shows the quoted terms instead of the requirements, which stay on the Documents tab.
- Each payment on a bill has a Generate CTS button for its own unit or parking.
- The AR template can add a computation table (price, miscellaneous charges and total per payment), like the CTS.
- The bill lists the contact's required documents, checked once submitted.
- A contact's Documents shows Contract to sell once per bill line, each with its own Upload.
- Upload the signed CTS of each bill line (unit, House improvement, parking) in the bill's Documents. The last one moves a Reservation to CTS Signed - Won.

### Changed
- Every window grows in smoothly when it opens and shrinks away when it closes.
- "Add MCC to" in Edit schedule stands out more.
- Status and type tags across the app, and the bill table's Units, House improvement and Parking headers, are solid colours with white text.
- The bill form's Unit, Parking and House improvement tags are solid colours.
- The bill's Documents tab has a progress bar, buyer requirements (missing first) and contracts to sell grouped by unit, with the rest of the units behind Show more.
- Edit schedule rebuilds the months as you type the count or monthly payment (no Set months button), and a new schedule starts at 30 months.
- The AR's computation table numbers, names and dates its rows as the computation sheet does (0 Reservation Deposit, 1 Monthly Downpayment + MCC, 09-Jan-27), and adds the month count.
- Record payment is wider, picks Reservation, Monthly or Full payment with buttons, and lists each unit with its House improvement, parking apart.
- Payments list rows are one line of columns on wider screens, and each payment shows its own unit or parking instead of the whole bill.
- The bill fills the page width like the other pages, without the wide empty margins.
- The Schedule no longer repeats paid and next due: each line shows Paid, Balance and how many payments are paid. Bill payments keep AR and LOI side by side.
- The bill's Schedule is shorter: each line shows paid, balance and next due, then only what is owed now, with the full schedule one click away.
- The computation sheet's line picker is wider, drops the repeated development name, and shows House improvement under its unit.
- Bill payments are a table: date, paid for and type, method, documents (AR, LOI and slip as small buttons) and amount, with Record payment and the total paid. The type tag and note share one line.
- Quoted terms read "As agreed in sales pipeline".
- The bill's ⋯ menu no longer has AR; each payment keeps its own AR button.
- Quoted terms sit under Details on the bill's Bill tab.
- The bill has a "Back to billing" button beside Record payment, like the other pages.

- A new contact starts with no required documents. Add them with Add standard checklist or Add document.
- The bill is split into tabs: Overview, Bill, Schedule, Payments and Documents. Overview shows the balance, the next payment due and the missing requirements, each with Upload.
- The bill's Details lists each unit and parking slot, with its House improvement, plus who it is assigned to and the contact's address.
- Calendar events, document requirements, campaigns, follow-ups, email and SMS templates, developments and unit types are archived instead of deleted. Archived developments have their own page, marketing lists have Show archived, and a contact's Documents lists archived requirements, each with Restore.
- A payment's AR, LOI and slip on the bill are small buttons again, easier to see and tap.
- The bill's header is shorter: ← Billing above the name, the development and bill status beside the code, Record payment, and a ⋯ menu with Print bill, Computation sheet, AR, CTS and View opportunity. LOI is on each reservation payment.
- Payments (on the bill and the Payments page) are compact rows with a colour tag per type, in the Properties colours: Reservation orange, Monthly dark blue, Full payment green.
- Bill payments read more cleanly: amount and date on top, then the unit, then the type, with AR, LOI and slip as quiet links and + CTS as the one button. The panel shows the total paid.
- An opportunity moves to CTS Signed - Won only once every bill line's signed CTS is uploaded.
- The bill's Documents rows keep one height, and the AR's computation table uses the computation sheet's own split.
- Transaction slips and signed CTS files are stored by one shared step.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- A contact's Documents page opened from a bill has Back to bill, not Back to contact.
- A payment's AR and LOI show that payment's own amount, not other lines paid the same day.

## [0.60.6] - 2026-12-17

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- An AR or LOI for parking alone shows the slot on its Unit/s line, as Parking L1-05.

## [0.60.5] - 2026-12-17

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Add or change unit and Move to Opportunity open on the floor of the unit already picked.

## [0.60.4] - 2026-12-17

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A bill's monthly amortization includes the MCC when it is paid monthly.

## [0.60.3] - 2026-12-17

### Changed

- Each AR and LOI in Paperwork has a View button.

## [0.60.2] - 2026-12-17

### Changed

- The AR and LOI lists in Paperwork no longer have a download button. Open one to view, print or download it.

## [0.60.1] - 2026-12-17

### Changed

- Change unit is now Add or change unit, on both the opportunity and its bill, since it does both.

## [0.60.0] - 2026-12-17

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- A bill has AR and LOI buttons beside Computation sheet. They open the latest one to view, print or download.
- An AR or LOI can merge the payments of the same kind made the same day on other lines, such as a unit and its parking, into one receipt.

### Changed

- On a bill that already has a unit or parking slot, Add unit is now Change unit, starting from the current selection.

## [0.59.4] - 2026-12-17

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A printed bill no longer shows the browser's date, title and web address.

## [0.59.3] - 2026-12-17

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A printed computation sheet no longer shows the browser's date, title and web address.
- Manila City lists all its barangays in addresses, in number order.

## [0.59.2] - 2026-12-16

### Changed

- A floor saved as an image has a header with the VRA Land logo, the floor's name and the date, and its labels are sharp enough to read.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Underlines on printed ARs, LOIs and contracts no longer break at commas.

## [0.59.1] - 2026-12-16

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A date picked for an AR also changes the payment date beside Bank and Branch, and an LOI's check date.

## [0.59.0] - 2026-12-15

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- The AR, LOI and Contract to Sell can be printed or downloaded with a different date, picked beside Print.

## [0.58.3] - 2026-12-15

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The computation sheet leaves out the empty "Less:" line, and the net price that repeats the selling price, when there is no discount.

## [0.58.2] - 2026-12-15

### Changed

- Export as image saves the floor as the 3D view shows it, with its parking, colours and owners. The flat plan is used only where 3D is unavailable.

## [0.58.1] - 2026-12-15

### Changed

- Add unit on the bill form picks a unit or parking slot from the property, like Change unit, instead of adding a blank line to type in.

## [0.58.0] - 2026-12-15

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Each unit on the flat floor plan and in an exported floor plan shows its availability, and its owner's last name when you can see owners.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Exporting a floor plan saves the floor again, instead of an image of a single black bar.

## [0.57.0] - 2026-12-15

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Opening a reserved or sold unit or parking slot on the floor plan shows its owner's full name, for users with See unit owners.

## [0.56.0] - 2026-12-15

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Reserved and sold units and parking slots show the owner's last name under their number on the floor plan, and the full name on the unit's tag. Needs the new See unit owners permission (Administrators, Sales managers and Master brokers by default) and never shows in presentation mode.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- An opportunity for parking alone lists its parking instead of "No units selected.", titled Parking. A unit on a Parking floor no longer reads "Unit P1", and Value no longer shows Units ₱0.00.
- A printed bill for parking alone no longer shows a Units ₱0.00 line above Parking.
- The Billing list's column reads "Unit or parking", and a bill with nothing chosen says "Nothing selected" instead of "No unit".
- The Contract to Sell page's picker is named Parking, or Unit or parking, when the bill sells parking, instead of always Unit.
- A bill's Balance shows the monthly amortization for the whole bill (units, parking and House improvement) instead of only the units' quoted amount.
- The payments CSV export names its Unit column "Unit or parking", since it lists parking slots too.
- The billing CSV export names its Property / unit column "Property / unit or parking".

## [0.55.15] - 2026-12-15

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A computation sheet shows only the details it has: parking alone leaves out Unit No., Unit type, Floor Area and the Unit price row instead of showing them blank or ₱0.00.
- A bill for parking alone says Parking instead of Unit or Units & parking, its quoted terms list only parking, and Record payment asks for the parking. With units and parking it asks for a unit or parking.

## [0.55.14] - 2026-12-15

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A computation sheet with a unit and parking merged shows the parking slot in a Parking No. box beside Unit No.

## [0.55.13] - 2026-12-15

### Changed

- The Leaderboard shows its summary as one strip and each person as a row with figures in columns. Commission, active leads and units by type move under View breakdown. With billing access, the bar compares sales made instead of sales value.
- The Forecast report leads with the weighted sales forecast, shows pipeline by close month as bars, and puts the ARIMA chart beside its monthly figures, with the method under Forecast method. Printing opens both breakdowns.
- Reports no longer repeat the reporting period under the filters.
- The Templates button matches the other page buttons, and Paperwork's tabs sit closer to the header.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Tabs no longer show a vertical scrollbar, and the focused tab shows a focus ring.

- Change unit shows a line for each unit, House improvement and parking slot with their price, reservation fee and monthly amortization, as Move to Opportunity does. The fee and monthly totals now include House improvement.
- A bill's quoted terms show "—" for Units instead of ₱0.00 when only parking was sold.

## [0.55.12] - 2026-12-14

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Saving an email or SMS template says the name is taken only when it is; any other failure says the template couldn't be saved, and is logged.
- Pausing or deleting a campaign checks its status while holding it, so a campaign that completes or starts sending at the same moment is no longer set back to Paused or deleted. Either action now shows a plain message instead of failing when the database is unavailable.
- Creating a campaign, turning a template on or off, creating a follow-up and adding a follow-up step show a plain message instead of failing when the database is unavailable.
- Two steps added to a follow-up at the same moment get the next numbers in turn instead of the same number.
- A follow-up step that can't run says why (the contact is archived, email or SMS isn't set up, or the contact has no email address or mobile number), on screen and in its run history, instead of "An error occurred". Unexpected failures are logged.
- Saving a development that was removed or isn't in your organization says "Couldn't find that development." instead of reporting a database error.
- Saving a development or your own profile without changing anything no longer adds an entry to the activity and audit history. A development's description and address changes are now recorded there too.
- Two cover photos uploaded for a development at the same moment no longer leave one of them behind in storage.
- When removing a development's cover photo fails, the message says it couldn't be removed instead of "Couldn't save the cover photo."

### Security

- A follow-up step reads its template, contact and opportunity only from the same organization, and skips deleted opportunities.

## [0.55.11] - 2026-12-14

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The dashboard shows a broker their team's tasks, as the Tasks page does, instead of only their own.
- The dashboard's Pipeline panel counts a past year's wins, losses and value won within that year only, not the years after it.
- The dashboard's "New contacts" counts every contact created in the period, including ones archived since (for example by lead expiry), so a past period no longer shrinks.
- The dashboard's "Payments collected", Sales by role and Sales by person keep payments on a lost opportunity whose contact was archived later, matching the Payments page.
- A won sale whose contact is archived later still counts in the dashboard's Sales by month and Sales by role, and in the Sales and Agents reports, as it already did in the Pipeline panel.
- A lead's days left on the dashboard agree with the expiry date shown beside it, so it reads "Expires today" on its last day and the warnings come on time.
- The dashboard's Sales by role won count and "Open now" stage counts follow the organization's currency, as its other sales figures do.
- The dashboard's "More in Tasks" link shows only when more tasks or viewings are due than This week lists.
- When the dashboard's lead search finds nothing among the leads it loaded, a "Search the pipeline" link searches every opportunity.
- On phones, the dashboard's property rows show the full name on its own line, with status and units sold under it, instead of cutting the name to a few letters.
- The dashboard's "Payments collected" for a period opens the Payments list filtered to the same days, shown above the list with a Clear link and kept in the CSV export. "New contacts" opens Contacts newest first.
- Dashboard wording and look follow the house rules: the Inventory panel is called Properties, lead search says "agent", empty lists show a short line instead of a dashed box, and panel titles and chart figures use the standard sizes.

## [0.55.10] - 2026-12-14

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Changing an opportunity's units keeps the units and parking that stay: their payments, payment schedule and own reservation fee and monthly amount are no longer lost. Taking off a unit with payments is refused until they are moved or removed, as in Edit bill.
- Editing a contact no longer moves a won opportunity, or one holding units or parking, to the contact's preferred development.
- Saving a contact form opened before its opportunity moved stage (for example after a payment in Billing) no longer moves the opportunity back. Its stage changes only when you pick another one in the form.
- Mark lost accepts a note up to 2,000 characters, as its box allows, instead of failing with "Review the highlighted fields" above 500.
- A reopened won opportunity handed to a new agent, by changing the contact's agent or handing over a user's work, now moves its commission to the new agent and broker instead of still paying the old ones.
- Reassigning an opportunity whose new agent's broker was its old agent no longer fails with a database error.
- Change unit can save parking only, with no unit ticked, as Move to Opportunity can.
- The opportunity list no longer shows an opportunity on two pages and skips another when several were updated at the same moment (for example after an agent change).
- After Change unit, an opportunity's amount (and its parking and House improvement parts) matches its bill: units already billed keep their billed price instead of today's.
- Choosing Lost in Change stage no longer asks for a reason that was then thrown away; Mark lost, which opens next, asks for it.
- An approved stage change keeps the requester's reason in the stage history, followed by the approver's note, instead of only "Stage change approved".
- A broken stage in the opportunity list's address shows every stage instead of an error page; the CSV export no longer fails on it.
- Marking an opportunity lost (or cancelled) stops its open tasks and follow-ups, as deleting does, and starts no new stage-change follow-ups.
- Deleting an opportunity removes its upcoming calendar events; past events and viewings stay.
- The sales report and the dashboard's sales figures count only opportunities in the organization's currency, as Forecasting does, instead of adding other currencies in as pesos.

## [0.55.9] - 2026-12-14

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The spouse's name is in capitals in the generated CTS, like the buyer's.
- The CTS payment schedule keeps monthly payments that pay only the MCC, as the computation sheet shows them, instead of moving their MCC onto the Balance.
- The CTS price for a bill with several lines and a discount matches the bill to the centavo.

## [0.55.8] - 2026-12-14

### Changed

- More automated checks for calendar, marketing, account and development actions.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- "Back to …" buttons go to the page they name in one click, even after visiting other pages in between. Changing the lines on the computation sheet or the document on Generate CTS no longer adds extra Back steps.

## [0.55.7] - 2026-12-12

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Moving a lead to Opportunity with parking only no longer fails with "Add the unit first".

## [0.55.6] - 2026-12-11

### Changed

- A lead can move to Opportunity with parking only; a unit is no longer required.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Moving to Reservation and to Won checks the reservation and monthly fees set on the bill, when every line sets them, instead of the quote's. A deal whose bill set a parking slot's fee to ₱0 no longer stays stuck in Opportunity.

## [0.55.5] - 2026-12-11

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Edit schedule saves ₱0 payments, so a line priced at ₱0 can be scheduled; it stopped at "Review the highlighted fields."

## [0.55.4] - 2026-12-11

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A bill saves when a line that had a payment schedule is changed to ₱0; it failed with "Couldn't save the bill."

## [0.55.3] - 2026-12-11

### Changed

- A bill line's price can be ₱0, for a unit or parking slot given free. The bill as a whole must still be more than ₱0.
- Saving a bill or removing a payment shows a toast when it fails, as recording a payment and saving a schedule already did.

## [0.55.2] - 2026-12-11

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- VAT is part of the price again, spread through every payment, Balance included, as on the sales team's sheet. The separate VAT column from 0.55.1 is gone.
- The computation sheet's Downpayment and Balance percentages are of the price with VAT, so they add up to 100%.

## [0.55.1] - 2026-12-11

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- VAT is spread evenly over the monthly downpayment, like the MCC, instead of landing on the Balance: Set months, Edit bill and the computation sheet follow it, and the schedule and sheet show a VAT column.

## [0.55.0] - 2026-12-11

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- The computation sheet can merge any of a bill's units, parking and House improvements onto one sheet: tick them in the picker, or Merge all.

## [0.54.1] - 2026-12-11

### Changed

- Money is formatted by the shared helpers everywhere: the opportunity page, Forecasting, Leaderboard and Sales performance no longer keep their own copies (no visible change).

## [0.54.0] - 2026-12-11

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Leaderboard shows each person's commission: what they earn on opportunities won in the period (a team lead's share of their agents' sales included), with a total at the top and a column in the export.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Paperwork's AR and LOI lists lay out in columns again (AR no., Buyer, Paid for, Amount, download) instead of stacking in one narrow column, so names aren't cut short.

## [0.53.1] - 2026-12-11

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Edit bill: an empty Reservation or Monthly saves as 0 (it showed "Auto" and came back as a share of the quote), so a line's monthly can be set to zero.
- A House improvement never takes a share of the units' quoted reservation fee or monthly amortization: it has its own, or none, in Billing, its Fit-out agreement and the payment rules.
- A House improvement with no monthly payments pays its Balance together with its unit's Balance (after the unit's last month), not a month after the reservation, in Billing and in the Fit-out agreement; a schedule set in Edit schedule is kept as set.
- The merged computation sheet dates the combined Balance after the last month, as on the sales team's sheet.
- The computation sheet lines up: the buyer and unit details run full width with labels in two even columns and every box the same size, the downpayment amount lines up with the other amounts, and on a phone the details stack and the schedule scrolls within the sheet.

## [0.53.0] - 2026-12-11

### Changed

- The computation sheet follows the sales team's layout: a title band with the logo, the downpayment line (percent of the net price), due dates as 05-Nov-26, MCC and "85 % Balance" in the schedule, a bold total, the notes, estimated Bank and Pag-IBIG amortizations on the balance, and Prepared by and Conforme signature lines.
- The computation sheet opens on the unit with its House improvement when it has one (the separate sheets stay in the Unit picker), lists HOUSE IMPROVEMENT under UNIT PRICE, and says where the MCC is paid (monthly installment or with balance), as on the sales team's sheet.

## [0.52.1] - 2026-12-11

### Changed

- The Bill table's lines read cleaner: the unit type as a small tag (left out when the name already says it), and Reservation and Monthly each kept on one line with its amount; the VAT rate stays in the VAT column and the Total row.

## [0.52.0] - 2026-12-11

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Computation sheet: a unit with House improvement can be shown with it on one sheet ("Unit 508 + House improvement" in the Unit picker): both lines' prices and totals, and their schedules added row by row.

### Changed

- Unit and parking types take the Miscellaneous fee as an amount in pesos, not a percent of the price, for the unit and its House improvement; new bills use it as is. Run migration 0121, which turns each type's percent into the amount it gave.
- Roles & permissions describes everything each permission now covers: View billing (Paperwork's ARs, LOIs and contracts to sell, the computation sheet), Manage bills and payments (Edit schedule and MCC placement, moving payments, Void AR, AR and LOI templates), Manage prices (VAT rates and miscellaneous fees), Edit developments (CTS and Fit-out templates), and the dashboard's figures and properties panels.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A deleted opportunity's payments no longer open an AR or LOI by link.

## [0.51.0] - 2026-12-11

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Dashboard: Sales by person, a bar for each person's sales in the period (most first) with what they collected beside it; past twelve people, the rest are grouped as Others. Shown with the payment figures.

### Changed

- Agent leaderboard is now Leaderboard (it ranks everyone with results, not only agents): "Results", "People included", and the export's first column is Name. With View billing it ranks by sales made, then amount collected, and the export adds Sales and Collected.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Moving a payment to another unit can't move one that was removed at the same moment.
- Paperwork updates as soon as a bill is saved or a payment is recorded, moved or removed, so its ARs and LOIs are current.

## [0.50.0] - 2026-12-11

### Removed

- Dashboard permissions "Show summary" and "Show recent activity", which no panel used. Run migration 0120.

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Agent leaderboard shows each agent's Sales (reservations paid in the period) and Collected (payments received on their opportunities) beside their sales value and won count, with totals at the top. Collected and Sales need View billing.
- Manage commissions permission: Settings → Commissions (each role's rate and splits) and Recalculate commission on an opportunity, apart from Manage roles. Everyone who could manage roles keeps it. Run migration 0119 first.

## [0.49.0] - 2026-12-10

### Changed

- Master Broker and Sales Manager can see billing (View billing) by default, like the brokers under them: Payments, Paperwork's ARs and LOIs, and the dashboard's payment figures. Run migration 0118 to give it to existing roles.
- Contracts to sell (Generate CTS, Paperwork's CTS tab, the CTS download) need View billing as well as View opportunities, since they print the bill and the buyer's TIN.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A payment can't be more than the whole bill still owes, even when its unit's own balance allows it.
- Edit bill refuses to take a unit off the bill while it has payments; move or remove them first, so no payment is left on no unit.

## [0.48.8] - 2026-12-10

### Changed

- Edit bill keeps Cancel and Save pinned to the bottom of the dialog while you scroll.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A team lead who is team lead on others' records can be archived again: whoever takes over is now recognised as able to be team lead.
- A reservation AR still waiting to be recorded keeps its units reserved, so they can't go back on sale while its money is held.
- Restoring or reactivating a user keeps their team lead when that team lead is still active.
- Settings → Commissions shows how many users each role has, instead of 0.

## [0.48.7] - 2026-12-10

### Changed

- Billing's Details card reads more easily: each detail's label sits above its value with an icon, the contact links to their page, the tower shows once under the development, and units, House improvement and parking are listed one per row with their coloured tag.

## [0.48.6] - 2026-12-10

### Changed

- The Bill table colours only each kind's heading; subtotal rows stay plain.

## [0.48.5] - 2026-12-10

### Changed

- A payment's AR, LOI and transaction slip are buttons with icons, easier to see and tap.
- The Bill table is easier on the eyes: Units, House improvement and Parking each have their colour on their heading and subtotal, each row's total stands out, and the Total row is highlighted (as on Quoted terms and Expected amount).

## [0.48.4] - 2026-12-10

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Opportunity titles show the contact's name in capitals ("CRUZ, DANIEL — Fairfield Heights"). Run migration 0116 to update existing ones; a title typed by hand stays as it is.
- ARs made before v0.46.0 show the buyer's and receiver's names in capitals. Run migration 0117.

## [0.48.3] - 2026-12-10

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A payment's AR is dated as the schedule row it pays (the reservation, Month 1, …), not the day it was recorded; without a saved schedule, the day it was paid.

## [0.48.2] - 2026-12-10

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Unit plans present cleanly: one wall where rooms meet (no doubled walls), living, dining, kitchen, foyer and hallway left open to each other, a door into every room (where one was placed, else one added onto a shared space) and the entrance at the foyer; small rooms no longer spill their labels over walls.

## [0.48.1] - 2026-12-10

### Changed

- Faster to open: every module shows its page outline the moment it's clicked (Billing, Opportunities, Paperwork, Payments and others had none), the signed-in user and organization are read once per page, and an opportunity's Billing page loads its payments, lines, schedule and waiting ARs together. Pages also read the sign-in from its cookie for up to 5 minutes; a deactivated user is still shut out at once.
- Paperwork's AR list: buyers last name first, the payment's type under what it paid for, and New AR (opens Billing, where recording a payment makes its AR).

## [0.48.0] - 2026-12-10

### Changed

- Bill, Quoted terms and Move to Opportunity's Expected amount are clearer tables: the Bill shows each line's price, VAT, MCC and total with its type and terms, a subtotal per kind and the totals; Quoted terms and Expected amount show each item's price, reservation fee and monthly amortization, with their totals.

## [0.47.1] - 2026-12-10

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The applicant's last, first and middle name on each bill are saved and shown in capitals, like contacts' names. Run migration 0115 to capitalize existing ones.

## [0.47.0] - 2026-12-10

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Edit schedule: Add MCC to Monthly or Balance. Balance puts a line's whole MCC on its Balance payment (one is added when needed); the schedule, computation sheet and CTS follow it. Run migration 0114 first.
- Edit contact has TIN and PRC license no., which fill the bill's applicant details.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- An opportunity opened automatically (a lead when its contact is approved) lists its agent under Assigned to. Run migration 0111 to list them on existing ones.
- Contacts' names, and their spouses', are saved in capitals everywhere, including the spouse's on the form and every name in a CSV import. Run migration 0112 to capitalize existing ones.
- Users' names are saved in capitals too, from Settings (adding or editing a user, agent accounts) and from their own profile. Run migration 0113 to capitalize existing ones.

## [0.46.0] - 2026-12-10

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Every payment recorded in Billing has its AR, filled from the records (buyer, amount, how it was paid, the unit or parking it pays for, who recorded it), and every reservation payment its LOI: AR and LOI links on each payment, and on the contact's Documents.
- Record payment asks for the Bank and Branch on a bank transfer or check, for the AR. Run migration 0110 first.

### Changed

- Paperwork lists each payment's AR (numbered AR-0001, … in the order recorded) and each reservation's LOI, with search and downloads.

### Removed

- Generate AR and New AR: ARs are no longer typed in. ARs made before stay viewable, and any still waiting can be recorded from the bill or voided from the contact's Documents.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A printed computation sheet matches its preview: the same layout scaled to A4, with its shaded bands and boxes and the logo's own colours.

## [0.45.0] - 2026-12-10

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Parking types have VAT (%) and Miscellaneous fee (%), like unit types; new bills start parking lines with them.
- Dashboard: Sales by role shows, for the period, how many sales each team lead role (Broker, Network Partner, ...) made and how much was collected.
- Dashboard: Inventory shows units sold by unit type name (e.g. 2BR, 3BR).
- Paperwork: the AR tab lists every AR with its number (AR-0001, …), buyer, date, unit and amount, searchable by buyer, AR no. or unit, with a download on each row.

### Changed

- Paperwork: Templates and New AR sit in the page header; New AR opens a dialog to pick the buyer, Opportunity first. Tabs show their full names and counts.
- A panel's buttons stay on the right when a long title wraps (e.g. Edit schedule on a House improvement line).

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Generate AR checks the units and parking are in the tower picked, and the tower in the development picked.
- Closing a lead with a waiting AR now says to void the AR in Paperwork, since a lead has no bill to record it on.
- Editing a bill no longer resets a payment schedule's months: a schedule set to, say, 30 months keeps its 30 months and its dates, with the new amounts spread over them.
- Sales by role and the AR's preparer show the person's roles again, instead of "No role" or none.

## [0.44.0] - 2026-12-10

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Unit types have VAT (%) and Miscellaneous fee (%) for the unit and its House improvement; new bills start each line with them. Run migration 0109 first.

### Changed

- Edit bill shows each line as its own block: its kind (Unit, Parking, House improvement), full description, unit type and total, with price and payment terms side by side.

## [0.43.0] - 2026-12-10

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Void AR, on Waiting ARs and on the AR's page: a waiting AR that was made wrong or whose buyer backed out stops holding units and blocking its deal. Run migration 0107 first.

### Changed

- Bill lines show each unit's type (e.g. 2BR) under the unit, and a blank reservation or monthly shows 0 when the opportunity has no quoted fee to share.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- New bills no longer charge House improvement twice: unit lines suggest the unit's own price, and House improvement stays on its own line.
- An AR is no longer refused when its parking (or another of its lines) has no reservation fee: it goes on the lines that have one.
- While an AR waits, no payment can be typed in by hand (a Full payment used to count the AR's money twice): record the AR or void it first.
- Removing a payment recorded from an AR before v0.42.1 puts the AR back in Waiting ARs too. Run migration 0108 first.
- An AR that includes the House improvement's reservation fee pays it on the House improvement line, not the unit's.
- An AR generated while its deal is being closed or deleted is refused instead of landing on that deal.
- An opportunity can't be deleted, nor its contact archived, while an AR waits on it.

## [0.42.1] - 2026-12-10

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Voiding a payment that came from an AR voids all of that AR's payments and puts the AR back in Waiting ARs, so it can be recorded again. Run migration 0106 first.
- Two Generate AR clicks for the same buyer at once no longer open two leads.
- Two template uploads at once no longer leave an unused file in storage.
- A contact's Documents card shows Manage documents and the X/Y count only to people who can open documents; ARs are listed without counting toward it.

## [0.42.0] - 2026-12-10

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Saving a bill says when an AR couldn't be recorded as a payment, and why; it stays in Waiting ARs.
- An AR for several units and parking becomes one payment per line, shared by each line's reservation fee, all recorded together or not at all. Run migration 0104 first.
- Reaching Reservation and Won needs the House improvement's reservation fee and monthly amount paid too, and Generate AR's amount includes its reservation fee.
- An opportunity's amount (and pipeline totals) includes its units' House improvement; Move to Opportunity lists it under Expected amount. Run migration 0105 first.
- A unit type's House improvement price must be above 0; a 0 price no longer adds an empty line that blocks saving the bill.
- A second AR for the same lead adds its units and parking to the ones an earlier AR reserved, instead of releasing them.

### Security

- Generate AR reserves only the units and parking the user's property access allows, and needs both billing permissions.

## [0.41.0] - 2026-12-10

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Edit bill offers Add house improvement on a bill made before its units' types had one: it adds each missing House improvement line with the type's price and fees, to review and save.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Quoted terms fit the bill page's side column without scrolling: each item shows its price, then its reservation and monthly amounts beneath.
- An AR can no longer be recorded as two payments when two people save its bill at the same moment.
- A reservation can't be recorded by hand while its AR is waiting; the bill lists waiting ARs with Record from AR instead.
- A lead with an AR waiting to become a payment no longer expires as Lost, so its reserved units stay reserved.
- An opportunity with an AR waiting can't be moved back to Leads, or closed as Lost or Cancelled, until the AR is recorded.
- An AR goes on the buyer's open opportunity (else their open lead), never on a lost or closed deal; with none, it opens a new lead.

## [0.40.3] - 2026-12-09

### Changed

- Quoted terms sit in the bill page's right column, under Payments.

## [0.40.2] - 2026-12-09

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The bill shows each line's own miscellaneous fee rate (as 7%), not the total fee over the whole price.

## [0.40.1] - 2026-12-09

### Changed

- The bill lists House improvement as its own group with its own subtotal, apart from Units and Parking.
- Quoted terms show a House improvement row, counted in the total.

## [0.40.0] - 2026-12-09

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Each development can have a Fit-Out Agreement template beside its CTS (Paperwork › CTS › Templates). A House improvement line's contract is made from it. Run migration 0103 first.
- New CTS fields for the payment terms: reservation date, equity, first and last due dates, loan takeout balance, tower and the unit's price.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A CTS showed the reservation and monthly payments slightly low; they now match the bill, with the reservation in full.
- Unit tiles in Move to Opportunity and Generate AR show the whole unit identifier; the section name beside it is shortened instead.

## [0.39.0] - 2026-12-09

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Paperwork in the sidebar, with a tab for each document the CRM fills in: AR, LOI and CTS. Each tab's Templates button opens its Word templates, to upload, replace or download.
- AR tab: pick a buyer with an opportunity at Leads or Opportunity (or add one), pick the units and parking, whose reservation fees fill in the amount, then enter the payment as Record payment asks it (with the transaction slip for Online and Bank transfer) and download a filled acknowledgement receipt. An AR is always for the reservation. A new buyer's lead opens at Leads.
- An AR reserves its units and parking for the lead, and Move to Opportunity starts with them filled in.
- When the opportunity's bill is created, each AR becomes a recorded payment on its unit, with its slip and notes.
- A contact's ARs are listed with their other documents. In Paperwork › AR, a buyer who has an AR shows View (a preview to print) and Download.
- The AR stars the box of the payment method used, and prints the bank and branch only for a bank transfer.
- CTS tab: the billed opportunities whose CTS can be generated, each with Generate CTS.
- Contacts list: a Move to Opportunity button on each lead opens the Move to Opportunity form.
- LOI tab: each buyer's letter of intent, filled from their AR (units, reservation fee, cash or check details), to view or download.
- Unit types can have a House improvement (Add house improvement in the unit type designer) with its own price, reservation fee and monthly amortization. A unit of that type gets a separate House improvement line on the bill, with its own schedule and payments.
- Run the database migrations (0098 to 0102) before using this version.

### Changed

- CTS templates moved from each development's page to Paperwork › CTS.

## [0.38.1] - 2026-12-09

### Changed

- Error pages carry the VRA look: the VRA mark, a clear title and a Try again button.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The MCC % on the computation sheet and bill is worked from the unit price, before the discount (7%, not 7.05%).

## [0.38.0] - 2026-12-09

### Removed

- The VAT column in the payment schedule. VAT is part of each payment's Price again.

## [0.37.1] - 2026-12-07

### Changed

- MCC is paid off within the monthly term; the Balance carries none. The computation sheet and CTS follow.
- The payment schedule on a bill shows each payment's Price, VAT, MCC and Total.

## [0.37.0] - 2026-12-07

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Edit schedule shows a VAT column for units with VAT. Like MCC, VAT is added on top of each payment's price.

## [0.36.0] - 2026-12-07

### Changed

- Edit schedule shows each payment's MCC and Total. You enter the price; its MCC share is added on top.
- Deployments build faster: package downloads and compiled pages are reused from the last build.

### Removed

- `deploy.sh`; deploy with `docker compose up -d --build app` instead.

## [0.35.0] - 2026-12-07

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Payment schedules can be built for a chosen number of months at the regular monthly amount, followed by the remaining Balance. Reservation stays separate, and the saved term appears on the computation sheet.

## [0.34.0] - 2026-12-07

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Parking identifiers can use exact custom names such as L2, L3 and VIP1, entered in order in the Unit identifier dialog.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Suggested payment schedules start Month 1 at the full monthly amount one month after Reservation. The reservation reduces the remaining balance, without reducing or skipping the first monthly installment.

## [0.33.1] - 2026-12-07

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Bill editing updates VAT through the same money input used for prices and fees, and calculates the live total with the shared per-line totals, including parking VAT.

## [0.33.0] - 2026-12-07

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- The unit designer's Rooms palette includes Master bedroom, Walk-in closet, Master T&B, Common T&B and an internal Hallway, matching the additional room categories in the three-bedroom unit plan. Master bedrooms count toward the unit's bedroom total.
- Reports can be printed or saved as a PDF (Print / Save as PDF): the report alone, on white paper, with its title and reporting period.
- The agent leaderboard shows units sold in sale opportunities won in the selected period, with each agent's breakdown by unit type. The CSV export includes both.

### Changed

- Printing always uses the light theme, and page buttons never print.
- Report filters use compact action buttons and give date fields more room; the reporting period and Manila time note wrap on small screens.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Agent report totals add database counts as numbers instead of joining them as strings.

## [0.32.0] - 2026-12-07

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- The dashboard has a period picker for payments collected, new contacts and the pipeline's won and lost: Month to date, Year to date, or a whole year from 2026 on (each new year is added when it starts).

### Changed

- VAT starts at a default on each bill line: 12% for parking and for units from ₱3.6M, 0% below. It follows the price until you set another rate.
- Saving a bill remakes the payment schedule of each unit whose price, VAT, fee, discount share, reservation fee or monthly amortization changed. Units you didn't change keep their schedule.

## [0.31.0] - 2026-12-07

### Changed

- The CTS payment schedule names the reservation payment Deposit.
- A married contact's spouse has separate last, first and middle names, so the CTS states the name in order. Existing spouse names move to First name. Needs `npm run db:migrate`.
- A billed opportunity can generate its CTS at any stage (not lost or cancelled), not only from Reservation on.
- Phones: the top bar's bell is easier to tap and the bar clears the status bar in the installed app. Sales by month fits all twelve months, says so when there are no sales, and keeps its legend on one line.

## [0.30.1] - 2026-12-04

### Changed

- Edit bill fills in each unit's reservation fee and monthly amortization with the amounts in use: its own, or its share of the quoted terms.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- An opportunity with a parking slot opens again; it showed "Couldn't load this page".

## [0.30.0] - 2026-12-04

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Each unit and parking slot on a bill can have its own reservation fee and monthly amortization (Edit bill). Blank takes its share of the quoted terms. Needs `npm run db:migrate`.

## [0.29.0] - 2026-12-04

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Each unit and parking slot on a bill gets its own CTS: pick it on the CTS page. The contract states that line's price, VAT, charges, its share of the discount and of each payment.
- With VAT, the CTS payment schedule shows a VAT column. Upload the new template for it to show.
- Each unit and parking slot on a bill has its own payment schedule, payments and balance. Record payment asks which unit it's for; payments from before show Not assigned until you assign them. Needs `npm run db:migrate`.
- The computation sheet is per unit or parking slot too: pick it on the sheet.

### Changed

- The opportunity's units show their prices, in tidy tiles with parking marked.
- Rooms on a floor plan show their area in sqm.
- The CTS notice addresses read one item per line, evenly spaced (new template).

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The computation sheet shows the bill's own VAT rates (or No VAT) instead of always 12%.

## [0.28.1] - 2026-12-04

### Changed

- A bill shows its VAT rate beside the VAT, as it does the miscellaneous fee's percent (VAT · 12%).

## [0.28.0] - 2026-12-04

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- A bill has a Computation sheet, laid out as the sales team's: buyer, project, tower, unit, unit type and floor area; the unit price (and parking), selling price, discount, net selling price, VAT and miscellaneous customer charges (MCC) to the total; then every scheduled payment with its amount, its share of the MCC (spread over the monthly payments) and its total. Print it or save it as a PDF.
- The CTS payment schedule has Misc and Total columns, as on the computation sheet: each payment's price part, its share of the units' miscellaneous charges and what the buyer pays. Upload the new template for it to show.

## [0.27.1] - 2026-12-04

### Changed

- On the CTS, the down payment is the reservation, and the balance is the purchase price less it, paid by the schedule. The schedule table lists the bill's payments as they are, scaled to the purchase price (the bill also schedules the miscellaneous fee), so its total is the units' price.

## [0.27.0] - 2026-12-04

### Changed

- A bill's payment schedule shows, under each payment with parking on the bill, its units and parking parts (Units ₱45,000 · Parking ₱15,000), split by their share of the price. The CTS splits each payment the same way, so its schedule matches the bill's Units parts.
- Units and parking show apart, as the CTS sells the units alone: a bill groups its items under Units and Parking with a subtotal each, and its totals show both before the selling price; an opportunity's Value shows the split under it (Units ₱9,000,000 · Parking ₱3,000,000). Parking is a parking slot, or a unit on a floor named Parking, the same everywhere.
- The CTS states a balance of zero ("ZERO PESOS (PhP0.00)") when the monthly payments cover the whole price, instead of leaving 3.03's blank; it stays blank only when there is no price.
- A bill's suggested payment schedule counts the reservation toward the first month: Month 1 is the monthly amortization less the reservation fee (any rest comes off the next month), so the payments still add up to the total. Schedules saved by hand are unchanged. The CTS follows.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The CTS payment schedule sits right under "…the following:", centred on the page, in Word and in the preview, print and PDF (the preview had ignored table placement).
- The CTS payment schedule lists the same payments the bill shows: the saved schedule, or, until one is saved, the one suggested from the quoted reservation fee and monthly amortization. Before, an unsaved schedule showed only the balance.

## [0.26.0] - 2026-12-04

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- The CTS can list the payment schedule from the bill as a table (payment, due date, amount, then the total): the reservation and each monthly payment as billed for the units, and the balance the contract states, so the rows add up to the purchase price. Template fields: {#schedule}{label} {due} {amount}{/schedule} and {schedule_total}.
- A property's units can be named by letter alone (A, B, C), a new choice beside Letters (2A, 2B), Numbers and Custom when naming units in Design. Parking named by floor keeps its floor (P2A).

### Changed

- The CTS states the total floor area when it covers several units (three 56 sq m units read 168 sq m); when one of them has no area, it names each known one instead.
- The CTS covers the development's units only: parking slots, and units on a floor named Parking, are left out of the unit list, the purchase price and VAT, and the reservation, down payment, first installment and balance (parking's quoted share of each payment comes off).
- The CTS preview, print and PDF keep every line of a paragraph evenly spaced; before, some lines sat further apart than others.
- The CTS keeps the template's own wording and only fills its blanks: a blank the CRM has no value for (a spouse, a phone, a down payment of zero) keeps its original line, and "Filipino" stays as written unless the contact's citizenship says otherwise.
- The CTS says a sale is VAT-exempt when its bill has no VAT (0%, the default), and "inclusive of value-added tax" only when it has some, with the new {vat_clause} field.
- A property can have several unit types with the same name, such as two "2BR" designs at different prices. The unit's Price & type list and the floor designer show each type's price beside its name to tell them apart.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- The CTS preview, print and PDF number sub-items as the contract does (3.03, 4.01), not 03.03 and 04.01.
- Units of the same type can have different prices: a price set on a unit (Price & type) is no longer wiped when its unit type is saved. Units without their own price still follow the type's.
- The CTS finds a unit's type and floor area wherever they are recorded: the unit's own area, its type's, the size it is drawn on its floor plan, or its type's drawing. A unit placed from a type on the floor plan but never linked to it now shows that type.
- Generate CTS always makes the contract again from the latest details, even when going back and opening it a second time; before, the app could show the copy it made the first time.
- The CTS no longer repeats "Philippines, Philippines" when the buyer's address already ends with the country.
- The CTS says a buyer's civil status as it is: "single", "married to [spouse]", "widowed" and so on, with the new {buyer_civil_status} field, instead of "married to" for everyone. A field that is empty can be left out with its comma (as the Fairfield template now does for citizenship and civil status).
- When Generate CTS can't make the contract, the preview says why (the opportunity's details couldn't be read, or the template's fields) instead of always blaming the template.
- An empty field on the CTS stays empty: a blank citizenship no longer becomes "Filipino", and no spouse no longer draws a line.
- Generate CTS uses the buyer's latest details: when the contact was edited after the bill was saved, its name, address, phone, email, TIN and citizenship win over the bill's applicant details, and the other way round.

## [0.25.0] - 2026-12-04

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- A married contact has a Spouse's name, asked for on the contact form when Civil status is Married and shown on the contact's page. Another status clears it. The CTS fills it in with {buyer_spouse}.
- A CTS template can fill in when and where it is made: {signing_day} (4th), {signing_month}, {signing_year} and {signing_place} (the development's city), from the day Generate CTS is used.
- The CRM can be installed as an app: Install in Chrome or Edge on a computer or Android, or Share → Add to Home Screen on an iPhone. It opens in its own window with the VRA mark as its icon.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- A property's Give access to everyone now leaves out Sales and Accounting Administrators, as it does Administrators: they already see every property.

## [0.24.0] - 2026-12-03

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- A new role, Accounting Administrator, with the same access as Administrator: every permission, all records, and only a Super Administrator can change it.

### Changed

- The Dashboard's Leads expiring list is shorter: about 3½ leads show before it scrolls.

## [0.23.1] - 2026-12-03

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Take photo opens the camera on top of Move to Opportunity instead of behind it, and its message when the camera can't start has a Close button.

## [0.23.0] - 2026-12-03

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Move to Opportunity can take the buyer's ID with the camera: Take photo, beside Upload, opens a live view with an ID-card frame, and Capture keeps only what is inside it. The address is then read from it as from an upload.

### Changed

- The team lead line under Assigned to on the contact form no longer says "set in Settings → Users".

## [0.22.1] - 2026-12-03

### Changed

- On the contact form, picking who it's assigned to always says who the team lead will be ("Team lead: Mira Lim" or "No team lead"), set in Settings → Users.

## [0.22.0] - 2026-12-03

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- For an address outside the Philippines, Province or state and City are now dropdowns listing that country's provinces or states and the chosen one's cities, on the contact form and in Move to Opportunity. Where a country or province has no list, the field stays typed.

### Changed

- Two contacts can share a mobile number, since family members often use one phone. The form and CSV import warn about it, as they do for the same name, but still save; an email still belongs to one contact only.
- The Dashboard's Leads expiring has a search (name, property or person) and scrolls inside its panel, so a long list no longer stretches the page; Show more is gone.
- The contacts CSV export adds the name of the person each contact is assigned to (assigned_first_name, assigned_last_name), and leaves the team lead blank when it is that same person, as the list does.
- The Contacts list has one Assigned to column: the person's name, their role, and their team lead under them when they have one. The separate Team lead column is gone. A contact a broker works themselves now shows that broker under Assigned to, not Unassigned.
- A contact's Company is now called Business name, on the form, the contact's page and the CSV export (business_name); imports still accept company_name.

## [0.21.0] - 2026-12-03

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Addresses have a Country, Philippines by default, on the contact form and in Move to Opportunity. The Philippines keeps the province, city and barangay lists; any other country has typed Province or state, City and Postal code, and no barangay.
- Reading an ID recognizes an address abroad: it picks the country the address ends with ("USA", "Japan") and fills the rest in as the street, marked Please check. A Philippine address sets the country back to Philippines.

### Changed

- Generate CTS opens a preview of the filled-in contract, page by page as in Word, with Print / Save as PDF and Download Word. A page that runs a few lines long is set slightly smaller so the contract prints on the same number of pages as in Word.

## [0.20.0] - 2026-12-03

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- A new role, Sales Administrator, with the same access as Administrator: every permission, all records, and only a Super Administrator can change it.
- Each development can keep a CTS template: a Word file whose blanks are marked as fields such as {buyer_name} or {price_words}, uploaded, downloaded or replaced on the development's page. An opportunity at Reservation or later then has Generate CTS, which downloads the contract filled in with the buyer, units, purchase price, down payment, monthly payments and balance from its bill. Spouse, signing date and place, and the notary part stay blank to fill in by hand.

### Changed

- The contact form's Assigned to list names each person's role ("Juan Cruz · Sales manager"), and the Contacts list shows their role under their name.
- Anyone whose role has its own commission rate (above 0% in Settings → Commissions) can be assigned a contact or opportunity, and receive handed-over records, not just people with the Agent, Broker and Master broker roles.
- A won sale pays the person it's assigned to their own role's rate when there is no commission link between their role and their team lead's; before, they earned nothing. A link, when set, still decides both shares.
- The floor menu no longer repeats Rename at the bottom; each floor's pencil renames it.
- Contacts, opportunities and viewings say Assigned to and Team lead instead of Agent and Broker (lists, forms, filters, exports, Reassign, Reassign team lead and the permissions), since anyone whose role has a commission rate can hold them; each person's role still shows beside their name. Agent and Broker now only name roles.

## [0.19.0] - 2026-12-03

### Changed

- Every page's summary figures (Dashboard, Billing, Payments, Tasks, My tasks, Marketing, My team, Lost opportunities, Settings and the Agents, Sales and Forecast reports) read as one strip: each figure divided from the next, its label (with a muted qualifier like "all time"), the value large and a short line under it; zeros are muted, and the filter in use is tinted with a line along its foot. Strips wrap without leaving empty grey cells.
- The Dashboard's key figures read as one strip in two parts. Expected · all time (what every open bill adds up to, with what is left to collect), Payments collected · all time (with how many) and Payments collected this month (every type, with how many); then Active contacts (not yet converted) and New contacts this month. Zero figures are muted. Won sales value, Reservations received this month and the Summary panel are gone.
- The Dashboard's This week panel replaces Upcoming tasks & viewings and Open tasks by due date: a strip of Overdue, Today, Next 7 days, No due date and Done this week, then Overdue (with how many days late and the due date), Today and Next 7 days, each saying "Nothing scheduled" when empty, and a Calendar link. The task-counts permission is now called Show task counts this week.
- The Dashboard's Opportunities by stage becomes Pipeline, beside This week: open opportunities per stage as bars, then what closed with a switch between this month, last month and all time, a won-against-lost bar, Won, Lost, Win rate and Value won.
- The Dashboard's Properties panel becomes Inventory: units and parking sold out of all (with how many are available), then each property with its status and units sold as a small bar, or No units yet, and a link to all properties past the first 8.
- The Dashboard's Closing in the next 30 days becomes Leads expiring (30-day hold): every open lead, soonest to expire first, with where and whose, the days left and the date it expires, and a bar that empties as the hold runs out (amber within a week, red within 3 days). It shows 6 at a time with Show more. Its permission is now called Show open leads.
- The Dashboard's Won sales & forecast chart becomes Sales by month: won in the last 6 months and the forecast for the next 6 as totals, then a bar per month (solid for won, dashed for the forecast weighted by close chance) around a today line.
- Recent activity is no longer on the Dashboard; Settings → Logs keeps every change.
- An opportunity's page matches the other detail pages: Change stage is the main button, Reassign agent and Delete opportunity move into an Actions menu as on a property's page, and Back comes last; Value, Expected commission and Probability read as one strip; contacts, agents, commission and tasks are plain divided lists; and empty panels show a short line.
- Every log reads as one timeline: an opportunity's Stage history and Activity, a property's History, an automation's Activity and Settings → Logs. Each entry has its date and time on the left, a marker on a line, a sentence with a coloured verb ("Moved back to Leads", "Updated contact Maria Santos"), who did it, and any note in a soft box. Stage history opens with the current stage, since when, and how many changes and moves back, and says how long each stage lasted. Long logs show the newest 6 with Show earlier.

## [0.18.0] - 2026-12-02

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- A notification bell in the header lists payments due within 7 days or overdue (from each bill's payment schedule), your own tasks due soon or overdue, and your events in the next 7 days. Unread ones are counted on the bell; open one or Mark all read to clear them, and View all opens the full list. Run `db:migrate` first.

## [0.17.0] - 2026-12-02

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- A payment schedule's due dates can be set all at once: pick the first due date and Set all dates puts each payment a month after the one before.

## [0.16.0] - 2026-12-02

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Each designed floor in the floor menu has a download button that saves its floor plan as a PNG image: every unit with its identifier, size and status colour.

### Changed

- In Contacts, the stage bar of a contact still in Leads is the logo's blue; later stages stay amber.
- Property, unit and parking statuses use new colours everywhere (lists, tiles, floor plans, the 3D view and the Dashboard): Available is the logo's blue, Reserved orange, and Sold green.
- Unit and parking tiles in the opportunity form are tinted their status colour.
- A property's Status offers only Draft, Active, Sold and Inactive. A property already on another status keeps it until it is changed.
- Bank transfer payments need a transaction slip uploaded, like Online payments.
- A bill's units read as one table: unit, price, miscellaneous fee and VAT on one row each, with the column names once at the top (stacked on phones).
- Moving a lead to Opportunity no longer requires the client appointment form. It can be added under Other documents when there is one.

## [0.15.0] - 2026-12-02

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Each bill line has a VAT (%), 0 by default. VAT is added on the unit price and shows on the bill and the printed statement. Run `db:migrate` first.

### Changed

- Picking units and parking for an opportunity uses small tiles in a grid: a tick, the code (and section), and the price, or Reserved or Sold out when it is no longer for sale.

## [0.14.0] - 2026-12-02

### Changed
- Contacts shows as a table again: Contact (with a New mark and their employment), Stage (a four-part bar per opportunity, from Leads to Won, with Won or Lost in colour; a lost one lights as far as it got, and a contact with several opportunities shows each, named by its development), Agent, Broker and Added, then Open and the actions menu. On phones each row stacks with its labels.
- The Dashboard's panels and charts use the shadcn card and chart styles: a legend under the sales chart and cleaner tooltips showing each series' colour and value.
- Messages (toasts) appear at the bottom right as one solid strip in the app's purple, with the message, a close button and, when there is one, an action button; the icon and the countdown stripe are gone.
- A property's Access page matches the other lists: the property's name in the header, a search and Give access on one line, and the people with access as a table with Change and Remove access in each row's menu. Giving or changing access opens below the table, with Whole property or Some floors and units side by side, small unit tiles, and a slim Save bar.
- The Properties list is a table: each property's code, name and location, its type and development, its status, how many units are free with a bar and its floors, and Access and Open.
- Developments matches the other lists: the one-line search and status header (no Search button), and a table, without the cover photo, with each development's code, name and location, its phase as a four-step bar, its properties, its unit count, Edit and Properties.
- The VRA Land logo is redrawn sharp from its own woven bars: the sidebar shows the mark alone (no blurred lettering, no white square in dark mode), and the sign-in page shows it as slowly turning 3D blocks that lean toward the pointer (still when reduced motion is on).
- Lost opportunities shows each breakdown (by reason, agent and month) as ranked rows with a bar for each one's share of all lost opportunities, instead of tables; months read "Nov 2026".
- Marketing lists show each record as a card: campaigns with their channel, template, schedule and sent progress (failures in red); follow-ups with their trigger, steps and people; email and SMS templates with their subject or text, category and status.
- The Marketing page's recent campaigns and follow-ups, a campaign's Delivery list, and a follow-up's people and activity show as rows instead of tables: each recipient lists only the steps it reached (sent, delivered, opened, clicked) with any error in red.
- An opportunity's Stage history and Activity, and a property's history, show as rows: the change (from → to), who made it and the note, with the date on the right.
- Reports show their lists as rows instead of wide tables: won sales with agent, property and close date; agents ranked with their figures and a bar against the top seller; forecast stages with a bar for their weighted share; and each projected month with its range.
- Settings → Logs shows each entry as a row: the record and action, who and when, and which fields changed; View opens each change as before → after.
- The opportunity list's search, stage and status filters sit on one line, like the Properties list. Billing, Payments, Documents, Archived contacts and Archived properties use the same header.
- Contacts', Tasks', My tasks', Users' and the Marketing lists' headers and lists stand on the page like Properties, with the same white, taller search box and filters; the search and filter fields on Tasks, Users, Marketing and Logs take the same look.
- Sort sits on the same line as the search and filters on Contacts, Tasks, My tasks and Users, instead of on its own line above the list; on phones the filters share one row under the search box. Logs' header stands on the page too, with the entries in their own card.
- The paging bar under lists is cleaner: "Rows per page" on the left and one grouped set of page buttons on the right, with no divider line. It now says "Showing 1–10 of 23" on the left, keeps rows per page beside the page buttons, shows no page buttons on a single page, and disappears when the whole list fits at the smallest page size.
- The search, filter and sort fields above lists, the filter chips and the paging controls stand out from the page: a clearer border and a soft shadow (a stronger border in dark mode).
- The opportunity list shows each opportunity as a card: status, code and stage, offer type, agent, and its value with a probability bar and close date.
- List cards use the app's own colours with a quieter tile, and each property type has its own icon (condominium, house, townhouse, lot, farm, store, office, warehouse).
- The Payments list shows each payment as a card: its kind and method, code, units, broker and invoice no., the amount with the date paid, and Open bill.
- Tasks and My tasks show tasks as a table: task with its contact, type, priority as signal bars (urgent in red), due date with "3 days overdue" or "In 2 days", assignee, and the status and edit buttons; reminder, creator and linked records sit under the title. On phones each task wraps into a row without the header; a Sort menu replaces the column headers.
- Documents and Archived documents show each shared file as a card: its kind and size, who uploaded it and when, with Download and Archive or Restore.
- My team shows each person as a card: photo, name and status, role, email, phone and last sign-in, and their leads and open opportunities.
- Settings → Users shows users as a table: photo and name, email, phone, role, what they can see (Own records, Own + agents', All records), and last sign-in, with Edit (or View profile on your own) and the actions menu; a deactivated, invited or suspended user is greyed with a status badge under the name. Archived users show each user as a card. A Sort menu replaces the column headers and the extra-columns toggle.
- Archived contacts and Archived properties show each record as a card with Restore: a contact with its stage, code, email, agent and archive date (or Expired); a property with its type icon, code, location and archive date.

## [0.13.1] - 2026-12-01

### Changed
- On the bill page, each payment is more compact: its date and delete button sit on the right instead of on a line of their own.

## [0.13.0] - 2026-12-01

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Each bill has a payment schedule: the reservation, then the monthly amortization each month until the total is paid, with due dates. Every payment shows Paid, Partly paid, Overdue or Upcoming. Billing managers can change any payment's name, due date or amount, add or remove payments, and save the schedule for that bill; it must add up to the bill total.

### Changed
- The Properties list shows each property as a card: an icon by type, its status, location, type and code, how many units are free with a bar, and Access and Open buttons. Property types are chips with counts beside the search.
- The Contacts list shows each contact as a card with their stage, agent, broker, date added and employment, an Open button and the actions menu; a Sort menu replaces the column headers, and the extra-columns toggle is gone.
- The Billing list shows opportunities as a table: contact with its status (and share paid when partial), code and stage, unit (+ more), paid with a bar, and balance, with Record payment (a cash icon) and Open (or Create bill); a footer totals what is paid and what is left. On phones each bill wraps into a row without the header. The status filters sit beside the search.
- The bill page is simpler to read: the balance due, paid, total and monthly amortization sit in one strip at the top with Record payment as the main button, then the bill's items, payments, quoted terms and details each in their own plain panel. The printed statement is unchanged.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- On the bill page, a long address (or other long detail) wraps onto more lines instead of running into its label.

## [0.12.3] - 2026-12-01

### Changed
- A bill's quoted prices and fees have a Monthly amortization column, so units, parking and the total each show theirs, on screen and in the printed terms. A parking type's summary shows its monthly amortization too.

## [0.12.2] - 2026-12-01

### Changed
- Room names on the property's floor view are a small one-line tag (name and size), so they no longer cover the room.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- The unit window no longer opens with a focus box around its close button.

## [0.12.1] - 2026-12-01

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- The property's floor view now shows each room's size under its name, as the unit plan does, once zoomed in close enough to read room names.

## [0.12.0] - 2026-12-01

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Each room on a unit type's plan shows its size under its name (for example 2.9 × 4.7 m), and a unit's details list every room with its size.

## [0.11.0] - 2026-11-27

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- A won opportunity's Commission card has Recalculate, for users who manage commission rates: it replaces the commission with today's commission rules for the current agent and broker, and is logged.

### Changed
- An agent under a broker is paid only by the commission rule linking their role to the broker's; with no such link, no commission is recorded. Only an independent agent earns their own role's rate.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- An agent with no separate broker who holds several roles earns the first role's rate that is above 0%, instead of no commission when another of their roles is at 0%.

## [0.10.0] - 2026-11-27

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Each column of the sales pipeline has a search: find an opportunity in that stage by contact, code, unit, parking, property or agent. A full column's "See all in the list" keeps the search.

## [0.9.0] - 2026-11-27

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Parking can have a monthly amortization, set on a parking type or on one slot. It adds to an opportunity's monthly amortization and to the monthly payment Billing expects, and quotes show the unit and parking parts apart. Run `npm run db:migrate` (migration 0086).

## [0.8.1] - 2026-11-27

### Changed
- The contact form asks for the last name first, then first name and middle name, as Billing's applicant details do.
- Sections are called sections in the code too, not floor groups; nothing changes on screen.
- Unit identifiers are called identifiers in the code, not numbering or code; nothing changes on screen.
- Parking slots, a property's parking slot limit, and a development's properties use those names in the code too; nothing changes on screen or in the API.
- Moving an opportunity between stages is split into smaller steps in the code; it works the same.
- The dashboard's data loads in four parts (contacts, sales, work, inventory) in the code; it shows the same figures.
- Move to Opportunity and Change units check the user's permission before anything else, and their reads and form rules live in their own files; they work the same.
- Saving a bill and recording a payment give each refusal's message where the rule is checked; the messages are unchanged.
- Adding a user and adding an agent share one way of creating the sign-in account; both work the same.
- Form rules for users, units and property access live with the other form rules in the code; nothing changes on screen.
- The Move to Opportunity window is built from one part per step (documents, property interest, financing, expected amount); it looks and works the same.

## [0.8.0] - 2026-11-27

### Changed
- Editing a contact no longer requires the agent, budget range, province, city or barangay. Leaving the agent blank keeps the current one.
- Billing and Move to Opportunity change the stage under the permission they already checked, instead of checking it a second time.
- Dashboard amounts drop a trailing ".0" (₱9M instead of ₱9.0M), as property tags do, and a contact's annual income keeps its centavos.
- Units and parking slots are treated as reserved or sold out by one shared rule everywhere.
- When another opportunity has reserved a unit or parking slot, Billing names every one taken, as the pipeline does, instead of only the first.
- Who can see which contacts and opportunities is decided by one shared rule in every list, report and export.
- Opportunities read their units from one list everywhere; older opportunities with a single unit are moved onto that list. Run `npm run db:migrate` (migration 0085).
- An opportunity's parking amount shows whenever it has parking slots listed, going by the list itself rather than a separately stored count.
- A bill's summed label and price are named for what they are in the code (items label and total); nothing changes on screen.
- A unit's, floor's and parking slot's property is called the property in the code too, not the building. A Move to Opportunity form left half-filled before this update starts fresh.
- The Agent on a contact or opportunity has one name in the code instead of five; tasks keep their Assignee. Nothing changes on screen or in CSV files.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- The sign-in page fits phones: the form scrolls with the page, "Remember me" stays a square checkbox, and its links stay on one line with finger-sized tap targets.

### Removed
- Retired database columns nothing used: an opportunity's old reservation-fee paid date and payer, and the unused password field on users. Run `npm run db:migrate` (migration 0081).
- Twelve property columns left from the old property form (property-wide prices and fees, commission rate, lot area, bedrooms, bathrooms, purchase type, cover image). Prices live on unit types, parking types and slots. Run `npm run db:migrate` (migration 0082).
- The empty Offers card on opportunities, and the unused offers, property media, e-sign and contact category tables. A table that still holds rows is kept, so no record is lost. Run `npm run db:migrate` (migration 0083).
- Fields nothing ever filled in: a property's own floor area (no longer shown on bills), a development's map position, an opportunity's financing type and agent split, a contact's last-contacted date, calendar and e-sign provider ids, and the organization's street address. A column that holds any value is kept. Run `npm run db:migrate` (migration 0084).

### Security
- Email and lead-expiry logs go through the app logger, and email logs no longer record the recipient's address.

## [0.7.1] - 2026-11-26

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Billing totals and payment checks use the same bill-scoped payment sums, keeping payment IDs from being mistaken for bill IDs.
- Missing reservation and first monthly payments are identified by a code instead of message wording, keeping pipeline hints and payment-recording guidance consistent when messages change.
- Property links on the calendar, viewings, tasks and document pages opened a missing page; they now open the property.
- The properties CSV export shows unit status as Reserved and Sold out, as the app does, instead of "Deposit paid" and "Sold".
- The opportunities CSV export and the opportunity list show status and type as words (Open, Won, Sale) instead of raw values.
- Contacts saved with an older stage (lead, prospect, past client) show as Active or Inactive instead of the raw value, on the list and in the contacts CSV.
- "Deal" no longer appears in the app: the contact form step, follow-up trigger, user handover prompt and several messages say Opportunity.
- Client, buyer and customer now read Contact: the contacts page description, the bill's Contact section, the contact detail's Property interest heading, loss-reason examples and several messages.
- Building, inventory, parking spaces and access grant now read property, units, parking slots and Property access in messages, Logs and the opportunity checklist.
- The contacts table, permission help and the dashboard say Agent and "Your records" instead of "Assigned agent" and "assigned to you".
- A property's and an opportunity's sale, rent or lease field is called Offer type everywhere: the property and contact forms, the contact and opportunity pages, and both CSV exports (was Transaction type, Listing and Type).
- About 90 error messages and page error headings now read "Couldn't …" (for example "Couldn't save the task."), as the rest of the app does, instead of "… could not be saved" or "Failed to …".

## [0.7.0] - 2026-11-26

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- A unit's Price & type dialog shows "Billed at ₱X" when an open opportunity's bill holds a different price for it (for users who can see Billing).

### Changed
- A reserved or sold unit or parking slot keeps the price on its bill: its price field in Properties is greyed out with "Price is on the bill.", and the price can only be changed in Billing.
- A won opportunity's commission is set once, at the price it was sold for: reopening it, changing the price in Billing and winning it again keeps the same commission. It is dropped only if the opportunity ends Lost or Cancelled, and saving the contact meanwhile can't change it. While reopened, the opportunity page still lists it, marked "From the first win".
- Marking an opportunity Lost, from the pipeline board or the opportunity page, asks for a loss reason (and optional notes), so Lost analysis groups by real reasons. Every organization without loss reasons gets a starter list (migration 0078), and new organizations start with it.
- On Settings → Roles and a user's Permissions, a dashboard panel can only be ticked when the role can open the module it shows: without it, the panel is greyed out with "Needs View sales pipeline" (or similar), and unticking a module unticks its panels.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Changing a unit type's price, or giving a reserved or sold unit another type (in unit details or on the Design page), no longer changes that unit's price; it keeps the price it was sold at.
- Changing an opportunity's units no longer reprices a unit already on its bill after the unit is renamed or its bill line is relabelled.
- A stale tab can no longer move a lead whose contact was archived meanwhile, or change units on an opportunity that went back to Leads; both now say what happened.
- Moving to Opportunity (including an approved request or reopening a Lost one) refuses units or parking another opportunity has reserved since, naming them, instead of landing on a unit already held elsewhere. Going back to Leads also clears the old amount, so the lead's card and pipeline totals stop showing the released units' price.
- Deleting an opportunity updates the dashboard and Billing right away.
- A Cancelled opportunity reopens only to Leads or Opportunity, like a Lost one, so it can't skip the payment gates straight to Reservation or Won. Deleted opportunities no longer keep a retired Cancelled stage active.
- Move to Opportunity checks that you're allowed to move the lead (for example, a broker who isn't its broker) before saving anything, instead of saving the details, documents and units and then refusing the move.
- Reopening a Lost opportunity clears its loss reason and notes, so an open or Won opportunity no longer shows why it was once lost.
- Removing a payment cancels a move to Won or Reservation that was waiting for approval on it, instead of leaving a request that can no longer be approved.
- Won and lost counts on the dashboard (this month and the win rate) and Lost analysis include opportunities whose contact is archived, so expired leads count as lost and archiving a contact no longer rewrites past months.
- Lead expiry skips leads with a move waiting for approval, so a later approval can't reopen an expired lead. An expired lead now shows in the opportunity's activity and is filed under the loss reason "Client unresponsive" when the organization has it.
- Reassigning an opportunity's agent also moves it to the new agent's broker, so that broker can see and move it and earns on it. On a Won opportunity the commission shares move to the new agent and broker as they were won, instead of being recomputed at today's rates.
- Changing an opportunity's units keeps the billed price of units and parking it already holds, even if their list price changed since; only new picks take today's price. Saving Change units without changing anything no longer re-quotes the reservation fee and amortization at today's amounts.
- Removing a payment can no longer strand an opportunity: in Won, neither the reservation nor the first monthly payment it stands on can be removed, and a Reserved or Won opportunity always keeps some reservation money. Move it back a stage first.
- A lead that goes back to Opportunity with different units gets its bill rebuilt for the new pick, the same as Change units, instead of keeping the old units and price.
- Reopening a Lost opportunity to Opportunity works again: it asks for a reason like other moves back, instead of opening the Move to Opportunity form, which always refused it. A lead lost before reaching Opportunity is told to reopen to Leads first.
- An opportunity with any payment can't be marked Lost (or Cancelled) until its payments are removed in Billing, so paid-for units are never put back on sale while the money is still recorded. This includes Won opportunities that aren't fully paid.
- Moving an opportunity back to Leads lets go of its units, parking and quoted fees (they go back on sale), and its history says which. An opportunity with payments can't move back to Leads until they're removed in Billing, so paid-for units are never left held by an opportunity that no longer lists them. Move to Opportunity then starts from a clean pick: earlier picks that were taken since (from the opportunity, the contact's preferences or this browser's draft) are removed with a short note, instead of blocking the move.
- Move to Opportunity no longer hides why it can't continue: the unit count says how many picks aren't on the floor shown ("5 units selected · 3 not on this floor"), the message says how many are no longer available or shared with you, and Remove them drops just those, keeping the rest.
- The dashboard's money strip no longer leaves an empty grey block when a role sees only one or four figures; the figures fill the row.
- A floor's or unit's size can no longer be set smaller than what's drawn on it, so a mistyped number (such as 6 on the way to 66) no longer squashes the whole design. Growing it is unchanged.

## [0.6.0] - 2026-11-25

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- An "Export opportunities" permission for the Opportunity list's CSV, like Export contacts. Every role that can view opportunities keeps it (migration 0077); without it, the Export button is hidden.
- "Access all properties" and "Manage shared files" permissions. Administrators had both by role; they keep them (migration 0076), and unticking them now works. Giving property access no longer skips its permission for Administrators.
- Custom roles with "Move opportunities between stages" can move opportunities: like an Agent with own records, a Broker with team records, a Sales Manager with all records. Built-in roles move as before.
- A "Manage prices" permission for prices, reservation fees and monthly amortization on unit types, parking types, units and parking slots. Every role with "Design properties" keeps it (migration 0074); without it, types can still be designed and renamed, and prices and fees show but can't be edited.
- In Design floor and Design unit, pick several pieces with Shift or Ctrl + click, or Shift + drag a box (Ctrl+A picks all), then move, duplicate, copy (Ctrl+C, Ctrl+V) or remove them together.
- A unit on Design floor can be resized from its corner; its rooms stretch to fit, while its unit type, area and price stay the same.
- The Identifier window also names parking: across the whole property (P1, P2, P3) or by floor like the units (P2A, P2B or P201, P202). New slots follow it, and saving renames this floor's slots, or every floor's when "Apply to every floor" is ticked.

### Changed
- The Properties list is tidier: filters sit in a grid on tablets, rows breathe more, and granted access reads "of 12 units" with the floors underneath.
- On the 3D floor view, each parking slot shows a small chip with its identifier, coloured by its status, in place of the painted number.
- `db:sync-permissions` also refreshes permission descriptions from the catalog and lists keys the catalog no longer has; run it after `db:migrate` (now in the README).
- Permission names and descriptions follow the wording guide ("Give property access", opportunities, expected close, property access instead of grants), say what else each one needs, and "See own records" shows as always on. Some opportunity errors now say contact and property instead of client and building.
- The "Manage floors, units and parking" permission is now called "Design properties" and says what it covers: the Design page with unit and parking types, floors and floor plans, sections, unit identifiers, units and parking. "Edit properties" no longer mentions prices, which are set with "Manage prices".
- "View billing" opens Payments too, read-only: brokers can see and export the payments on their opportunities, and the dashboard's payment figures no longer lead them to Forbidden. Recording and removing payments still need "Manage bills and payments".
- The dashboard shows Reservations received this month (reservation payments since the 1st, with how many) in place of Reservation value, and no longer shows Open opportunities. The Summary leaves out Viewings scheduled while Upcoming tasks & viewings already lists them.
- Wording follows the guide in a few more places: the dashboard's availability panel is called Properties, the parking window says "Parking slot P1" and "Remove slot", the contact form's error reads "Review the highlighted fields below.", and the billing and payments CSV money columns say "(PHP)".
- If properties, floors or units can't load in the unit picker, a message says so instead of the list just staying empty.
- Design floor works like Figma: Assets and Layers on the left, the plan in the middle, and a Properties panel on the right (identifier, unit or parking type, X, Y, W, H, rotate, flip, duplicate, remove; with nothing picked, the floor size, identifier and copying to other floors). Double-click a unit, or use Edit rooms, to edit its unit type's rooms right there; saving it updates every unit of that type. New unit types can be added from Assets.
- Design unit uses the same layout, and rooms can now be flipped (Flip or F), such as a door swinging the other way.
- A picked piece in Design floor and Design unit stands out clearly: tinted, with a solid outline and halo drawn over its neighbours.
- On the Design page's 3D view, pointing at a unit no longer swaps its chip for the large tag (identifier, section, status); only its wall sizes show.
- "Apply to every floor" in the Identifier window starts unticked, so saving changes only the floor you're designing unless you tick it.
- In Design floor and Design unit, a picked piece has a Duplicate button (also Ctrl+D): the copy is the same size and sits right beside the original instead of overlapping it, and a copied parking slot or unit gets its own identifier.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- A development's page shows Edit only on the properties you can actually save, instead of opening an edit page that then refuses.
- On Settings → Roles and a user's Permissions, Manage users, Delete and Restore users and Manage roles are listed under Settings instead of as separate "users" and "roles" groups at the bottom.
- Broker-type roles (License Broker, Network Partner, Sales Executive, Sales Director, Consultant) can invite others to events on older databases too, as on new ones (migration 0075).
- The floor menu has a Rename item for the current floor, so floors can be renamed from the keyboard or a screen reader. Windows such as Design floor, Identifier and Price & type no longer log a missing-description warning.
- A broken property link in floor setup (or any property change) shows a message instead of an error page.
- Units renamed in Design floor or with "Apply to every floor" get a "Unit 301 was renamed to 310" entry in their history, like a single rename.
- The dashboard's Floors count only counts the floors an agent has access to, like the units and parking beside it.
- When only parking sets a reservation fee, the unit reservation fee shows "—" instead of ₱0.00 on the bill and in the opportunity windows.
- Saving two floors of a property at the same time no longer gives two new parking slots the same identifier, and swapping two slots' identifiers in one save works. A clash between slot names now says "Two parking slots would share an identifier" instead of talking about units.
- Renaming units and copying the floor in the same save gives the copies the new identifiers (301 renamed to 310 becomes 510 on the 5th floor, not 501).
- Record payment refills the amount when you change the payment type or the bill, and clears a suggestion that no longer applies, such as the reservation fee left after switching to Monthly. An amount you typed yourself is kept.
- Roles that can see dashboard figures but not Summary see Active contacts again, in the key figures.
- In the full-screen floor view, windows and menus opened from a unit (View photos, Add photo, Price & type, Rename) show on top instead of hidden behind it.
- In the opportunity windows, parking with no floor can be picked again (listed under the chosen floor's parking). The selected count, Clear parking selection and the "no longer available" warning show even on a floor without parking, and slots chosen on another floor are named ("P5 on another floor").
- A suggested bill's parking lines add up to the parking amount quoted on the opportunity, even if a parking price changed since. Very old opportunities with a parking amount but no slots listed get one "Parking (2 slots)" line instead of none.
- A unit or parking slot with a reservation payment stays Reserved when units or parking are added to the opportunity afterwards, even though the reservation fee due goes up. Before, it went back to Available.
- Copying a floor's layout to other floors keeps the parking slots already on them, by position, with their identifiers, prices and fees, instead of removing and re-adding them (and no longer stops when one of them is reserved). Only extra or missing slots are added or removed.

### Security
- Recent activity on the dashboard shows only activity from modules the user can open, so someone without Documents or Tasks no longer sees those entries.
- Dashboard panels follow each panel permission even on a database whose permissions haven't been synced yet, instead of showing every panel to everyone.
- Editing a role can no longer take away permissions the editor doesn't hold themselves (Super Administrators excepted), and the role's history now records which permissions it had before and after.
- Changing an opportunity's units, which re-totals its bill, needs "Edit opportunities" as well as "Move opportunities between stages". Agents and brokers have both by default.
- Changing a property (its details, floors, units, parking, types or design) needs access to the whole property. Someone given only some floors or units can still see them, but can no longer rename, re-price or remove anything in that property. Administrators are unaffected.
- Roles without "View billing" (Agent and Sales Manager by default) no longer see the money collected under Won sales value on the dashboard.
- "View sensitive documents" now decides on its own who reads contracts, IDs and income proofs. Sales Manager and Administrators used to see them whatever the setting; they keep the permission (migration 0073), and unticking it on a role or user now works.

## [0.5.1] - 2026-11-25

### Changed
- The dashboard's Won sales & forecast chart has its own legend, and a user's profile details in Settings are easier to read.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Sizes in Design unit and Design floor can be typed normally: typing 12 no longer jumps to 2 on the first digit. A size below the minimum or not a number settles when you leave the field.
- Sections made from old odd and even side names (such as Sunrise) can be saved again.
- A unit type can't be removed while units use it ("12 units use 2BR. Remove them in Design floor or give them another type first."), instead of leaving those units with no price or size and their floors unable to save.

## [0.5.0] - 2026-11-25

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Dashboard card for Available parking (free slots, of all the slots you can see).
- Dashboard cards for Won (value, with the count and amount collected underneath), Monthly paid (amount, with the number of payments) and Floors (with how many properties have them). Total reservations now leads with its amount, the count underneath.
- Design floor's Identifier can apply to every floor at once, renaming each floor's units in their current order so the whole property reads the same.
- Dashboard cards for Total reservations (opportunities in Reservation, with their total value) and Available units (of all units you can see).
- Parking types: on the Design page, unit and parking types share one list, and Design parking (beside Design unit) sets a slot's name, size, price and reservation fee. In Design floor they sit under Parking, ready to drag; new slots take the type's price and fee, and changing the type updates its slots that are still available.
- Design floor opens full screen with editor controls: Ctrl/⌘ + scroll zooms at the cursor, dragging the empty canvas (or the middle mouse button) pans, Undo and Redo (Ctrl+Z, Ctrl+Shift+Z), Ctrl+D duplicates, and a Fit button. Clicking a unit shows its plan, size, rooms and price; double-clicking zooms to it.
- Remove several: tick units on a floor, or parking slots, and remove them in one go; the list is named after the floor ("Remove units and slots from 2nd Floor") and grouped into Units and Parking. Reserved and sold ones can't be ticked, and nothing is removed if any is on an open opportunity.
- Each property has a Design page, opened from Design in the property's Actions menu, with tabs for Unit types and Floors. Designing units, floors and parking happens there; the property page just shows the property.
- The Design page is for designing only: its floor view has no prices, status counts, Remove several or unit and slot controls. Parking slots can be resized in Design floor and look like the parking lot (asphalt, lines, wheel stop, light) in the floor view.
- Parking slots are only made by dragging them onto a floor in Design floor; the property page has no separate parking list or Add parking. Click a slot in the floor view to see its price, change its status or remove it, like a unit; a floor's header counts its parking, and Remove several covers its units and slots. Slots on no floor keep a small "Parking without a floor" list. The Design page no longer has a Parking tab.
- Parking is designed in Design floor, next to the units: a floor can be all units, all parking, or a mix. Its Parking section adds slots, drive paths, ramps and pillars; new slots take the next number (P21, P22…), slots taken off the plan are removed unless reserved, sold or on an open opportunity, and the floor's 3D view shows the slots with their numbers and cars. A parking layout made before this is brought onto the floor's plan, below its units, the next time the floor is designed.
- Sections: on the Design page, name a set of floors (such as Tower A for floors 1–10), or only their odd or even units (Sunset for 201, 203…; Sunrise for 202, 204…), or units picked by their letter or number (Garden for A to F), and give it a colour. Odd and even side names saved before become sections on every floor. Each unit on those floors shows the section's name in that colour on its floor tag, its details, the Access plan and the opportunity unit picker.
- Parking has its own reservation fee. The Design page's Prices sets the unit reservation fee and each slot's starting price and reservation fee; any slot can set its own price and fee from its panel on the floor view. Opportunities add up each slot's own price, and the reservation fee includes each slot's fee.

### Changed
- The unit and parking reservation fees are shown apart: a bill's Quoted prices and fees is a small table of Units, Parking and Total with their price and reservation fee, and Move to Opportunity and Change unit list the unit and parking reservation fees separately.
- Parking is picked with its floor: in Move to Opportunity and Change unit, choosing a floor shows its units and then Parking on this floor, with no separate parking section or floor list. On the Access page, the parking shown is the chosen floor's, with slots on no floor listed last.
- The dashboard is calmer: its money (Open opportunities, Reservation value, Won sales value, Payments received this month, Monthly payments received) is one divided strip with the amount first; units and parking show as availability meters in an Inventory panel with properties, floors and properties by status; Active contacts moved to the Summary; the two charts sit side by side at the end.
- Payments shows Collected, This month, Reservation and Monthly with the amount first and the number of payments underneath; the column reads Date paid. Record payment on Payments fills in the reservation fee still due, one month, or the balance for the picked bill, like on a bill page.
- A bill page (and its printout) shows Quoted prices and fees: Units, Parking, Total, Reservation fee (covering units and parking) and Monthly amortization, instead of the old Parking fee. The unit row reads Units & parking when there is parking.
- The property's Actions menu has one Design property item instead of Design units and Design floors.
- Each unit's tag on the floor view shows its section name, in the section's colour, next to its identifier.
- A bill for an opportunity with no units no longer suggests the property's old asking price; its price starts empty unless the opportunity has an amount.
- The properties CSV has a Unit price column (each unit's own price, else its unit type's) in place of the old Asking price and Monthly rent columns.
- Opportunity cards in Sales pipeline list their parking after their units ("Units 2A · Parking P1, P12").
- An opportunity with an unpriced parking slot names it: "Parking P12 has no price yet."
- On a bill's page, Record payment fills in the amount when you pick what it pays: the reservation fee still due, one month of amortization, or the remaining balance. You can still change it.
- Bills list each parking slot on its own line ("Parking P12 · Tower 2") at its own price, instead of one "Parking (3 slots)" line. Parking carries no miscellaneous fee when a bill is rebuilt, the same as on a new bill.
- Choosing units and parking for an opportunity shows each one's price on its chip; hovering shows its unit type or parking type, full price and reservation fee.
- The expected amount in Move to Opportunity lists each unit and parking slot with its price, then the reservation fee and monthly amortization the opportunity will be quoted; Change unit shows both fees under the new total.
- The expected amount warns when a chosen unit's type has no reservation fee ("Unit 2A has no reservation fee."), in Move to Opportunity and Change unit.
- In the unit window, View photos sits beside Hide labels on the 3D view, and the bottom bar has Price & type, Rename and Add photo (or Change photo). Remove is no longer there; remove units with Remove several or in Design floor.
- The floor menu shows each floor's sections under its name, in their colours.
- In Design floor, a picked parking slot has a Type picker: any slot, old or new, can join a parking type (taking its size, and its price and fee while available) or leave it.
- Changing a parking type's size resizes its slots on every floor, in the floor view and Design floor, like unit types do.
- A unit's reservation fee and monthly amortization come only from its unit type; the old property-wide amounts are no longer used. A unit without a type has none, so any reservation or monthly payment opens its stage.
- Wording is the same across the app: "opportunity" instead of "deal", "contact" instead of "client", "Won sales" instead of "Closed sales", "Development" instead of "Project", "Photo" instead of "Picture", "Add …" instead of "New …", "Couldn't" in error messages, the "…" ellipsis, sentence-case labels, "Nov 20" dates, 12-hour times and readable viewing statuses ("No-show"). CSV exports use "Opportunity", "Date paid", "Assignee" and "Follow-up". Permissions read "Contact documents", "Add tasks" and "Manage unit photos".
- Unit identifiers (letters, numbers or custom) are set with an Identifier button in Design floor's header. Its examples use the floor being designed, and saving applies it to that floor's units on the plan (save the floor to keep them); sections have their own tab on the Design page, beside Unit types and Floors.
- Design floor no longer shows a details card when a unit is picked; double-click still zooms to it.
- The Design page no longer has a Prices panel: unit types, parking types and each parking slot carry their own price and fees. Amounts set on the property before are copied down to whatever had none.
- The property form no longer asks for a currency; new properties are in Philippine pesos.
- Designing a unit has Undo and Redo (Ctrl+Z, Ctrl+Shift+Z), like Design floor.
- The property form has three sections, Basics, Location and More details, with section numbers styled like the contact form.
- Designing a unit opens full screen, and each unit type can set its own reservation fee and monthly amortization. Billing, the reservation gate and the unit window use the type's amounts, else the property's.
- Clicking a unit on the floor view opens it in a window: its design in 3D, which you can turn and zoom, beside its type, size, rooms, price, reservation fee and status, with photos, Price & type, Rename and Remove. Parking slots open the same way: the bay in 3D (with its car when reserved or sold), its size, price, reservation fee, status, its own prices and Remove.
- Unit identifiers, reservation fee and parking price are no longer on the property form; they are set in Design. In Design floor, select a unit or parking slot to rename it; the name is saved with the floor.
- The floor switcher over the floor view lists each floor with its unit count and scrolls for long lists; each floor has a quick Rename that opens a small form, and Add floors takes names separated by commas ("Ground, Mezzanine, Roof deck"). A property with no floors shows "No floors yet" with Set up floors, and the empty "Parking without a floor" panel is gone.
- On phones, Contacts has a round Add button with a smaller round More button above it (Archived, Import CSV, Export), and filters that open in a bottom sheet.
- On phones, the contact form keeps Cancel and Save at the bottom of the screen and spaces fields more tightly.
- On phones, list pages show "Page 2 of 5" with previous and next buttons on one line, and no page controls when there is only one page.
- On phones, a bottom tab bar opens Dashboard, Contacts, Pipeline and Tasks; More opens your profile, every other section, Dark mode and Sign out. Detail pages show a back arrow in the top bar.
- On phones, the contact page shows Overview first, and Archived contacts drops the table header and page-size box.
- A property's form no longer has floors. After saving, Design property on the property's page opens its Design page, where you pick the starting and top floor and the floors to skip, with a preview, then design each floor.
- A unit designed in one property can be reused in another: Use a saved design copies its rooms, and you set its name and price there.
- On designed floors, each unit has a small code and status tag just outside its back wall, and hovering or selecting a unit shows its width and depth on its walls. Hide labels hides them all, and the view frames the placed units instead of the whole floor.
- The 3D floor view can be dragged and zoomed like a map, opened in full screen, and has warmer walls, bed throws, rugs and plants.
- Designed floors look like a life-sim game plan: wood, carpet, tile and deck floors per room, navy walls and each room's name painted on it. The area around the building follows the property type: streets and sidewalks for condominiums, offices and commercial; a lawn and a street for houses and townhouses; a yard for warehouses; fields for farms and lots.
- The parking view shows every slot on a floor in one lot, instead of 12 at a time. It stays a straight top view, and a reserved or sold slot's car drives in and parks, painted in its status colour (amber reserved, red sold out).
- The property form no longer has a Features field; features already saved stay on the property. Its More details section is a plain list of fields, and contract dates show only for rent or lease.
- The floors list drops the building picture and is narrower, and the floor view takes the floor's own shape, so units get more of the screen.
- The property page matches the Access page: the name and actions sit in the page header, and each section is one card with a slim header and its counts, split into panes instead of boxes inside boxes.
- On the Access page, "What … may see" drops the building picture and shows floors and units the same way as the property page. Designed floors show their plan: click a unit to give it or hold it back.
- The Floors fields start empty (no ready-made first floor or skipped floor 4), and "First floor" is now "Starting floor".
- Adding or editing a property no longer asks for lot area, floor area, bedrooms or bathrooms; each unit's design sets its size and rooms. The property page stops showing those property-wide figures.
- A balcony can sit outside a unit's walls (up to 2.5 m) in the unit designer; the unit's size and area stay the walled part.
- When a unit type is redesigned to a new size, its units on every floor take the new size in the floor designer, plans and 3D view, instead of being drawn over their old spot.
- Saving a unit type's price applies it to the type's units that are still for sale; reserved and sold units keep their price.
- The floor lists in Floors & units and Parking drop their "Floors" heading, so the list lines up with the floor's title; Add floor sits at the end of the list.
- The property's address and View on map sit on the same row as its actions.
- The property's Actions menu has Edit, Design units, Design floors, Access, Remove several (for the floor shown), History and Archive; Present to client is no longer offered.
- A floor's header shows its name and unit count on one line, with how many units are available, reserved, sold out or inactive in the tags' colours, instead of a colour legend.
- Opening a property shows just its floor view, filling the page like full screen but with the app menu: the floor's name, counts, status, Remove several and the property's address float over its top-left corner, Actions and Back to properties over its top-right, and the floor dropdown sits with Hide labels and Full screen at the bottom right. The Design page keeps its floor list.
- Unit identifier chips and the hover tag keep a fixed size on screen, so they stay readable with the whole floor in view. Hide labels sits beside the full-screen button, and in full screen a floor switcher joins them.
- The floor view is cleaner: each unit has a small number chip in its corner whose dot and border show its status, and the picked unit is outlined; the full tag (side, price, status) appears when you point at or pick a unit, and room names show once you zoom in.
- Unit tags in the floor view show the code, side, price and status at full size instead of squeezed, and room names are quieter so they don't cover the furniture.
- The parking price shows on each parking slot ("Available · ₱10K") and the reservation fee in each unit's details, instead of in the property overview.
- Each unit's price shows on its tag in the floor view ("₱30M") instead of a price range in the property overview.
- "Use a saved design" is gone from Unit types; instead, Copy on a unit type starts a new type from its rooms, size and price. Room names in the unit designer stay upright when a room is turned around.
- The Floors section of the property form shows the side names first and links to the property page instead of a box of buttons.
- Units can have doors: place a Door on any wall in the unit designer and turn it to face the way it opens. Plans draw the door and its swing, and the 3D view opens the wall there.
- The unit designer has new pieces: Study, Laundry, Powder room, Storage and Maid's room.
- Unit types show as cards with their size and price, across the full page width.
- The unit and floor designers fill the screen: the plan fits the space at 100%, the unit shows its outer walls, and room names stay inside small rooms.
- Add floor only asks how many floors; units are added by designing the floor.
- Design a unit by dragging rooms (bedroom, bathroom, kitchen, living, dining, balcony, closet, foyer) onto a grid in metres; its size and bedrooms come from the design, and it gets a price.
- Prices are set per unit (its own price, or its unit type's) instead of one gross list price per property. Opportunities and Billing add up each unit's price, and a unit without a price can't be picked until it has one. Existing units keep their property's old price.
- The property form no longer asks for a gross list price or monthly amortization; the property page shows the range of unit prices. Each unit has a Price & type button.
- Design a floor by dragging designed units, hallways, elevators and stairs onto it. Units are created and numbered as you place them, and the layout can be copied to other floors. Designed floors show in the illustrated top view: each unit is built from its rooms with beds, kitchens, bathrooms and sofas, with a Unit and status label and a status line along its front.
- Property floors and parking show the top-view plan only; the List and 3D views are removed. A floor that isn't designed yet shows only Design floor, instead of the old ready-made studio units and unit cards.
- The Dashboard's "At a glance" panel is now called "Summary".
- Opportunities, contacts, properties and developments get short codes (OPP-000123, CON-000045, PROP-0007, DEV-0003). Existing codes are renumbered, oldest first.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Picking Full payment in Record payment now shows the filled-in balance in the amount box.
- When changing an opportunity's units, a parking slot it once chose but another opportunity has since reserved no longer shows as available.
- Paying an opportunity's reservation fee reserves its units and parking right away, even while the move to Reservation waits for approval, so no other opportunity can take them.
- An opportunity keeps the reservation fee and monthly amortization it was quoted when its units and parking were chosen; editing a unit type or slot later no longer changes open or won opportunities. Existing opportunities keep today's amounts.
- Saving a parking type no longer overwrites a slot's own price or reservation fee; only slots still on the type's old amount follow the change.
- A unit added in Design floor no longer gets an identifier (such as 101) that another unit on the plan already has.
- "Parking without a floor" shows each slot's own price instead of an old property-wide price.
- Changing a floor's unit identifiers no longer fails when new identifiers swap with existing ones.
- Saving sections no longer fails after one of their floors is removed; the removed floor is dropped from its section.

- A floor opens with no unit picked, instead of the first unit outlined with its tag and wall sizes showing.
- Switching floors is faster: the 3D view stays open between floors and reuses its painted floors, names, tags and shapes instead of rebuilding them, with lighter shadows; "Loading floor…" shows only while it first opens. The full-screen button on the floor view opens it full screen again.
- A removed unit or parking slot also comes off its floor's design, so the plan doesn't keep an empty spot and saving the floor doesn't bring it back.
- Unit codes and room names on floor and unit plans no longer show squashed letters.
- Adding a property opens again instead of showing an error.

## [0.4.6] - 2026-11-21

### Changed
- Billing, opportunity and contact pages fit on phones; the unit picker labels its Property and Floor fields.

## [0.4.5] - 2026-11-21

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- An opportunity can't be billed or paid for a unit or parking slot another opportunity already reserved.

## [0.4.4] - 2026-11-21

### Changed
- The sales pipeline says why a stage move is blocked and what to do next.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Leads stay out of Billing until they reach Opportunity, and cannot be billed or paid before then.
- Monthly payments need the reservation fee paid first and must be at least the monthly amortization.
- Contacts entered by a broker show that broker as the broker with no agent, instead of as the agent with no broker.

## [0.4.3] - 2026-11-21

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Lead cards label the original creator as "Created by" to distinguish them from the assigned agent.

### Changed
- Refined lead-card spacing and text hierarchy, aligned the avatar with the assigned agent, and removed an extra divider.

## [0.4.2] - 2026-11-20

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- Calendar invitations with accept and decline responses, and separate calendar and viewing permissions.

### Changed
- Refined task columns and forms, calendar controls, development lists, user documents and contact form actions.
- Improved opportunity address entry and ID address matching, with clearer reassignment and stage actions.
- Standardized CRM labels and removed the conversion report.
- Server builds install packages with the same npm version used in development.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- Form accent colors no longer override shared button hover colors, and contact form actions no longer cover Notes.
- Calendar month navigation handles month-end dates, and keyboard navigation focuses day cells correctly.
- Improved document replacement handling and contact name formatting.

## [0.4.1] - 2026-11-20

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- The server build no longer fails while installing dependencies.

## [0.4.0] - 2026-11-20

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added
- `deploy.sh` deploys the latest code on the server in one command.

- "Delete developments" now works: an empty development can be deleted from its page.
- "Delete opportunities" now works: an opportunity entered by mistake can be deleted from its page, unless it is Won, has payments, holds units or parking, or is the contact's only opportunity.
- "Reassign agent" on an opportunity's page moves it to another agent, with a reason. On a Won opportunity the commission moves too.

- Bills can be printed as a billing statement with the letterhead, bill items, payment terms, totals and payment history ("Print bill" on a bill's page).
- Documents is now a shared library of forms and templates. Administrators and Super Administrators upload PDF, JPG or PNG files; everyone with "View documents" can open, download or print them.
- A document's page has "Print / Save as PDF" for PDF and image files.
- New permission "Archive documents" opens Archive and archives or restores documents. Migration 0054 gives it to Administrators and Super Administrators.
- Moving a lead to Opportunity now goes in four steps: Documents, Address, Property interest and Unit selection.
- The opportunity form keeps a draft in the browser and reopens where you left off after a reload or a closed tab.
- After an ID is uploaded, its address is read on the device and filled into the Address step for review.
- Payment method can be Bank financing, Pag-IBIG financing, In-house financing or Other.
- Pipeline cards show who entered the lead and the next action.
- The task list shows who created each task and its assignee.
- Saving payments, uploads, photos, developments, account details and opportunities shows a progress message that turns into the result.

### Changed
- A restored user comes back inactive; activate them to let them sign in.
- Deploying no longer runs database migrations; run them by hand before deploying.

- Tasks can only be assigned to active users within the assigner's data access.
- Marketing recipient and follow-up lists hide the name, email and mobile number of contacts outside the viewer's data access.
- "See everyone's property access" opens a property's Access page view-only, so Sales Managers can use it.
- Nobody except the Super Administrator can change a role they hold. It shows as "Your role", read-only.
- The contact form no longer changes an opportunity's agent; use "Reassign agent" on the opportunity.
- A scheduled campaign that can't send (a social campaign, or no email or SMS provider set up) goes back to draft instead of blocking newer campaigns. The reason is in the logs.
- Each permission's info button, on the Roles page and a user's Permissions, now explains what it allows and every condition that limits it. Permissions no feature uses yet say "Not used yet". The filter searches these details too.

- A new contact asks only for Details and Deal. Address and property interest are asked when the lead moves to Opportunity.
- Units and parking are held only from the Reservation stage. Selecting them on a lead or an opportunity, even with a payment, leaves them Available.
- Migration 0055 releases units and parking held by opportunities that have no payments and aren't Won.
- Migration 0056 releases units and parking held by leads and opportunities that haven't reached Reservation.
- Dragging an opportunity to Reservation explains that it moves there automatically once the reservation fee is recorded in Billing.
- Online payments need a transaction slip, and only Online payments accept one.
- Archiving and restoring documents needs "Archive documents" instead of "Manage documents". The Archive page lists shared files only.
- Permission names and descriptions use the page and button names users see, for example "View sales pipeline" and "Manage bills and payments".
- Messages appear at the bottom right with a close button and pause while the tab is hidden. Clicking a message no longer closes the dialog behind it.
- Pictures (profile, cover, unit) and contact CSV files are checked before upload, with a clear reason if they're refused.
- Signing in with wrong details says "Invalid email or password".
- Archiving a contact blocked by an opportunity explains why: selected units, parking or recorded payments.
- Properties no longer show how many floors or units are hidden from you. Giving property access keeps your own held-back units held back instead of showing an error.
- Shared files download with their file extension.

### Removed
- Lead source is no longer asked for or shown: it's gone from the contact form, the opportunity page and the report filters, along with the "Conversion by lead source" table and its export.
- Commercial contacts no longer ask "Who is buying?", Owner name or Representative, and the contact page no longer shows Business details. Contact CSV import and export drop those columns.
- Migration 0052 deletes the stored lead sources and the commercial buyer fields from the database.

- The "Approve contacts" and "Manage settings" permissions. Neither ever did anything: contacts are approved automatically, and there are no organization settings to manage.

- Tasks can no longer be linked to a contact, property or opportunity from the task form.
- The All tasks / My tasks switch on the Tasks pages.
- The document type filter on Documents.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.
- When a user is deactivated or archived, only an active agent or broker can take over their work, and records they only broker can only go to someone who can be a broker.
- Handing over a user's work now also moves the opportunities they are a co-agent on, and every moved contact, opportunity, task and viewing appears in the audit log.
- A contact, opportunity, task or viewing can no longer be assigned to a user at the same moment they are deactivated or archived.
- A restored or reactivated user no longer reports to a broker who has since left; that link is cleared.
- Restoring an archived contact whose agent has left asks for a new agent, and its open opportunities move with it.
- Pipeline cards show the agent's initials instead of repeating the contact's.
- Pipeline cards in Won, Lost or Cancelled no longer show the close date as overdue; overdue now follows Manila time.
- A lead moved back from Opportunity can be moved to Opportunity again with the units and parking it still holds.
- When a contact can't be saved, the message now says why (email already used, a field too long, a missing field, the database needing migrations) instead of "Couldn't save contact".
- A Reservation payment below the reservation fee is refused instead of leaving the opportunity stuck; paying more is still allowed.

- Buttons for actions a user can't complete are hidden: Add contact, Edit, notes and Add details on contacts; Reassign broker without "Reassign a contact's broker"; Edit, Archive and unit controls on properties outside the user's reach. Only Super Administrators see the option to override the won-sale lock.

- A document or requirement upload no longer reports a failure when the file was saved but the page couldn't refresh.
- A picture whose contents can't be read now gets a clear message instead of a generic error.

### Security
- Updated Next.js from 16.4.2 to 16.4.6 to fix a published security advisory.

## [0.3.0] - 2026-11-16

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- New permission "Move opportunities back". Administrators can grant it to other roles in Settings.
- Administrators can add or remove permissions for one user, in a new Permissions section on the user's page. It lists every permission, ticked from the user's roles.
- `npm run db:report-unpaid-stages` lists opportunities in Reservation or Won whose payments don't cover the reservation fee or the first monthly amortization.

### Changed

- Recording a Reservation payment moves the opportunity from Opportunity to Reservation, a Monthly payment moves it from Reservation to Won, and a Full payment moves it straight to Won from Opportunity or Reservation. Moves that need approval are sent for approval as usual.
- Moving an opportunity back to an earlier stage, including reopening a won or cancelled one, needs "Move opportunities back". Administrators, Super Administrators and Master Brokers have it by default.
- Permissions alone now decide access, administrators included: "Manage users", "Manage roles and permissions", "View logs", "View billing", "Record reservation fee payments" and the data access permissions work for any role or user they are given to, and taking one away from an administrator takes it away.
- Billing follows "View billing" and the user's data access: brokers keep seeing their own opportunities' bills, and the Payments list and recording payments only reach opportunities in the user's data access.
- People who manage users can only change users who have no access they lack, and only give roles that have no access they lack.
- Data access is now three permissions under "Data access": "See own records", "See team records" and "See all records". Set them on the Roles page or for one user. Every role and user keeps the access they had.
- A user with none of the data access permissions sees only their own records.
- After a payment, the message says what happened to the opportunity: moved to which stage, sent for approval, or not moved yet because the fee isn't fully paid.
- The My team page needs "See team records" or "See all records" as well as leading a team.
- Existing roles get the narrower data access permissions their defaults include (a Broker shows "See own records" too). Nobody's access changes.

### Removed

- The Data access choice on the user page. Use the user's Permissions section instead.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- An opportunity with several units needs every unit's reservation fee before it moves to Reservation, and every unit's monthly amortization before it moves to Won. Billing shows these totals. A reservation fee entered on the opportunity itself still counts as the total.
- Dates can be picked in the calendar inside dialogs, such as scheduling a viewing, a task's due date and certificate dates. Menus and tooltips inside dialogs respond again too. On short screens the calendar scrolls so its time controls and Done button stay reachable.
- Date fields are named by their label alone ("Starts", "Due"), with the chosen date read as their description.
- Saving a user's access and permissions together is all or nothing: if one part fails, neither is saved.
- The permission groups on a user's page no longer overlap: they fit as many columns as the form has room for.
- Each Preview button on a user's documents names its file ("Preview supporting.txt"), so screen readers can tell them apart.
- A CSV import row with no agent or no preferred development is imported instead of being rejected.
- An opportunity can only move to Reservation once its Reservation payments cover the reservation fee. Any amount used to be enough.
- An opportunity can only move to Won once its Monthly payments cover the monthly amortization. Any amount used to be enough.
- A new database built with `db:baseline` now gets every migration. It used to load a schema file that stopped at migration 0009 and then mark all migrations as done. The outdated `schema/vra_crm_db.sql` is removed; migrations are now the only definition of the database.

## [0.2.0] - 2026-11-13

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Coding rules in `.claude/rules/` (architecture, server code, UI wording), and ESLint checks that keep UI components out of the database and `lib`/queries free of UI.
- Changelog and a semver release process: say "create a tag" to cut a release.

### Changed

- Consistent wording across the app: "Contact" for people, "Agent" for the salesperson, "Properties" instead of inventory or buildings, "Invoice no.", and sentence-case labels.
- The task export buttons now sit next to New task.
- Faster pipeline board, lead expiry, document lists and calendar on large data (new database indexes; run `db:migrate`).
- Each pipeline column shows its 200 most recent cards, with a link to the full list when there are more.
- Viewings show the last 30 days and upcoming by default, with an "All time" option.
- A campaign's recipients are shown 100 per page; its stats still count everyone.

- A cleaner system health page in Settings, with simple status dots and larger charts.
- Scheduled campaigns send up to four at once, so one large campaign no longer delays the others.

### Removed

- Five database tables the app never used (contact category assignments, contact field archive, document templates, notifications, property owners). `db:migrate` drops each only while it is empty.
- Outdated maintenance commands `db:reorder-stages` (replaced by migrations), `db:check-broker-scope` and `db:check-latest-contact` (debug scripts that printed personal data).
- Stale test reports whose generator no longer exists, a finished design plan, and unused type definitions.

### Fixed

- The Downpayments export lists only bills that have paid some downpayment.

- The payment schedule's Save bar no longer covers Add payment and Reset at the bottom of the list.

- Saving a contact no longer overwrites the amount or commission of a won sale.
- Exports that reach their row limit now end with a note saying the file was cut off.
- Expired leads are no longer marked lost while staying in Leads when the Lost stage is switched off; they wait until it is back.
- Reassigning brokers re-checks won sales inside the same transaction, so a deal won mid-reassignment is never moved without the override.

## [0.1.0] - 2026-11-13

Baseline before releases were tagged. It covers all work up to commit `0dc86b6`.

### Changed

- The billing Export menu groups its choices: one row per bill, or one row per line.

### Added

- Contacts, sales pipeline (leads, opportunities, approvals, payment gates), billing and payments with commissions.
- Developments, properties, floors and units with images, archive and per-user property access.
- Calendar with viewings and repeating events, tasks, documents with previews.
- Marketing: email and SMS templates, campaigns with scheduling, and follow-ups.
- Reports (sales, forecast, agents, conversion) and a configurable dashboard.
- Roles and permissions, Master Broker teams, user handover, audit log, profile photos.
- CSV exports for reports, billing, payments, pipeline, properties and tasks.
- Automatic expiry of leads after 30 days.

### Security

- Organization and data-scope checks on every action and route, upload type checks, formula-safe CSV, patched dependencies.
