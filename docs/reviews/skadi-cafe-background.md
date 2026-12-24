# Skadi mahjong café background

Prepared on 25 November 2026 for the lobby and character selection screens.

- Generator: built-in `image_gen`, followed by a style-transfer edit.
- Web asset: `Skadi/assets/mahjong-cafe-anime.avif` (quality 85).
- The unused PNG master was removed; the game uses the AVIF asset.
- Actual generated dimensions: 1672 × 941 pixels. The generator returned this size despite the requested 3840 × 2160.
- The selected version uses cleaner anime linework and cel shading while retaining the empty café and soft warm lighting.
- `MenuView` draws the AVIF once as a Babylon GUI image behind the application screens. It covers the viewport with a brightness filter for readable controls; ticket pages add a slight blur. Only the active screen is drawn.

## Anime style edit prompt

Use case: style-transfer.
Asset type: background illustration for an anime mahjong game's lobby and character selection screens.
Input image 1 is the edit target: the empty cozy dark mahjong café just generated.
Change only the rendering style to be noticeably more like a polished Japanese TV-anime background: clear, deliberate architectural linework; simplified, clean shapes; controlled cel-shaded light and shadow planes; smooth hand-painted color fills; restrained texture; elegant anime background painting. Reduce the semi-realistic rendered/3D look. Keep enough detail for an attractive large game background.
Preserve the café's existing composition, empty chairs and square green-felt riichi mahjong tables, tea service, dark wood, garden windows, floral lamps, plum and amber palette, and calm cozy mood. Preserve the gentle diffused warm illumination; do not make it bright or harsh.
Output: landscape 16:9, please render at 3840x2160 pixels for large displays; full-bleed environment art with no frame. No interface or typography.
Invariants: Absolutely no persons, human figures, faces, silhouettes, reflected people, portraits, mannequins, or character imagery. No signage, logos, readable text, watermarks, borders, or UI. Keep the scene unoccupied and suitable behind character portraits.


## Tea-table placement edits

The tea tables were repositioned beside the foreground corners of their corresponding mahjong tables using built-in `image_gen` edits. The retained AVIF contains the revised layout.

### Initial placement prompt

Use case: precise-object-edit.
Asset type: anime game background illustration.
Input image 1 is the edit target: the empty anime mahjong café.
Change only the positions of the three small round tea side tables and their tea sets. Each tea side table must stand immediately outside a CORNER of its corresponding square mahjong table, strictly on the outward diagonal through that corner. In the room's ground-plane perspective, the side-table center, the mahjong-table corner and the mahjong-table center must form one straight diagonal. The round tabletop should nest closely beside the mahjong table's pointed corner, with a small believable gap, never be positioned midway along an edge or in front of a player's chair.
In particular move the large foreground tea side table, currently in front of the middle of the mahjong table's near-right edge, to immediately outside the nearest foreground corner of that same mahjong table. Move the two smaller tea side tables to immediately outside the nearest visible corners of the left and right background mahjong tables. Keep exactly three small tea tables, one per mahjong table. Move the existing tea cups, saucers and teapot together with their side tables; they must sit securely on the round tabletops.
Keep the square mahjong tables and the chairs in their current positions; preserve their green felt, tile walls and correct perspective. Make each corner relationship clearly visible and keep the seating areas along the four table edges unobstructed. Adjust only tiny local occlusions and contact shadows needed for the moved furniture. No table may intersect another table or a chair.
Preserve everything else: the exact wide room composition, clean anime linework and cel shading, empty café, dark wooden interior, floral lamps, windows and garden, warm soft lighting, plum and amber colors, café counter, foliage and all architectural details. No people, faces, silhouettes, text, logos, watermarks, frames or UI. Maintain the original image size and aspect ratio.

### Final alignment prompt

Use case: precise-object-edit.
Input image 1 is the edit target, a 1672x941 anime café illustration. Make a tiny furniture-position correction ONLY. Preserve the composition and all the anime artwork exactly.
All three round tea side tables must be directly at the nearest foreground VERTEX/corner of their corresponding square mahjong table, nestled between the two adjacent player chairs. They must not stand along a straight table edge. This is a strict corner alignment requirement.
Use the visible corner/vertical leg of each mahjong table as the alignment landmark. Because the tea tabletops are lower, their centers should appear just BELOW those corners in the image, with the same horizontal x-coordinate as the corner.
1. LEFT BACKGROUND: The nearest foreground corner of the mahjong table is at image x=397, y=500. Shift the small round tea table and all its tea items LEFT so its round tabletop center is approximately x=397,y=535, immediately beside that corner and its leg. Restore the floor/table behind its previous position. Keep the adjacent chairs unchanged.
2. RIGHT BACKGROUND: The nearest foreground corner of the mahjong table is at x=1448,y=498. Shift the small round tea table and all its tea items RIGHT so its tabletop center is approximately x=1448,y=535, immediately beside that corner and its leg. Keep the adjacent chairs unchanged.
3. LARGE FOREGROUND: The nearest foreground corner of the mahjong table is at x=863,y=730. Shift the existing foreground tea table and tea set slightly LEFT so its tabletop center is x=863,y=825, directly in front of that corner, between the two large chairs. Its perspective, scale and gap from the mahjong table should remain believable.
Do not add or remove any tables, tea items or chairs. Exactly three tea tables. Preserve everything else, including square green-felt mahjong tables, tile walls, chairs, wood, windows, café counter, lamps, flowers, garden, clean anime linework, cel shading, warm dim lighting and colors. Absolutely no persons, faces, silhouettes, text, UI, logos or watermarks. Maintain original dimensions and aspect ratio.
