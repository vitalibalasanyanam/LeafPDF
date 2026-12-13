# LeafPDF

A small, offline PDF editor. Open a file, mark it up and save a copy. No account, installer or server is needed.

![LeafPDF showing a highlighted walking guide with a handwritten check mark and a new note](docs/editor.png)

## Run

The same editor is available in two recommended forms.

- **LeafPDF.html** — Open it directly in a recent version of Edge or Chrome. It runs from disk, even without an internet connection.
- **Installable web app** — On the project's HTTPS site, choose **Install LeafPDF** or use the browser's app installation option. Open it from Start after installation. Once cached, the editor can open without a network connection. Clearing site storage removes its offline files.

For a local Windows installation without hosting, place the HTML file in a permanent folder and create a shortcut to it in your user Start menu (`shell:programs`). To remove it, delete the shortcut and app file. The app is about 3.3 MB and uses an existing browser. Memory use depends on the browser and PDF.

## Publish the installable edition

1. Upload the **extracted source** to your GitHub repository. The included `docs/` directory contains a prebuilt app.
2. Under **Settings → Pages**, choose **Deploy from a branch**, select your branch and the **/docs** folder, then save. Use HTTPS. The manifest and worker use relative paths for project sites.
3. Visit the deployed site in Edge or Chrome and install the app. When updating the source, run `npm run pages` after installing the dependencies and commit the updated `docs/` directory. Close previous app windows before relaunching.

Alternatively, extract the standalone Pages ZIP into the root of a dedicated HTTPS site.

Only deploy to an origin you control and trust. A web app receives future code from that origin. Use the standalone HTML edition if you want a fixed version with no online updates.

## Edit

1. Drop a PDF into the window, select **Open PDF**, or start a blank A4 document.
2. Select **Text** and click the page. Use **Highlight**, **Pen** or **Box** to drag over an area. For **Image**, choose a PNG or JPEG and drag to set its size.
3. Use **Select** to move new items, change their color or size, or double-click added text to revise it. Drag the bottom-right handle to resize an image.
4. Use the thumbnail sidebar and bottom toolbar to insert, move, delete or rotate pages.
5. **Save a copy** starts a browser download with `-edited.pdf` added to the filename. Verify that the download finished before closing the window.

| Keys | Action |
| --- | --- |
| Ctrl+O / Ctrl+S | Open / save a copy |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| V / T / H | Select / text / highlight |
| P / R / I | Pen / rectangle / image |
| Page Up / Page Down | Previous / next page |
| Delete / Escape | Remove selection / cancel |
| Ctrl+Enter | Apply text in the text dialog |

## Scope and privacy

- Processing takes place locally. The HTML edition makes no network requests. The hosted edition requests app files and updates from its host. Only the editor, manifest and icons are saved in its offline cache. It does not upload PDFs or autosave them. Browser downloads and history are managed separately by your browser.
- This is a markup and page editor. It cannot change original text, run OCR or securely redact information. Covering text or removing a page may leave the original data in the file.
- New marks become page content on export. After reopening the PDF, those marks are no longer individually editable. Text outside the built-in Helvetica encoding is exported as an image of the added text.
- Use ordinary unsigned, unencrypted PDFs. Interactive forms, signatures, XFA and complex PDF features are outside the supported scope. Check your exported copy before sharing it.

## Build from source

Tested with Node.js 24 and npm. Windows builds use the .NET Framework C# compiler supplied with Windows. Other platforms produce the standalone HTML edition.

```sh
npm ci --omit=optional --ignore-scripts
npm run build
```

The build writes the standalone files and SHA-256 checksums into `dist/` and the installable site into `dist/site/`. No Node.js installation is needed to use the finished files.

On Windows the build also creates an **unsigned development EXE**. It extracts the local editor to `%LOCALAPPDATA%\LeafPDF\LeafPDF.html` and opens it in Edge. Windows may block it. Leave Smart App Control enabled. Before distributing this optional EXE, sign it with a [trusted code-signing certificate](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control), verify the signature and regenerate the checksum for the signed file.

## Test

Run `npm test` after building. The tests use Playwright with an installed Microsoft Edge browser. Set `LEAF_BROWSER=chrome` to use an installed Chrome browser instead. The first test creates example documents, exercises the offline editor and writes PDFs and screenshots to `tests/out/`. The second uses a temporary loopback server to check installation support, offline relaunch, PDF export and cache contents.

## License

LeafPDF source code is available under the [MIT license](LICENSE). Bundled dependencies retain their own licenses, including [PDF.js](https://github.com/mozilla/pdf.js) under Apache-2.0 and [pdf-lib](https://github.com/Hopding/pdf-lib) under MIT. Open **Help → Open-source licenses** to read the bundled notices.
