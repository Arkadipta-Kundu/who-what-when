# Case JSON Guide

This project now uses a non-technical `case.json` format.

The goals of the new schema are:

- no required internal IDs for files
- no code-style option values like `"white-panel-van"`
- clear names like `name`, `path`, `items`, `question`, and `choices`
- ordered case details that appear exactly as written in the sidebar

## Example `case.json`

```json
{
  "case": {
    "id": "harbor-17",
    "title": "Case File: Harbor Warehouse 17",
    "details": [
      { "label": "Case Number", "value": "HW-17-042" },
      { "label": "Division", "value": "Property Crimes Detail" },
      { "label": "Lead Investigator", "value": "Lt. M. Ortega" },
      { "label": "Status", "value": "Open" }
    ]
  },
  "files": [
    {
      "type": "folder",
      "name": "Intake Packet",
      "items": [
        {
          "type": "document",
          "name": "Incident Summary",
          "path": "assets/docs/incident-summary.html",
          "format": "html"
        },
        {
          "type": "document",
          "name": "Dispatch Log Extract",
          "path": "assets/docs/dispatch-log.txt"
        }
      ]
    },
    {
      "type": "folder",
      "name": "Scene Images",
      "open": false,
      "items": [
        {
          "type": "image",
          "name": "Camera Overview Board",
          "path": "assets/images/camera-overview.svg",
          "note": "Recovered from the warehouse office."
        }
      ]
    }
  ],
  "submission": {
    "title": "Investigator Findings Submission",
    "instructions": "Review the records and submit your findings.",
    "passMark": 70,
    "questions": [
      {
        "type": "text",
        "question": "What door was used?",
        "accept": ["north service door", "the north service door"]
      },
      {
        "type": "single",
        "question": "Which vehicle was seen?",
        "choices": ["White panel van", "Blue sedan", "City utility truck"],
        "answer": "White panel van"
      },
      {
        "type": "multiple",
        "question": "Select all true statements.",
        "choices": [
          "Camera 2 was offline",
          "A crate was missing",
          "Heavy rain blocked the camera"
        ],
        "answers": [
          "Camera 2 was offline",
          "A crate was missing"
        ]
      }
    ]
  }
}
```

## What Each Part Means

`case`

- Basic case information shown in the header and sidebar.
- `details` is a list, so non-programmers can control the display order.

`files`

- This is the entire sidebar tree.
- The engine only recognizes three file types:
  - `folder`
  - `document`
  - `image`
- A folder uses `items` for its contents.
- A document or image uses `path` to point to the file on disk.
- Use `open: false` if a folder should start collapsed.
- Use `note` on images if you want a caption in the viewer.

`submission`

- This creates the answer form automatically.
- `passMark` can be written as `70` or `0.7`.
- Supported question types:
  - `text`
  - `single`
  - `multiple`

## How To Add A New Case

1. Create a folder for the new case files inside `assets`.
2. Add your documents and images to that folder.
3. Open `case.json`.
4. Change the `case.title` and `case.details`.
5. Build the sidebar by editing the `files` list.
6. For every document or image, set the correct `path`.
7. If you want a submission form, edit the `submission.questions` list.
8. Save the file and reload the page.

## Simple Authoring Rules

- Use `type: "folder"` for anything that contains other items.
- Use `type: "document"` for text or HTML records.
- Use `type: "image"` for screenshots, scans, or photos.
- `format: "html"` is only needed when a document should render as HTML.
- Plain text documents do not need a `format`.
- Text questions use `accept` for one or more valid answers.
- Single-choice questions use `choices` and one `answer`.
- Multiple-choice questions use `choices` and an `answers` list.

## Small Example: Add One More Folder

```json
{
  "type": "folder",
  "name": "Interview Audio Notes",
  "items": [
    {
      "type": "document",
      "name": "Transcript Excerpt",
      "path": "assets/interviews/transcript-1.txt"
    },
    {
      "type": "image",
      "name": "Handwritten Note Scan",
      "path": "assets/interviews/note-scan.jpg",
      "note": "Marked up by the responding officer."
    }
  ]
}
```

Add that object anywhere inside the top-level `files` array or inside another folder's `items` array.
