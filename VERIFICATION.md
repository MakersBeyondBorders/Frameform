# Frameform v2.4.0 verification

December 15, 2026 • Green Shoe Garage

## Lens presets in 2.4.0

- Rectangle, Square, Wayfarer and Aviator produced distinct contours, 1:1 sheet paths and front meshes with identical inputs of 51.23 × 38.67 mm and a 2.45 mm edge. Each exported 3MF opened in lib3mf with five build items and zero warnings.
- Tests covered independent left and right choices, undo, redo, reloading a mixed pair, and canceling a replacement of a trace or saved stock. All 72 original field configurations and six single-eye fixtures matched the 2.3.0 model data byte for byte.
- In desktop Chromium, selecting Aviator and downloading the complete 3MF triggered a browser download. The selection persisted when the app reopened. At simulated widths of 320, 360 and 390 CSS pixels, the six presets, Trace and Saved fit without horizontal overflow.
- Run `node tests/easy-mode.cjs` with an optional existing output directory to save each new 3MF alongside the round test kit. The checks cover software only. No physical print, fit or retention test was performed.

## Easy Mode checks in 2.3.0

| Check | Observed result |
| --- | --- |
| Fast entry | Tested the Easy Mode button, direct link, matching rounds, independent ovals with fractional dimensions, invalid input and recovery, saved lens selection, mirrored tracing, undo and redo. Draft and undo history stayed separate from the full editor. A copy opened in the full editor. |
| Paper comparison | The generated SVG uses one millimeter per viewBox unit. The workflow test checked both sets of measurements in an asymmetric pair. The sheet includes a 50 mm ruler. Actual print scale and pagination remain printer dependent. |
| Browser | The Chromium desktop preview completed both a 220 mm single-plate download and a 180 mm two-plate ZIP download. Simulated phone widths of 320 and 390 CSS pixels opened on the lens measurements without horizontal overflow. No physical phone download was tested. |
| Manufacturing | The 48 mm round example produced five parts on one plate at 220 mm or three plus two on a 180 mm bed. A 150 mm bed blocked the incomplete plate and preserved the STL option. lib3mf read all five test files without warnings, including the single plate, the two compact plates, the plate inside the full kit and the one-eye fixture. |
| Compatibility | All 72 original field frame cases and six one-eye fixtures matched the previous release byte for byte. The saved v2.1 design and its print log passed the restore check. No geometry changes were made to the existing frame and retainer generators. |

Run `node tests/easy-mode.cjs` with the workflow dependencies under **Reproduce**. Supplying an output directory saves the example 3MF, compact plates ZIP, single-eye test ZIP and full print kit. The tests exercise the built HTML and intercept the final file save. No physical fit, retention, print speed, dispensing or safety claim follows from these tests.

## Field editor checks in 2.2.0

| Check | Result and scope |
| --- | --- |
| Editing | The bundled editor passed workflow tests for field conversion, starting from an empty project, switching eyes, four preview poses, tracing, measurements, stock, liners, removal, undo and restore. The original 2.1 field example reopened with its design and print log intact. |
| Browser | The desktop Chromium preview triggered a download event for the complete frame. Narrow previews at 320 and 390 CSS pixels were used to check the layout. The embedded phone view reported that the download started, but the outer browser did not confirm file completion. No physical phone was tested. |
| Files | Tests intercepted the final save to check the complete plate, matching header export, project package, both individual test kits and replacement rings, separate flexible plates and recovery from an undersized bed. Eight exported 3MF plates loaded in lib3mf without warnings. |
| Regression | Regenerated geometry for 72 frame configurations and six single-eye fixtures matched the 2.1 data byte for byte. The sample manufacturing reference was preserved. No physical print or lens fit was evaluated. |

Run the following after building with the workflow dependencies listed under **Reproduce**. The download test accepts an optional output folder for inspecting the generated files. The 2.1 example remains in the archive as a compatibility fixture.

```sh
node tests/field-downloads.cjs download-checks
node tests/field-restore.cjs
```

## Field Mode checks in 2.1.0

| Check | Result and scope |
| --- | --- |
| Solids and interference | 24 shapes × 3 configurations, plus six one-eye fixtures. Independent float32 checks covered 718 meshes (702 uncached) and 3,560 component pairs (838 Boolean intersections). Zero failures. The fixtures include dummy blanks, different gaps, unequal edges, fixed arms, printed hinges and optional liners. |
| Insertion | The first left-eye trial cleared 25 sampled positions with the spring tip displaced inward up to 0.9 mm during seating. The rigid control collided at 2 degrees of tilt (1.417 mm³). The test prescribes displacement. It cannot predict actual force, strain, creep, fatigue or clearance between poses. |
| File formats | 19 exported specimen and assembly STLs passed additional mesh checks across the sample, complete frame and liner trial. lib3mf loaded the baseline five-piece test plate, five-piece frame plate and the two plates of the liner case with zero warnings. ezdxf reported no audit errors for the example frame. |
| Workspace | The bundled editor ran in jsdom with a canvas renderer. Tested four preview states, independent measurements, stock, liner and clearance controls, undo, restore, stable test-log ID, tracing entry and export dialogs. Also exercised storage fallback and rejection of malformed records. The interactive browser preview was occupied by another project, so these checks do not establish desktop or phone layout or camera behavior for 2.1. |
| Limits | No physical print or lens was tested. No lens bevel, curved seat or rotational key is inferred from a traced outline. Reference measurements are for inspection. |

For the additional test commands, use the dependencies under **Reproduce**. Supply an existing directory to the workflow command to save four canvas views. The release command also writes a separate liner test archive for internal checks.

```sh
python3 build.py
node tests/records-test.cjs
mkdir -p previews
node tests/field-workflow.cjs previews
node tests/field-release.cjs kits
node tests/field-geometry.cjs assemblies.json all
python3 tests/verify_field.py assemblies.json
python3 tests/insertion.py assemblies.json
```

## Six development batches in 2.0.0

| Batch | Delivered | Remaining physical or operational check |
| --- | --- | --- |
| 1. Individual fit | Width, bridge shape, nose lift, pads, bow, arm reach, splay, tilt, bend, pupil references, gauge, paper patterns and thin samples | Compare printed measurements and contact surfaces to a known fit |
| 2. Joints | Fixed, printed pin, filament, screw, snap and flexure options. Test kits, exploded view and fold sequence | Measure clearances, motion, retention, flex and wear |
| 3. Design | 24 editable profiles, color separation, rim and brow options, engraved or raised plaques, local artwork and interchangeable pieces | Confirm print resolution, attachment security and material compatibility |
| 4. Lens reuse | Calibrated tracing, perspective correction, editable curves, independent left/right openings, SVG and DXF contours, test rims and split fronts | Verify geometry with non-optical blanks and a qualified optical lab |
| 5. Preview and collection | Local portrait and optional camera, point placement, comparison PNG, design versions, fit profiles, remix, shuffle, gallery and file exchange | Check cameras in actual target browsers. Transfer is local and file-based. |
| 6. Fabrication | Bed and material settings, 3MF plates, faceted STEP, DXF, STL, BOM, build sheet, test records and standalone release | Confirm slicer results, toolpaths, actual material cost, cross-printer repeatability and physical test results |

## Historical evidence for 2.0.0

| Test | Result |
| --- | --- |
| Production bundle | Embedded JavaScript parsed. Legacy v1 project migration preserved default dimensions and estimated mass. Invalid inputs were rejected. Schema 2 projects round-tripped. |
| All 24 profiles | 144 deterministic configurations passed the in-app solid checks for the front, both temples, socket and tab. These include defaults, lower and upper bounds, and three seeded parameter combinations per style. |
| Geometry regressions | Fixed precision failures in curved cap triangulation. The specific Wellington case passes. Split asymmetric lens seats, integrated pads, an extreme hinged design and all four gallery designs passed solid checks. |
| Independent development checks | A curved-front sample set passed 72 independent mesh and 72 part-pair checks. This sample preceded the final integration. The checker uses CGAL through libigl and Manifold. |
| Workbench print kit | All seven nominal STLs and nine joint test STLs passed independent mesh, orientation and self-intersection checks. The plate loaded in lib3mf with seven build items and zero warnings. The DXF contained five layers of geometry with zero ezdxf audit errors. |
| Workbench STEP | OpenCascade read a single assembly root. All seven transferred solids passed validity checks. Their volumes matched the STL measurements within 0.001 mm³. |
| Joint fixtures | 66 parts and 90 test pieces. 12 stop checks and 135 sampled poses passed expectations, including detection in 30 intentionally interfering cases. |
| Browser review | Chromium desktop and simulated phone viewport. Exercised two-color styling, printed hinges, exploded and folded views, lens editing, locked contours after reload and ZIP export. The downloaded seven-part custom kit and its nine test pieces passed independent mesh checks. |
| Manufacturing fixtures | Plate boundaries, compensation, invalid meshes and values, CAD output and private test record separation passed. |
| Portrait | Unit tests covered reference scale and detection behavior. During module development a local sample portrait, simulated video callbacks, camera cleanup and PNG output were exercised. There was no live camera or real phone trial. |
| Final bundled workflow | In an isolated DOM with canvas support, opened four gallery examples, saved a snapshot, accessed print setup, portrait and accessories, started an empty frame, and restored the prior design with Undo. |
| Packaging | Dist contains only index.html. The standalone app embeds all four examples. The source archive includes a copy of the editable collection and the test suite. |

## Reproduce

Run from the source directory with Python 3 and a current Node.js. The core application has no npm runtime dependencies.

```sh
python3 build.py
node tests/release.js dist/index.html Workbench.zip
node tests/run.js 6
node tests/hinge-check.js
node tests/factory.cjs
node tests/mirror-test.cjs
```

The optional workflow smoke test uses jsdom and @napi-rs/canvas. Supply both as Node development dependencies and run `node tests/workflow.cjs`. This checks the packaged DOM and event handlers. It cannot reproduce camera hardware or the visual layout of a physical phone.

Independent geometry checks require NumPy, SciPy, libigl 2.6.3 with CGAL and manifold3d 4.0.0 in a separate Python environment. The small example below checks the exported STL set and one assembled configuration per style. Larger JSON sets take substantially more memory.

```sh
python3 -m zipfile -e Workbench.zip Workbench
python3 tests/check.py Workbench/*.stl Workbench/test/*.stl
node tests/run.js 1 cases.json
python3 tests/check.py cases.json --precision float32
```

## Before wearable use

No printed frame, hinge, insert, lens, coating, adhesive or skin-contact material has been physically validated. Mesh tests evaluate geometry. A collision screen cannot establish durability, strain limits or tolerances between sampled angles. The test log is a user record, with no implied certification.

1. Record printer, slicer, orientation, material, batch, dimensions, settings and acceptance criteria. Test the joint and a rim sample first.
2. Check finished surfaces, forces, play, retention, repeated cycles, temperature, moisture, skin suitability and second-machine repeatability. Record failures and revise the design.
3. Arrange independent optician and lab review of the physical frame, lens fit, optical centers, alignment, mounting stresses and retention. Verify applicable requirements for the intended use and market. Reference starting points include [ISO 12870](https://www.iso.org/standard/75916.html) and [ISO 21987](https://www.iso.org/standard/65161.html). No conformity claim is made.
