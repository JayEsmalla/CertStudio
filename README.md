# CertStudio

CertStudio is a general-purpose certificate design and batch-generation application for schools, companies, hospitals, government offices, clubs, NGOs, event organizers, and other organizations.

The original single-certificate HTML prototype has been rebuilt with **React + TypeScript + Vite** around a reusable template/document model.

## Workflow

1. **Templates** — browse 21 designs by style or occasion. Select a preview to enlarge it, or choose the name to open it directly. Hearts save favorites in this browser. Custom designs appear under **More → My templates**.
2. **Editor** — fill in shared details in Quick setup. Use **Logos & images** to customize artwork or **Advanced editor** to edit text, typography, shapes, colors, and layout.
3. **Recipients** — add names manually or import a file. Edit columns to match certificate fields, deselect unwanted rows, and preview each result.
4. **Export** — export a selected recipient PDF, one combined multi-page PDF, or a ZIP containing individual PDFs.

## Use your own certificate

Choose **Templates → Upload template**. Select a PNG, JPEG, or WebP image up to 8 MB, or an unprotected PDF up to 20 MB. Choose a page for multi-page PDFs. The selected page is rendered locally as a fixed image with a separate, editable recipient name. PDF exports retain the source page size.

1. Select **Place names**. Drag the name, tap its location, or move it with the arrow keys. Hold Shift for larger steps. Use the side handles to adjust the available width.
2. Open **Recipients** to add a CSV or paste names. Existing recipients stay in the project when you change templates.
3. Select **Position CSV fields** to check different people in the preview. The same placement and styling apply to all enabled recipients. Long values shrink to fit by default.
4. Choose **Export** to download the certificates. Use **Save template** to reuse your design under **More → My templates**.

## Customize logos and artwork

Select **Editor → Logos & images**. Select an image on the certificate or in the layer list to replace, move, resize, lock, or remove it. Use **Fit** to show the entire image, **Crop** to fill the frame, or **Stretch** to match the frame exactly. The reset arrow restores built-in artwork. These edits apply to every recipient.

- Each built-in design has a logo and a signature slot. When a signature image substitutes for the typed signature, removing it brings the typed name back.
- Uploaded PNG, JPEG, WebP, and PDF backgrounds are flat. Use **Add logo** to place a new logo over an existing one. Enable **Solid backing** and choose a matching color to cover the original. **Replace background** preserves the current page size and the other layers.
- Use **Save template** to reuse the edited layers with another recipient list.

## Recipient imports

In **Recipients**, drop a CSV file, use **Upload CSV**, or paste names and select **Add names**. Use one name per line to preserve commas in names. For a single list separated by commas, choose **Comma separated**. You can also paste spreadsheet cells with a header row using **CSV or spreadsheet**.

Use a `Name` column or separate `First Name` and `Last Name` columns. [Download a sample CSV](public/recipients.csv). Blank cells use any shared values set in the editor. New imports append to the current list by default. **Replace list** asks for confirmation before overwriting rows.

Supported file formats:

- **DOCX** — Word tables are detected and mapped as structured recipient data. If there is no table, non-empty paragraphs/list items are imported as candidate names for review.
- **CSV** — rows and recognizable headers are imported into editable merge fields.
- **TXT** — each non-empty line is treated as a candidate recipient name.

CertStudio intentionally shows an editable review table before generation instead of blindly treating every line in a document as a valid recipient.

## Merge fields

Import a CSV with headers such as `Name,Course,Date,Award` in **Recipients**. Open **Position CSV fields** or **Editor → CSV fields** on any template. Choose **Add CSV field** to insert a column. Existing fields such as the recipient name or issue date can be selected directly. Drag each field into place and adjust its font, color, alignment, and width independently. Switch recipients to check long values before exporting.

Removing an added field leaves the source column intact. Every placed field needs a value for each enabled recipient or a shared default. **Advanced editor** also offers the imported columns for use inside longer text.

Certificate text can contain merge placeholders such as:

```text
{{name}}
{{organization}}
{{event}}
{{award}}
{{role}}
{{date}}
{{signatory}}
```

Imported column names can be renamed to match template fields, and custom field names are also supported.

## Design editor

Use **Undo** and **Redo** above the certificate or press Ctrl/⌘ + Z and Ctrl/⌘ + Shift + Z. Ctrl + Y also redoes an edit. One drag counts as one edit. The last 50 design edits are available across editor modes until you reload or replace the design. Recipient data is separate.

Zoom from 50% to 400% using the minus and plus buttons. At higher zoom levels, turn on the hand tool to pan, then toggle it off to resume editing. **Fit to view** restores the full certificate at 100%. The exported page size and image quality are independent of zoom.

**Snap** starts enabled for CSV fields, images, and the advanced editor. Drag near a page edge, the center of the page, or another layer’s edges or center to see alignment guides. Hold Alt while dragging to bypass snapping, or toggle **Snap** off for free placement. The guides disappear when you release the item and never appear in exports.

The gallery shows six templates at a time. Search and category filters cover the full library and reset the results to the first page.

The certificate canvas supports:

- Dragging and resizing elements
- Text editing and typography controls
- Shapes and divider lines
- Uploaded PNG, JPEG, and WebP images for logos, signatures, seals, or decorative artwork
- Image fit and corner-radius controls
- Rotation and opacity
- Locking elements
- Duplicate/delete actions
- Layer ordering
- Document background and accent colors
- Reusable custom templates

## Local persistence

Projects auto-save in the browser with **IndexedDB**, including the current design, imported recipient data, uploaded images, and workflow position. Saved custom templates are stored separately and remain available in the template library after reload.

No server account is required for the current local-first workflow.

## Export options

Individual PDFs use the name on the certificate, such as `María Santos.pdf`. Duplicate names in a ZIP receive a suffix such as ` (2)`. Combined PDFs and ZIP archives use the first recipient’s name and the number of additional people in that file. Characters that are unsafe for filenames are replaced or removed.

CertStudio renders exports from the same certificate component used for previewing, reducing the risk of preview/export layout differences.

Available outputs:

- Selected recipient PDF
- Combined multi-page PDF for all enabled recipients
- ZIP archive containing one PDF per enabled recipient

## Local development

```bash
npm ci
npm run dev
```

Validation:

```bash
npm run test:run
npm run typecheck
npm run build
```

## Main browser-side libraries

- React + TypeScript + Vite
- PDF.js for local PDF template rendering (lazy-loaded)
- Mammoth for DOCX extraction (lazy-loaded)
- html2canvas for certificate rendering (lazy-loaded)
- jsPDF for PDF generation (lazy-loaded)
- JSZip for individual-certificate archives (lazy-loaded)
- Self-hosted Fontsource packages for DM Sans, Inter, DM Serif Display, Cormorant Garamond, Great Vibes, Caveat, and Baloo 2

## Production hardening

- Use **Node 22.12+** and `npm ci` so deployments use the committed lockfile.
- CertStudio targets modern browsers with IndexedDB, Web Crypto, ResizeObserver, structured cloning, and CSS container queries. Unsupported browsers receive a capability message instead of a partially working editor.
- `public/_headers` defines recommended CSP/security headers plus immutable caching for hashed `/assets/*` files and revalidation for `index.html`. If your host does not support `_headers`, configure equivalent headers in that platform.
- CertStudio intentionally has **no service worker**. Hashed static assets may be cached long-term, but the HTML shell revalidates so new deployments do not get trapped behind a stale application cache.
- Project data remains local to the browser unless the user explicitly downloads a project backup.
