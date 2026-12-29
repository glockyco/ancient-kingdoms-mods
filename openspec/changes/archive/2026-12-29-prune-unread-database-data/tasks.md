## 1. Prove storage consumers

- 1.1 Trace the readers of every table and column. Dropped. A test now prepares every website query against `schema.sql`, so a column that a query needs cannot disappear unnoticed.

## 2. Reuse the semantic sitemap cutover

- 2.1 and 2.2 Keep page dates when only storage changes. Dropped with the fingerprints. The build dates a page by its visible text.

## 3. Prune and prove the release

- 3.1 Remove unread tables and columns from `schema.sql`. Dropped, see the [decision](proposal.md#decision).
- 3.2 Compare the pages before and after. Dropped with 3.1. The smaller browser copy was compared on every item popup instead.
