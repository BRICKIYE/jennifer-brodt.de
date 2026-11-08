# jennifer-brodt.de

Mein Portfolio mit Blog („Notizen“), gehostet über GitHub Pages.

## ✍️ Eine neue Notiz schreiben (direkt auf github.com)

1. Öffne den Ordner [`_posts`](_posts) hier auf GitHub.
2. Klicke oben rechts auf **Add file → Create new file**.
3. Gib der Datei einen Namen in diesem Format:
   `JJJJ-MM-TT-titel-mit-bindestrichen.md`
   zum Beispiel `2026-12-01-mein-collage-prozess.md`
4. Kopiere diese Vorlage hinein und schreibe los:

   ```markdown
   ---
   title: Mein Collage-Prozess
   description: Ein Satz, worum es geht. Erscheint in der Übersicht.
   tags: [Collage, Prozess]
   ---

   Hier beginnt der Text. Leere Zeile = neuer Absatz.

   ## Zwischenüberschrift

   - Aufzählung
   - **fett**, *kursiv*, [Link](https://example.com)

   ![Bildbeschreibung](/jennifer-brodt.de/bilder/collage-1.jpg)

   > Ein Zitat oder wichtiger Gedanke.
   ```

5. Unten auf **Commit changes** klicken.
6. Nach ca. 1 Minute ist die Notiz online unter `/notizen/`.

**Bilder** lädst du in den Ordner [`bilder`](bilder) hoch (Add file → Upload files) und verlinkst sie wie oben.

## 📁 Was liegt wo?

| Ordner/Datei | Inhalt |
|---|---|
| `index.html` | Startseite (Hero, Poster-Galerie, Arbeiten, Über mich, Kontakt) |
| `_posts/` | die Notizen, eine Datei pro Artikel |
| `notizen/` | die Übersichtsseite aller Notizen |
| `_layouts/post.html` | Aussehen einer einzelnen Notiz |
| `assets/notizen.css` | Gestaltung der Notizen-Seiten |
| `bilder/` | alle Bilder |
| `_config.yml` | Einstellungen (Titel, Adresse) |
