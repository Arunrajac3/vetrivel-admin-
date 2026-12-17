# Government Materials — AI Question Upgrade references

Place the original, publicly shareable Government textbook / study-material PDFs here.
The Admin Panel reads only PDFs explicitly listed in `materials-index.json`.

## Suggested folders

- `government-materials/tamil/unit-01/`
- `government-materials/tamil/unit-02/`
- `government-materials/general-studies/unit-01-science/`
- `government-materials/general-studies/unit-02-geography/`
- `government-materials/general-studies/unit-03-history/`
- `government-materials/general-studies/unit-04-polity/`
- `government-materials/general-studies/unit-05-economics/`
- `government-materials/general-studies/unit-06-culture/`

Create the folders by adding PDFs (Git does not track empty folders). Tamil unit folder names can be expanded to match the actual Tamil series index.

## Register each PDF

Edit `materials-index.json` and add an object under `materials`:

```json
{
  "id": "tamil-unit-01",
  "sourceType": "tamil",
  "unitFile": "series-tamil-unit-1-அயற்சொல்-தமிழ்ச்சொல்.json",
  "title": "Government material — Tamil Unit 1",
  "path": "government-materials/tamil/unit-01/source.pdf",
  "topics": ["அயற்சொல்", "தமிழ்ச்சொல்"],
  "startPage": 1,
  "endPage": 20
}
```

For GS use `"sourceType": "gs"` and set `unitFile` to the exact filename listed in `data/gs-series-index.json`. Paths are relative to the website root. Page numbers refer to PDF viewer page numbers (1-based).

## Important

- Use only official / legally shareable PDFs. This repository is public; uploaded PDFs and their contents may be publicly accessible.
- Keep each PDF reasonably small (prefer under 50 MB); avoid committing scanned, huge duplicates. Git LFS is not wired into this browser fetch workflow.
- The Admin Panel extracts selectable text in the browser using the existing PDF.js library. Scanned/image-only PDFs need OCR and will show an extraction warning.
- Extracted page text is included in the AI prompt. The AI must not invent facts or page numbers. Admin must verify every answer and source before any future publishing.
- This feature does not upload PDFs to ChatGPT, Gemini, or Claude. It copies extracted source text into the prompt for manual use.
- Do not place private, paid-only, or personally identifying files in this public repository.
