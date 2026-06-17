# MVP-0 Detective Case Engine

This version validates the complete gameplay pipeline:

1. Case Selection
2. Load Case JSON
3. Render Folder Tree
4. Open Documents and Images
5. Bookmark Files
6. Submit Findings
7. Score Submission
8. Display Review

## 1. Folder Structure

```text
case/
  case.json
  index.html
  app.js
  styles.css
  cases/
    test_case/
      case.json
      docs/
        report.html
        witness.html
      assets/
        photo.jpg
```

`case.json` at the project root is the case catalog.

Each playable case lives in its own folder under `cases/`.

## 2. JSON Schema

There are two JSON files in the MVP:

### Root catalog: `case.json`

This file controls case selection.

```json
{
  "app": {
    "title": "Evidence Management System",
    "defaultCaseId": "test-case"
  },
  "cases": [
    {
      "id": "test-case",
      "title": "Test Case: Warehouse Entry",
      "path": "cases/test_case/case.json"
    }
  ]
}
```

### Per-case file: `cases/<case_name>/case.json`

This file controls the playable case.

```json
{
  "case": {
    "id": "test-case",
    "title": "Test Case: Warehouse Entry",
    "details": [
      { "label": "Case Number", "value": "TC-001" }
    ]
  },
  "files": [
    {
      "type": "folder",
      "name": "Documents",
      "items": [
        {
          "type": "document",
          "name": "Incident Report",
          "path": "docs/report.html",
          "format": "html"
        }
      ]
    },
    {
      "type": "folder",
      "name": "Images",
      "items": [
        {
          "type": "image",
          "name": "Warehouse Photo",
          "path": "assets/photo.jpg"
        }
      ]
    }
  ],
  "submission": {
    "title": "Submit Findings",
    "instructions": "Review the available records and identify the subject.",
    "questions": [
      {
        "type": "single",
        "question": "Who entered the warehouse?",
        "choices": ["John Carter", "Sarah Mills", "Mike Ross"],
        "answer": "John Carter",
        "points": 1
      }
    ],
    "reviewBands": [
      {
        "min": 90,
        "label": "CASE SOLVED",
        "feedback": "Correctly identified the individual referenced in the available evidence."
      }
    ]
  },
  "scoring": {
    "mode": "all-or-nothing"
  }
}
```

### Schema meaning

`case`

- Basic metadata shown in the UI.

`files`

- Drives the folder tree.
- Only three item types are supported:
  - `folder`
  - `document`
  - `image`

`submission`

- Generates the findings form.
- Supports:
  - `single`
  - `multiple`
  - `text`

`answer`, `answers`, and `accept`

- These are the hidden solutions used by the scoring engine.

`reviewBands`

- Generic result categories.
- The app matches the final score percentage against the highest valid `min` value.

`scoring`

- Holds scoring rules.
- In MVP-0, scoring is generic and question-driven.

## 3. How To Add A New Case

1. Create a new folder under `cases/`, for example `cases/my_new_case/`.
2. Add a `case.json` file inside that folder.
3. Add your `docs/` and `assets/` files inside that same case folder.
4. Define the case metadata in the `case` section.
5. Build the evidence tree in the `files` section.
6. Add your submission questions in the `submission.questions` section.
7. Add the case to the root `case.json` catalog.

Example catalog entry:

```json
{
  "id": "my-new-case",
  "title": "Case: Dockyard Interview",
  "path": "cases/my_new_case/case.json"
}
```

## 4. How Scoring Works

Scoring is generic and fully data-driven.

### Question scoring

`single`

- The submitted value must exactly match `answer`.

`multiple`

- The submitted selections must exactly match `answers`.

`text`

- The submitted text is normalized and compared against every value in `accept`.

### Total score

1. Each question has a `points` value.
2. Correct answers earn full points for that question.
3. Incorrect answers earn `0`.
4. The app calculates:
   - earned points
   - total points
   - percentage

### Review category

The final percentage is matched against `reviewBands`.

For MVP-0 the default bands are:

- `90-100` → `CASE SOLVED`
- `75-89` → `LIKELY CORRECT`
- `60-74` → `INCONCLUSIVE`
- `0-59` → `UNSUBSTANTIATED THEORY`
