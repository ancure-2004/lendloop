# LendLoop

A community tool-lending platform where neighbors list tools, request date-range **Loan**s, and manage borrowing with role-based access control.

## Language

### People and Roles

**Member**:
An authenticated person registered in LendLoop.
_Avoid_: account, profile, person

**Lender**:
A **Member** who creates a **Tool Listing** and reviews **Loan** requests for it.
_Avoid_: owner, host, provider

**Borrower**:
A **Member** who submits a **Loan** request for another **Member**'s **Tool Listing**.
_Avoid_: requester, renter, guest

**Admin**:
A **Member** with elevated privileges to oversee all **Loan**s, remove any **Tool Listing**, and toggle **Trusted Lender** status.
_Avoid_: moderator, superuser, staff

**Trusted Lender**:
A **Member** recognized by an **Admin** for reliable lending history.
_Avoid_: verified user, badge holder, VIP

### Listings and Catalog

**Tool Listing**:
A lendable tool published by a **Lender** with a name, **Category**, **Condition**, and short description.
_Avoid_: item, product, post, equipment

**Category**:
A fixed classification for a **Tool Listing** (`power_tools`, `garden`, `kitchen`, `camping`, `automotive`, `electronics`, `other`).
_Avoid_: tag, type, group

**Condition**:
The physical state of a **Tool Listing** (`like_new`, `good`, `fair`).
_Avoid_: quality, state, grade

**Availability**:
Whether a **Tool Listing** is currently free to borrow (`available`) or covered by an active approved **Loan** (`borrowed`).
_Avoid_: stock, free/busy

**Public Board**:
The unauthenticated read-only view showing only the name and **Category** of available **Tool Listing**s with zero **Member** details.
_Avoid_: catalog, homepage feed, directory

**Landing Page**:
The unauthenticated entry view introducing LendLoop's neighborhood tool-lending purpose, **Loan** lifecycle, **Category** shelf preview, and trust guarantees, with clear paths to sign in or browse the **Public Board**.
_Avoid_: marketing page, splash screen, home feed

### Borrowing and State

**Loan**:
A date-range request by a **Borrower** to borrow a **Tool Listing** from its **Lender**.
_Avoid_: booking, reservation, order, rental

**Loan Status**:
The lifecycle state of a **Loan** (`pending`, `approved`, `declined`, `returned`, `cancelled`).
_Avoid_: state, stage

**Overlap Check**:
The atomic check during **Loan** approval that ensures no two approved **Loan**s for the same **Tool Listing** have overlapping date ranges.
_Avoid_: conflict check, collision check
