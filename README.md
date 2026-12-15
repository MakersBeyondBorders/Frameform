# Frameform v2.0.0

Green Shoe Garage • Eyeglass frame designer • December 15, 2026

Open **dist/index.html** in a current desktop browser or copy the contents of **dist/** into any static web directory. This single HTML file includes the editor, 3D models, examples, font, local face detection and export tools. No build step, server code, account or external assets are needed to self-host it. Serve over HTTPS for the optional camera. If camera access is unavailable, choose a portrait file.

## Try a design

1. Open **Collection**. On a narrow screen, look in **File**. Select **Workbench** to try a frame with printed hinges. If you already have saved designs, choose **Examples** first. **Copper traces**, **Chip** and **Gear train** show three accessory combinations.
2. Choose **Design** to browse all 24 shapes, change colors, set dimensions, or add accessories. Drag to rotate, scroll or pinch to zoom, or focus the preview and use arrow keys, plus, minus and Home. **Measure** shows front dimensions. **Exploded view** separates the components.
3. Pick **Fit** and compare with a comfortable pair. The three numbers describe the opening width, distance between the openings and straight temple reach in millimeters. A marked length on a real arm may follow its bend. Check reach separately. The space between openings includes rim material. Measure the nose opening and overall width independently.
4. Change arch style, pad depth, bow, splay, tilt, ear drop, bend and left or right reach. Pupil markers are an optional symmetric visual reference. Leave them off if you lack a measured distance. The app never derives your prescription.
5. Open **File → Print fit sheet**. Print on Letter or A4 at actual size with browser headers and footers off. Verify the 50 mm scale before comparing to a real frame. The paper pattern shows a projection. **Fit → Nose gauge** isolates the planar bridge contour. **Light fit print** produces thin shape samples without a functional joint.
6. Use **Collection → Save current** to keep a named snapshot. **Manage** lets you revisit revisions or remix a frame. **Shuffle** keeps checked characteristics fixed. **Fit profiles** stores measurements separately.

## Start with a low-cost joint test

- In **Build**, select fixed arms, printed pin, 1.75 mm filament, M2 screw, experimental snap pin or experimental flexure. Read **Assembly instructions** for that joint. For folding arms, run **Check collisions**. A clean result only covers 19 sampled poses of the frame and arms. Check accessories separately.
- Select **Test kit**. For the supplied Workbench example, start with test/socket.stl and test/tab.stl at 100% in millimeters. If the tab binds, increase per-side tab clearance. If loose, reduce it. Check again using the final material, orientation and slicer settings.
- Next try the 250um mount, leaf and pin together. The 200um and 300um sets bracket the nominal radial gap. Inspect bores, slot support and pin retention. Small printed pins and unsupported features can fail. Reject cracked, loose, rough or distorted parts.
- Set **Build → Print setup & reports** for your printer. Check plate size, layer height, nozzle, shrinkage and support needs. The bed presets are generic limits. The 3MF is a model plate for a slicer. Set machine, stock, extruder and toolpaths there. Only 3MF plate coordinates use configured shrinkage compensation. All STL, STEP, SVG and DXF exports are nominal.
- Choose **Export → Download ZIP**. Read **PRINT-ME.txt** and **build-sheet.html**. Check toolpaths and scale in a slicer. The front and arms have suggested print orientations. Inspect the undersides of bowed fronts, tabs, pins and mounts for support. Left and right are as worn. Hinge mounts and arm lengths differ by side to permit sequential folding. Close the left side first. Test the entire motion before assembly. Slip-fit tabs require a compatible bond for retention. Keep it clear of moving parts.
- Use **Build → Print setup & reports** to record test outcomes. Keep a downloaded test record. The shared kit starts with a blank test record so a different print cannot inherit the maker's results.

## Lens lab and Try on

**Lens lab** imports a local photo or a supported single closed SVG/DXF outline. Mark a known distance in the same plane, correct perspective if needed, check left/right orientation and edit the curve. You can link the sides or use independent outlines. A locked outline replaces the style dimensions until released. Use a smooth convex outline within the supported range of 42–60 mm wide and 30–50 mm high. Curvature, bevel, optical centers and mounting pressure cannot be reconstructed from an outline. Try **Build → Test rims** with non-optical blanks. The optional V-groove is experimental. Split fronts lack an integral lock and require an independently designed retention method.

**Try on** overlays the front on a portrait or a camera image. Verify or position landmarks manually. Set the reference from a known pupil distance or a visible ruler, or keep the visual estimate. Compare designs and save a PNG. Treat the result as a styling aid. The projection and width estimate cannot determine optical fit. The optional clip-on carrier needs a separate insert and has no optical or protective rating.

## What you receive

| Output | Use |
| --- | --- |
| Individual STL or full ZIP | Nominal parts, tests, assembly notes, project, drawings, bill of materials, settings and printable build sheet |
| 3MF | Arranged plate files when parts fit. Separate flexible stock as indicated. Recheck material and color assignments in your slicer. |
| STEP | Separate assembled faceted solid export in Print setup. Edit dimensions through the project JSON. |
| SVG and DXF | Flat outlines for dimensional review. No lab lens-edging instructions. |
| Fit sheet, build sheet and test record | Print from the browser or save to PDF using the print dialog |
| JSON | One editable project, a selection of designs or a full collection backup |

Workbench estimates **21.4 g**, about **$0.43** at $20/kg and 1.24 g/cm³, for the seven solid frame parts. The footer uses signed mesh volumes. The manufacturing estimate can add a waste allowance. Use the slicer and actual print records for a useful total. Neither estimate includes all test material, support, rejects, electricity, machine time, bonds, purchased hardware, labor, lenses or professional services.

## Storage and privacy

The app processes images locally. It does not send photos or designs to a service. The editable project stores contours, dimensions and design settings. Portraits and source photos are excluded. Check measurements and credits before sharing JSON or a comparison image.

Autosave covers one workspace per browser and origin. **File → New frame** starts empty. Reset restores the default frame. Undo and redo apply within the session. **Save project JSON** backs up the workspace. **Open project** accepts Frameform v1 and v2 JSON. The first v2 launch looks for v1 autosave and leaves that original slot intact. **Collection → Transfer → Full backup** includes saved frames, revision history and fit profiles. Import **examples/Green-Shoe-Collection.json** there to add the four examples to your saved gallery. The gallery is local. Share files explicitly. Browser data can be cleared or unavailable, especially in private windows or with local files.

## Physical validation still required

These are untested frame prototypes. They provide no eye protection. The software has no physical evidence of strength, comfort, skin compatibility, hinge life, lens retention or alignment. Do not force or heat an existing lens into a printed frame. Have an optician and optical lab assess the material, physical fit, lens interface and optical alignment before ordering lenses, reusing lenses or considering prescription use. See **VERIFICATION.md** for the boundaries of testing.

## Development

Edit **src/** and run `python3 build.py` to regenerate **dist/index.html**. Keep the example file in **examples/**. The builder uses only the Python standard library. The app includes Earcut 2.2.4 (ISC), DM Sans subsets (SIL Open Font License), and the PICO facefinder cascade (MIT). Notices are in **src/vendor/**, **src/mirror-models.js** and the bundled HTML. See **VERIFICATION.md** for test commands.
