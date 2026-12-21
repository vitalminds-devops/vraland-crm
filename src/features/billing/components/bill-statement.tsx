import Image from "next/image";
import { Fragment } from "react";
import type { quotedTerms } from "../lib/quoted-terms";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { billStatusBadge, calendarDate, peso } from "../lib/format";
import { paymentClassificationLabels, paymentMethodLabels } from "../schemas/billing.schema";
import styles from "./bill-statement.module.css";

/** The branded billing statement, hidden on screen and printed by Print bill from any tab. */
export function BillStatement({
  bill,
  figures,
  quoted,
}: {
  bill: DealBill;
  figures: BillFigures;
  quoted: ReturnType<typeof quotedTerms> | null;
}) {
  const { groups, split, discount, vat, rates, miscRate, balance } = figures;
  const badge = billStatusBadge[bill.status];
  return (
    <article
      className={`hidden print:block ${styles.statement}`}
      aria-label="Printable billing statement"
    >
      <header className={styles.letterhead}>
        <div className={styles.brand}>
          <Image
            src="/images/vra_logo.png"
            alt="VRA Land logo"
            width={64}
            height={80}
            unoptimized
            loading="eager"
          />
          <div>
            <p className={styles.company}>VRA Land Inc.</p>
            <p>Real Estate</p>
          </div>
        </div>
        <div className={styles.reference}>
          <h1>Billing statement</h1>
          <p>{bill.dealCode}</p>
          <p>
            {bill.stageName} · {badge.label}
          </p>
        </div>
      </header>
      <section className={styles.customer} aria-label="Contact and property details">
        <div>
          <h2>Contact</h2>
          <p className={styles.customerName}>{figures.leadName}</p>
          {figures.address && <p>{figures.address}</p>}
        </div>
        <dl>
          <div>
            <dt>Development</dt>
            <dd>{bill.developmentName || "—"}</dd>
          </div>
          <div>
            <dt>Team lead</dt>
            <dd>{figures.broker}</dd>
          </div>
        </dl>
      </section>
      <section aria-label="Itemized charges">
        <h2>Bill items</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col">Amount (PHP)</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group.name}>
                {group.name && (
                  <tr>
                    <th scope="rowgroup" colSpan={2} style={{ textAlign: "left" }}>
                      {group.name}
                    </th>
                  </tr>
                )}
                {group.lines.map((line, index) => (
                  <tr key={index}>
                    <td>{figures.shortLabel(line.unitLabel)}</td>
                    <td>{peso(line.unitPrice)}</td>
                  </tr>
                ))}
                {group.name && (
                  <tr style={{ fontWeight: 600 }}>
                    <td>{group.name} subtotal</td>
                    <td>{peso(group.total)}</td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </section>
      <div className={styles.settlement}>
        <div>
          {quoted && (
            <section className={styles.terms}>
              <h2>Quoted prices and fees</h2>
              <dl>
                {quoted.rows.flatMap((row) => [
                  <div key={`${row.label}-price`}>
                    <dt>{row.label === "Total" ? "Total price" : `${row.label} price`}</dt>
                    <dd>{peso(row.price)}</dd>
                  </div>,
                  <div key={`${row.label}-fee`}>
                    <dt>
                      {row.label === "Total"
                        ? "Total reservation fee"
                        : `${row.label === "Units" ? "Unit" : row.label} reservation fee`}
                    </dt>
                    <dd>{peso(row.reservationFee)}</dd>
                  </div>,
                  <div key={`${row.label}-monthly`}>
                    <dt>
                      {row.label === "Total"
                        ? "Total monthly amortization"
                        : `${row.label === "Units" ? "Unit" : row.label} monthly amortization`}
                    </dt>
                    <dd>{peso(row.monthlyAmortization)}</dd>
                  </div>,
                ])}
              </dl>
            </section>
          )}
          {bill.notes && (
            <section className={styles.notes}>
              <h2>Notes</h2>
              <p>{bill.notes}</p>
            </section>
          )}
        </div>
        <dl className={styles.totals}>
          {/* Split only when the bill sells both; parking alone is the selling price. */}
          {split.parking.length > 0 && split.units.length > 0 && (
            <>
              <div>
                <dt>Units</dt>
                <dd>{peso(split.unitsTotal / 100)}</dd>
              </div>
              <div>
                <dt>Parking</dt>
                <dd>{peso(split.parkingTotal / 100)}</dd>
              </div>
            </>
          )}
          <div>
            <dt>Selling price</dt>
            <dd>{peso(figures.sellingPrice)}</dd>
          </div>
          {discount > 0 && (
            <>
              <div>
                <dt>Reservation discount</dt>
                <dd>−{peso(discount)}</dd>
              </div>
              <div>
                <dt>Net selling price</dt>
                <dd>{peso(figures.netPrice)}</dd>
              </div>
            </>
          )}
          {vat > 0 && (
            <div>
              <dt>VAT{rates ? ` (${rates})` : ""}</dt>
              <dd>{peso(vat)}</dd>
            </div>
          )}
          <div>
            <dt>Miscellaneous fee{miscRate ? ` (${miscRate})` : ""}</dt>
            <dd>{peso(figures.miscFee)}</dd>
          </div>
          <div className={styles.billTotal}>
            <dt>Bill total</dt>
            <dd>{peso(bill.total)}</dd>
          </div>
          <div>
            <dt>Paid to date</dt>
            <dd>{peso(bill.paid)}</dd>
          </div>
          <div className={styles.balance}>
            <dt>Remaining balance</dt>
            <dd>{peso(balance)}</dd>
          </div>
        </dl>
      </div>
      <section className={styles.payments}>
        <h2>Payment history</h2>
        {bill.payments.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Payment</th>
                <th scope="col">Method</th>
                <th scope="col">Invoice no.</th>
                <th scope="col">Amount (PHP)</th>
              </tr>
            </thead>
            <tbody>
              {bill.payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{calendarDate(payment.paidOn)}</td>
                  <td>
                    {paymentClassificationLabels[
                      payment.classification as keyof typeof paymentClassificationLabels
                    ] ?? payment.classification}
                    {payment.notes && <small>{payment.notes}</small>}
                  </td>
                  <td>
                    {paymentMethodLabels[payment.method as keyof typeof paymentMethodLabels] ??
                      payment.method}
                  </td>
                  <td>{payment.referenceNo || "—"}</td>
                  <td>{peso(payment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No payments recorded yet.</p>
        )}
      </section>
      <footer className={styles.statementFooter}>
        <span>VRA Land Inc.</span>
        <span>{bill.dealCode} · All amounts in Philippine pesos (PHP)</span>
      </footer>
    </article>
  );
}
