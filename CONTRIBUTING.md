# Adding a budget circle

The site is generated from [`data/circles.json`](data/circles.json). A pull request that adds a record, and an image when the post has one, is enough. Leave the page code alone unless the layout itself needs to change.

## What to include

- The author's **original category labels**. Do not rename them to the Intersect wording.
- A map from each label to one of the seven domain keys below.
- Merged slices. If one label covers more than one domain, list every key and set `"merged": true`. Chris O's "Marketing, events, gov, other" is the example: one slice, three keys, ADA `0`.
- Explicit zeros. If the author posted 0, or marked a slice cut, store `0`. Do not drop the row. Ryan Wiley's standalone applied research is `0`.
- Missing figures as `null`. Ed n'Stuff and Adam Dean are `status: "no_numbers"` because they posted no amounts. @mr_cata is `status: "partial"` because some domains were described without a figure.
- The X post URL (`post_url`) and the time it was posted (`posted_at`, ISO-8601).
- The original image, when there is one.

Do not invent a number to fill a gap. Amounts that sit outside the NCL, such as matched funds the author excluded from the total, go in `outside_ncl` and are not added into `proposed_ncl_ada`.

## Domain keys

| Key | Intersect domain |
| --- | --- |
| `adoption` | Adoption & Ecosystem Growth |
| `core` | Core Development & Maintenance |
| `marketing` | Marketing, Analysts & Events |
| `open` | Open Contributions |
| `governance` | Governance Coordination |
| `research` | Applied Research |
| `developer_support` | Developer Support |

These seven keys are fixed. A label that is not one of them, and that the author did not assign to them, uses `"domains": []`.

## Status

- `complete` — a stated total, and a number (including 0) for every domain. A merged slice can cover several domains.
- `partial` — a stated total, and at least one domain with no figure.
- `no_numbers` — no total and no ADA amounts. Category labels can still be listed.

`source_label` is the short line on the card. Use "Read from the posted image", "Values from post text, partial", or "No numbers posted yet", matching where the figures came from.

## Files

1. Image, when the post has one: `public/images/{handle}_{post id}.jpg` (or `.png`).
2. In the JSON, `"image": "images/{handle}_{post id}.jpg"`. The `public/` prefix is omitted because that folder is the site root.
3. Append the record to the `circles` array. Order in the file does not matter; the page sorts by date.

## Record template

Replace every placeholder. Delete keys that do not apply (`outside_ncl`, `zero_label`, `time_note`, `charles_share_url`) rather than leaving empty strings.

```json
{
  "id": "your-id",
  "name": "Your Name",
  "chart_name": "Your Name",
  "x_handle": "your_handle",
  "role": "DRep",
  "drep_id": null,
  "post_url": "https://x.com/your_handle/status/000",
  "posted_at": "2026-12-13T00:00:00Z",
  "image": "images/your_handle_000.jpg",
  "image_width": 1600,
  "image_height": 900,
  "proposed_ncl_ada": 300000000,
  "status": "complete",
  "source_label": "Read from the posted image",
  "shared_by_charles": false,
  "notes": "One or two sentences on what the post itself says.",
  "allocations": [
    {
      "label": "The label you posted",
      "domains": ["core"],
      "ada": 150000000,
      "stated_percent": 50
    },
    {
      "label": "A merged label you posted",
      "domains": ["marketing", "governance"],
      "merged": true,
      "ada": 0,
      "stated_percent": null,
      "zero_label": "CUT",
      "note": "Why these domains share this slice."
    }
  ]
}
```

`ada` is an integer number of ADA, or `null`. `stated_percent` is the percent printed on the post, or `null` when the author did not print one. The page computes a share from ADA ÷ total when no percent was printed, and it labels that share computed.

The donut is drawn from `ada`, so a rounded printed percent can differ slightly from the slice. The card shows the printed percent. The comparison table shows the computed share.

## Check before opening the PR

```bash
npm install
npm run validate
```

The check fails when:

- allocation ADA that are numbers do not add up to `proposed_ncl_ada`
- a `complete` circle leaves a domain unstated
- a domain key is unknown, or the same domain appears on two slices
- `merged` is missing on a multi-domain slice
- `post_url` is not an `https` link
- `image` is set and the file is missing from `public/images/`

`npm run dev` serves the page locally. Describe the post link and the date in the pull request; the template lists the rest.
