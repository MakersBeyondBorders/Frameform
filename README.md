# Frameform v2.4.0

Green Shoe Garage • Eyeglass frame designer • December 15, 2026

Open **dist/index.html** in a current desktop browser or copy the contents of **dist/** into any static web directory. This single HTML file includes the editor, 3D models, examples, font, local face detection and export tools. No build step, server code, account or external assets are needed to self-host it. Serve over HTTPS for the optional camera. If camera access is unavailable, choose a portrait file.

## Easy Mode for field teams

Open **Frameform-Easy-v2.4.0.html** in a browser before leaving the workshop. It runs offline and starts in Easy Mode. On a hosted copy, select **Easy Mode** or bookmark the app URL ending in `#easy`. The full editor is still available.

1. **Measure both loose lenses.** The 48 mm circles and 2 mm edges are examples. Use **Both lenses** only for matching outlines and thicknesses. Otherwise enter **Left** and **Right** separately as worn. Measure the edge at the top, bottom, nose and outer side. Use the maximum. For four readings or notes, select one side and choose **Edit lens record**.
2. **Match the outline.** Round takes a diameter of 42–50 mm. For **Oval**, **Rectangle**, **Square**, **Wayfarer** and **Aviator**, enter a width of 42–60 mm and a height of 30–50 mm. You can select a different outline to compare the same measurements. Each preset is a starting point. Check the entire perimeter against the fit sheet. Use **Trace** for other supported smooth convex shapes. Calibrate a flat photo or import one outline. **Saved** loads stock one side at a time. The model uses a flat seat and supports a maximum edge thickness of 0.8–5.6 mm in 0.05 mm steps. A circle can rotate.
3. **Check frame fit.** Measure the gap between lens edges and straight arm reach on a reference frame. Choose **1:1 fit sheet** and print at 100% on portrait A4 or Letter. Verify the 50 mm scale, then compare the actual lenses to the solid lines. Check pockets and ring engagement with non-optical blanks using **Test & assembly**.
4. **Set the printer bed.** Tap the bed size next to the part count. Choose a preset or enter the printer’s usable dimensions. **Download frame** gives one 3MF or one ZIP with all the plates. Open each plate in your slicer, check units, compensation, material, support and layers, then produce the toolpaths for your printer. If any part exceeds the bed, the app offers nominal STLs and withholds a partial plate.
5. **Check the assembly.** The front, two arms and two retaining rings print separately. The fixed arm tabs require a compatible bond after testing. Keep adhesive off lenses and rings. **All files · ZIP** includes the project, STLs, diagrams and full build notes. See the test instructions below before handling any real optics.
6. **Save or start another pair.** Tap the pair name for an anonymous job number. Use the save status icon for **Save JSON** or **Copy to editor**. The latter replaces the full editor’s active design with a copy. Simply switching back to the full editor restores the previous design. Use **New pair** to return to the example measurements and advance the default pair number. The printer settings and lens stock are shared between modes.

The release ZIP includes a 48 mm round bench example under **examples/Easy-48mm/**. Start with the single-eye test kit. Choose the 220 mm 3MF or the two 180 mm plates for the example frame if the bench test succeeds. The examples demonstrate the workflow and have no physical validation.

## Build a field frame in the full editor

Select **Field → Enable Field Mode** to start with the current frame. On an empty workspace, use **Start with Wayfarer**. For a direct link to the Field panel, append `#field-mode` to the app URL. Opening the link leaves an existing standard frame unchanged until you enable the mode.

1. Pick the wearer’s **Left eye** or **Right eye**. Use **Trace outline** and **Set thickness**, or choose **Saved lenses** to reuse measurements. Check the other eye too. Matching edges can be entered once with **Use top for all**.
2. Check the complete frame in the preview. Open **Ring fit** for adjustments that apply to both eyes. For an individual bench test, see the instructions below.
3. Use **Download full frame** at the bottom of the panel for the front, both arms, both snap rings and any additional printable parts. On small screens the button reads **Full frame**. The app supplies one 3MF for a single plate or one ZIP of 3MFs for multiple plates, including separate flexible liners when enabled. Selecting one eye for a fit test keeps the full-frame download available.
4. Choose **All files · ZIP** for the editable project, STLs, guides and any fitting plates. If a part is too large, check the bed size under **Print setup**. The app withholds incomplete plates and offers **STL files · ZIP**.

## First snap test

1. Open **examples/Field-trial.frameform.json** with **File → Open project**, or choose a shape and select **Field → Enable Field Mode**. This conversion keeps the outline, sets a flat 6 mm rim and a depth of at least 5.5 mm, and removes grooves, split fronts, integral pads and accessories. Save the original or use Undo to recover it.
2. Select **Left eye**, then **Left test kit · ZIP** in the fit test section. Read **START-HERE.txt** and **assembly-map.svg**. The sample uses a 51 × 39 mm opening, a 2 mm non-optical blank, and no liners. Print **pocket.stl**, **left-blank.stl** and **ring-2-250um.stl** at actual size in millimeters. Use the same material and settings for each comparison. Check slicer layers at each catch shoulder to ensure the printer can distinguish the 0.10 mm steps.
3. Set the pocket face down on a soft support. The blank should drop in freely. Tilt the ring, pass both hooks through the nasal slots, slide toward the nose, pinch the spring tongue inward and lower the temple end. Release, then inspect all three shoulders from the front. To remove, press the recessed temple catch inward from the front and lift the temple end first. Never push on the blank. Stop if anything binds.
4. Record the fit in **bench-log.csv**. One, two or three small holes near the nose identify 0.15, 0.25 or 0.35 mm of catch clearance. Compare on the same pocket. **Side gap** and **Face gap** independently adjust the pocket and space above the edge. If the blank itself does not fit, address the underlying geometry. Reject cracking, stress marks, loose engagement, movement and rotation. Check push-out, repeated release, heat and creep on a bench.
5. For other samples choose the wearer's eye, **Trace outline** to capture a calibrated outline, then **Set thickness** to record four edge measurements and optional center and orientation marks. Test each eye separately. The printed ledges are flat and use the thickest measured edge. Curvature and bevels are outside this model. Marks provide references only. A circular lens can rotate. Flexible liners add a separate 0.6 mm layer to each face. Regenerate the test kit after any change.
6. Select **Left ring · STL** or **Right ring · STL** for a replacement ring at the chosen catch gap. Use **Download full frame** for the full prototype and both rings. Frame joints have separate assembly requirements. Bench tests and optician review are still required. No lens, universal adapter or validated prescription fitting is supplied.

## Standard frames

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

Autosave keeps one draft per editor in this browser and origin. Each editor has its own undo history until reload. **File → New frame** starts empty. Reset restores the default frame. Undo and redo apply within the session. **Save project JSON** backs up the workspace. **Open project** accepts Frameform v1 and v2 JSON. The full editor in Frameform 2.3 shares the 2.1 workspace and can read earlier v2 and v1 autosaves. Field projects use schema 3 and require version 2.1 or later. Back up lens stock separately under **Saved lenses → Export stock**. Keep stock identifiers anonymous. Project files and test kits may include lens measurements and notes. **Collection → Transfer → Full backup** includes saved frames, revision history and fit profiles. Import **examples/Green-Shoe-Collection.json** there to add the four examples to your saved gallery. The gallery is local. Share files explicitly. Browser data can be cleared or unavailable, especially in private windows or with local files.

## Physical validation still required

These are untested frame prototypes. They provide no eye protection. The software has no physical evidence of strength, comfort, skin compatibility, hinge life, lens retention or alignment. Do not force or heat an existing lens into a printed frame. Have an optician and optical lab assess the material, physical fit, lens interface and optical alignment before ordering lenses, reusing lenses or considering prescription use. See **VERIFICATION.md** for the boundaries of testing.

## Development

Edit **src/** and run `python3 build.py` to regenerate **dist/index.html**. Keep the example file in **examples/**. The builder uses only the Python standard library. The app includes Earcut 2.2.4 (ISC), DM Sans subsets (SIL Open Font License), and the PICO facefinder cascade (MIT). Notices are in **src/vendor/**, **src/mirror-models.js** and the bundled HTML. See **VERIFICATION.md** for test commands.
