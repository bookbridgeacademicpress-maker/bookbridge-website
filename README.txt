BOOKBRIDGE ACADEMIC PRESS WEBSITE — UPDATED STATIC VERSION

FILES
- index.html, about.html, books.html, book.html, insights.html, publish.html, contact.html
- books.json (catalogue data)
- assets/style.css and assets/main.js
- books/ folders (put your original cover and preview images here)

IMPORTANT IMAGE UPLOADS
Copy your original image files from your computer into the paths below. File names and uppercase/lowercase must match exactly:
1) books/EGSP/preview-1.jpg
   books/EGSP/preview-2.jpg
2) books/ddfsngtas/preview-1.png
   books/ddfsngtas/preview-2.jpg
3) books/Front page.jpg
4) books/ip/preview-1.jpg
   books/ip/preview-2.jpg
5) books/llp/preview-1.jpg
   books/llp/preview-2.jpg
6) books/nanna/preview-1.jpg through preview-4.jpg

NANNA cover is currently set to its Amazon image URL in books.json. If you have a local cover file, upload it to books/nanna/cover.jpg and change the "cover" value for NANNA in books.json to "/books/nanna/cover.jpg".

The Essentials of General and Systemic Pharmacology description was not supplied in the catalogue information. The current text is a clearly marked neutral placeholder; replace it with the approved description before publishing.

HOW TO UPLOAD
Upload/replace all files in the root of your GitHub repository. Upload the assets folder and books folder with their contents, not just the folder names. Keep the folder structure. Commit the changes to the main branch; Vercel should redeploy automatically.

This is a static HTML website. No build command is required; output directory is /.
