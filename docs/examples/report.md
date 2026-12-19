# Report Examples

## HTML Report

```bash
curl -b cookies.txt http://localhost:3000/api/report -o report.html
```

The default response is an HTML document served inline with the filename
`finishops-rapor.html`. It contains the project identity, score breakdown,
Definition of Done, audit items, queue tasks and security findings. The
browser does not open a print dialog automatically in this mode.

## PDF Mode

```bash
curl -b cookies.txt "http://localhost:3000/api/report?format=pdf" -o report.html
```

Adding `format=pdf` enables print styles and calls `window.print()` when the
document loads, so the browser print dialog can save it as PDF. The PDF file is
created by the browser; the server does not run Chromium.

## Download Mode

```bash
curl -b cookies.txt "http://localhost:3000/api/report?download=1" -O
```

`download=1` changes `Content-Disposition` to `attachment`, so the browser
saves the HTML report instead of opening it. All report requests require a
valid session and describe the active user's workspace. Project-controlled
text is escaped to prevent HTML injection in generated reports.
