<p align="center">
  <img src="docs/banner.svg" alt="LeafPDF — Edit PDFs on your own device" width="100%">
</p>

<p align="center">
  <strong>One 3.3 MB file. No account. No PDF uploads.</strong><br>
  Add a note, highlight a passage or rearrange pages, then save a new copy.
</p>

<p align="center">
  <a href="#get-started"><strong>Get started</strong></a> &nbsp; · &nbsp;
  <a href="#editing-tools">Editing tools</a> &nbsp; · &nbsp;
  <a href="#privacy">Privacy</a> &nbsp; · &nbsp;
  <a href="#build-and-test">Build and test</a> &nbsp; · &nbsp;
  <a href="LICENSE">MIT license</a>
</p>

![LeafPDF showing a highlighted trail guide, a handwritten check mark and an added note](docs/editor.png)

## Get started

| Edition | How to open it |
| --- | --- |
| **[Offline file](https://github.com/vitalibalasanyanam/LeafPDF/releases/latest)** | Download the offline ZIP, extract it and open `LeafPDF.html` in Edge or Chrome. You can disconnect before opening your document. |
| **[Installable app](https://vitalibalasanyanam.github.io/LeafPDF/)** | Open the site, choose **Install LeafPDF** or use the browser’s install option. Once cached, it works offline. |

Drop a PDF into the editor or start with a blank A4 page. When you’re finished, choose **Save a copy**. Check your downloads for a file ending in `-edited.pdf` before closing the window.

## Editing tools

| Task | How it works |
| --- | --- |
| Add text | Choose **Text**, click the page and type. Double-click a note with **Select** to revise it. |
| Mark a passage | Drag **Highlight** over a line, outline a paragraph with **Box** or draw with **Pen**. |
| Place an image | Choose a PNG or JPEG. Drag to place it, then use the corner handle to resize it. |
| Organize pages | Select a thumbnail to rotate, move or delete a page. **Add page** inserts a blank sheet after it. |

<details>
<summary><strong>Keyboard shortcuts</strong></summary>

| Keys | Action |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>O</kbd> / <kbd>Ctrl</kbd> + <kbd>S</kbd> | Open / save a copy |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Ctrl</kbd> + <kbd>Y</kbd> | Undo / redo |
| <kbd>V</kbd> · <kbd>T</kbd> · <kbd>H</kbd> | Select · Text · Highlight |
| <kbd>P</kbd> · <kbd>R</kbd> · <kbd>I</kbd> | Pen · Box · Image |
| <kbd>Page Up</kbd> / <kbd>Page Down</kbd> | Previous / next page |
| <kbd>Delete</kbd> / <kbd>Esc</kbd> | Remove selection / cancel |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Apply text |

</details>

## Privacy

LeafPDF processes documents locally. The standalone file makes no network requests. The web app fetches its own files and updates from GitHub Pages. Its offline cache contains only the editor, manifest and icons. Clearing site data removes that cache. LeafPDF does not autosave your work.

> [!IMPORTANT]
> **Do not use LeafPDF for redaction.** Covering text or deleting a page may leave the underlying data in the PDF.

<details>
<summary><strong>Which PDFs and edits are supported?</strong></summary>

Use unsigned, unencrypted PDFs. LeafPDF adds content and organizes pages. It cannot rewrite the original text or perform OCR. Digital signatures, interactive forms and XFA are outside its scope.

New marks become page content when saved. You can keep adjusting them in the original editing session, but reopening the exported PDF does not restore the individual objects. Text outside the built-in Helvetica encoding is saved as an image.

</details>

## Build and test

Use Node.js 24 and npm. Runtime users only need a modern browser.

```sh
npm ci --omit=optional --ignore-scripts
npm run build
npm test
```

The build creates `dist/LeafPDF.html`, the installable site in `dist/site/` and SHA-256 checksums. The tests use Playwright with an installed Edge browser. Set `LEAF_BROWSER=chrome` to use Chrome. They check editing, PDF export, installability, offline startup and cache contents.

<details>
<summary><strong>Hosting your own copy and Windows builds</strong></summary>

Run `npm run pages` to refresh the prebuilt site. Commit `docs/` and publish it from your branch under **Settings → Pages**. Host the app on an HTTPS origin you trust. The manifest and service worker support project subdirectories.

Windows builds also produce an unsigned development launcher using the .NET Framework C# compiler. It writes the embedded editor to `%LOCALAPPDATA%\LeafPDF\LeafPDF.html` and opens it in Edge. Keep Smart App Control enabled. Use a [trusted signing certificate](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control) before distributing the launcher.

</details>

## License

LeafPDF is released under the [MIT license](LICENSE). [PDF.js](https://github.com/mozilla/pdf.js) renders pages and [pdf-lib](https://github.com/Hopding/pdf-lib) writes changes. For bundled licenses, open **Help → Open-source licenses**.
