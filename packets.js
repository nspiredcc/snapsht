/* Snapshot tour packets — fresh walkthrough examples (Dec 8, 2026).
 *
 * These three packets replace the generic sample packets. They are the
 * three examples from Dino's own practice:
 *   A. exhibits — a judge, an exhibit, and a couple of changed words
 *   B. bid      — a contractor, a client, and a couple of changed numbers
 *   C. billing  — a claims batch, a big dump, and minimal changes
 *
 * Data only. Nothing proprietary lives here:
 *  - Sealing / comparison / locating run on the public engine functions
 *    (seal, read, compare, find) against `files` and `arrival` below.
 *  - Derive / Decide run against the rule set and cost model written into
 *    the page, so the whole chain stays visible in the tab.
 *
 * Shape notes (what the tour templates use):
 *  - files:   the packet as it was sealed. Paragraphs are separated by
 *             blank lines — a paragraph is the unit that gets quoted.
 *  - arrival: the packet as it came back, as literal files for `read`.
 *  - arrive:  flags describing the return, for the "what came back" note.
 *  - probes:  quotes to locate. `needle` is an exact substring of one
 *             paragraph in the named source ("sealed" or "arrived").
 */

const ORDER = ["exhibits", "bid", "billing"];

const FAMILY = {
  exhibits: "exhibits",
  bid: "agreement",
  billing: "agreement",
};

const PACKETS = {
  /* ---------------- A. The exhibit ---------------- */
  exhibits: {
    tag: "A",
    title: "The exhibit",
    blurb:
      "A contract goes to court as an exhibit. Somewhere between your office and the hearing binder, a couple of words change. Would you notice? Would the judge?",
    files: [
      {
        path: "exhibit-1-agreement.txt",
        text:
          "Agreement between Harbor Lane LLC and Daniel Reyes, dated March 3, 2026.\n\n" +
          "The total amount payable under this agreement is $48,000, payable in four equal installments of $12,000.\n\n" +
          "Either party may terminate this agreement with thirty days written notice to the other party.\n\n" +
          "Signed copies of this agreement are held by both parties.",
      },
      {
        path: "exhibit-2-cover-email.txt",
        text:
          "Counsel,\n\n" +
          "Attached is the executed agreement and the payment schedule, filed together as Exhibit 1.\n\n" +
          "Please confirm receipt at your convenience.",
      },
      {
        path: "payment-schedule.txt",
        text:
          "Payment schedule for the Harbor Lane agreement.\n\n" +
          "Installment one: $12,000 on April 1, 2026.\n\n" +
          "Installment two: $12,000 on May 1, 2026.\n\n" +
          "Installment three: $12,000 on June 1, 2026.\n\n" +
          "Installment four: $12,000 on July 1, 2026.",
      },
    ],
    arrive: { edit: true },
    arrived:
      "The packet came back from opposing counsel's office, printed for the hearing binder. It looks the same. Same files, same length, give or take a character.",
    arrival: [
      {
        path: "exhibit-1-agreement.txt",
        text:
          "Agreement between Harbor Lane LLC and Daniel Reyes, dated March 3, 2026.\n\n" +
          "The total amount payable under this agreement is $84,000, payable in four equal installments of $12,000.\n\n" +
          "Either party may terminate this agreement with three days written notice to the other party.\n\n" +
          "Signed copies of this agreement are held by both parties.",
      },
      {
        path: "exhibit-2-cover-email.txt",
        text:
          "Counsel,\n\n" +
          "Attached is the executed agreement and the payment schedule, filed together as Exhibit 1.\n\n" +
          "Please confirm receipt at your convenience.",
      },
      {
        path: "payment-schedule.txt",
        text:
          "Payment schedule for the Harbor Lane agreement.\n\n" +
          "Installment one: $12,000 on April 1, 2026.\n\n" +
          "Installment two: $12,000 on May 1, 2026.\n\n" +
          "Installment three: $12,000 on June 1, 2026.\n\n" +
          "Installment four: $12,000 on July 1, 2026.",
      },
    ],
    meaning:
      "Two small edits: $48,000 became $84,000, and thirty days became three. Snapshot does not prove the agreement is true, and it does not say who changed it or why. It proves the judge would not be looking at the same agreement you filed — and now you know before the hearing, not after.",
    where: "From Exhibit 1, as it was sealed.",
    probes: [
      { needle: "The total amount payable under this agreement is $48,000", from: "sealed" },
      {
        needle: "thirty days written notice",
        label: "Try the termination clause, as sealed",
        from: "sealed",
      },
    ],
  },

  /* ---------------- B. The bid ---------------- */
  bid: {
    tag: "B",
    title: "The bid",
    blurb:
      "A general contractor sends a bid. The client sends it back with a smile and a couple of numbers moved. He is not a lawyer and was never asked to be. The snapshot was.",
    files: [
      {
        path: "bid-summary.txt",
        text:
          "Bid from Reyes General Contracting for the Alvarez kitchen and deck project, prepared April 14, 2026.\n\n" +
          "Total bid: $126,500. This total is the sum of the line items in this packet and does not change unless a written change order is signed by both parties.\n\n" +
          "This bid is valid for thirty days from the date above.",
      },
      {
        path: "line-items.txt",
        text:
          "Kitchen cabinets and fitting: $38,200.\n\n" +
          "Decking materials and labor: $18,400.\n\n" +
          "Electrical, to code: $11,900.\n\n" +
          "Plumbing, to code: $14,600.\n\n" +
          "Painting and finish: $9,800.\n\n" +
          "Permits and inspection: $3,600.\n\n" +
          "Labor, general: $30,000.",
      },
      {
        path: "scope-of-work.txt",
        text:
          "Scope of work.\n\n" +
          "Remove the existing deck. Build a new deck of the same footprint. Refit the kitchen cabinets listed in the line items.\n\n" +
          "Work begins within fifteen days of a signed agreement.",
      },
    ],
    arrive: { edit: true },
    arrived:
      "The client returned the packet with a note: \u201CLooks good \u2014 we just tidied up a couple of numbers before signing.\u201D",
    arrival: [
      {
        path: "bid-summary.txt",
        text:
          "Bid from Reyes General Contracting for the Alvarez kitchen and deck project, prepared April 14, 2026.\n\n" +
          "Total bid: $126,500. This total is the sum of the line items in this packet and does not change unless a written change order is signed by both parties.\n\n" +
          "This bid is valid for thirty days from the date above.",
      },
      {
        path: "line-items.txt",
        text:
          "Kitchen cabinets and fitting: $38,200.\n\n" +
          "Decking materials and labor: $8,400.\n\n" +
          "Electrical, to code: $11,900.\n\n" +
          "Plumbing, to code: $14,600.\n\n" +
          "Painting and finish: $9,800.\n\n" +
          "Permits and inspection: $3,600.\n\n" +
          "Labor, general: $29,500.",
      },
      {
        path: "scope-of-work.txt",
        text:
          "Scope of work.\n\n" +
          "Remove the existing deck. Build a new deck of the same footprint. Refit the kitchen cabinets listed in the line items.\n\n" +
          "Work begins within fifteen days of a signed agreement.",
      },
    ],
    meaning:
      "Two numbers moved: decking lost $10,000 and general labor lost $500. The contractor was never tasked with catching that by eye, and Snapshot does not ask him to judge it. It alerts him that something happened, and he can investigate from there.",
    where: "From the bid, as you sent it.",
    probes: [
      { needle: "Decking materials and labor: $18,400", from: "sealed" },
      {
        needle: "Total bid: $126,500",
        label: "Try the total, as sealed",
        from: "sealed",
      },
    ],
  },

  /* ---------------- C. The big dump ---------------- */
  billing: {
    tag: "C",
    title: "The big dump",
    blurb:
      "A claims batch comes back in a giant export from the clearinghouse. The old way is to rebuild the database and start over. The snapshot way is to change as little as possible.",
    files: [
      {
        path: "claims-batch-041.txt",
        text:
          "Claims batch 041, submitted May 2, 2026, for North Clinic.\n\n" +
          "Claim N-1001: office visit, $140. Claim N-1002: lab panel, $260. Claim N-1003: imaging, $480.\n\n" +
          "Batch total: $880 across three claims.",
      },
      {
        path: "remittance-notes.txt",
        text:
          "Remittance notes for batch 041.\n\n" +
          "Every claim in this batch was checked against the fee schedule before submission. Any difference after submission is a difference to be explained, not a database to be rebuilt.",
      },
    ],
    arrive: { edit: true },
    arrived:
      "The batch came back in the clearinghouse export \u2014 the big dump. Same folder name. Mostly the same files. One of them is not here at all.",
    arrival: [
      {
        path: "claims-batch-041.txt",
        text:
          "Claims batch 041, submitted May 2, 2026, for North Clinic.\n\n" +
          "Claim N-1001: office visit, $140. Claim N-1002: lab panel, $620. Claim N-1003: imaging, $480.\n\n" +
          "Batch total: $880 across three claims.",
      },
    ],
    meaning:
      "One amount changed \u2014 $260 became $620, two digits trading places \u2014 and the remittance notes are missing. That is all that stands between this dump and the sealed state: two minimal changes to query, instead of a database to recreate.",
    where: "From batch 041, as submitted.",
    probes: [
      { needle: "Claim N-1002: lab panel, $260", from: "sealed" },
      {
        needle: "Any difference after submission is a difference to be explained",
        label: "Try the remittance note, as sealed",
        from: "sealed",
      },
    ],
  },
};

/* Decision paths offered for each packet. The cost model ranks these; it
 * does not invent new ones, and selection is not execution. */
const PATHS = {
  exhibits: [
    {
      id: "re-file",
      do: "Send the verification sheet to the court and both counsel, and ask for the sealed original to be re-filed",
      reversible: true,
      lead: 2,
    },
    {
      id: "proceed",
      do: "Proceed with the packet as it arrived and raise the difference at the hearing",
      reversible: false,
      lead: 0,
    },
    {
      id: "withdraw",
      do: "Withdraw the exhibit and re-submit it after the hearing",
      reversible: true,
      lead: 14,
    },
  ],
  bid: [
    {
      id: "ask",
      do: "Send the client the comparison sheet and ask, in writing, which numbers they meant to change",
      reversible: true,
      lead: 1,
    },
    {
      id: "honor",
      do: "Honor the returned numbers and absorb the $10,500",
      reversible: false,
      lead: 0,
    },
    {
      id: "walk",
      do: "Decline the job and return the deposit",
      reversible: true,
      lead: 3,
    },
  ],
  billing: [
    {
      id: "query",
      do: "Query the two differences with the clearinghouse and keep the rest of the batch exactly as it stands",
      reversible: true,
      lead: 2,
    },
    {
      id: "rebuild",
      do: "Rebuild the batch database from scratch and re-submit everything",
      reversible: true,
      lead: 21,
    },
    {
      id: "accept",
      do: "Accept the returned batch and write off the difference",
      reversible: false,
      lead: 0,
    },
  ],
};
