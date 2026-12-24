# Native Skadi UI kit

The shared 2D controls live here, behind the existing `Ui` drawing/input runtime.
They use Rust and Canvas 2D; GPU artwork and 3D geometry keep their own renderers.
This is the subset Skadi uses, not a general scene engine or a Babylon port.

The component inventory below preserves the game's established interaction rules.
Layout, shapes, typography and color tokens are owned by the native kit and `Ui`.

| Components                                | Native API                                                         | Used by                                                             |
| ----------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Grid, padded scroll viewport              | `layout::Grid`, `layout::ScrollLayout`                             | Team selection, ticket pages, gaming profile                        |
| Proportional scrollbar                    | `vertical_scrollbar`, `scrollbar`, `scroll::Scrollbar`             | Scrollable lists, stories, messages, profiles, chat and replay wall |
| Cut panels, overlays and story fade       | `panel`, `shade`, `story_background`                               | Menus, results, settings, character story                           |
| Typography and wrapping                   | `text`, `left`, `right`, `label`, `paragraph`, `role_text`         | All canvas pages and HUD                                            |
| Buttons, icons and progress indicators    | `btn`, `btn_sized`, `icon`, `progress_button`, `loading_indicator` | Menu actions, achievement rewards, outfit funding, lobby, gameplay  |
| Text badge and account counters           | `text_badge`, `counter_badge`                                      | Unread messages, coins and wishing crystals in the menu header      |
| Images and inventory previews             | `image`, `named_image`, `uniform_image`, `item_preview`            | Message gifts, shop, character cards, payments and menu icons       |
| Selectable avatar and avatar list         | `selectable_avatar` composed with `Grid` and the scroll viewport   | Team selection; preview and selection remain independent            |
| Checkbox button, radio group and sliders  | `checkbox_button`, `radio_option`, `value_slider`, `ValueRange`    | Input settings, language choices, volume controls and portrait zoom |
| Gauge, pie and placement graph            | `pump_gauge`, `pie_chart`, `placement_graph`                       | Rating progress and gaming statistics                               |
| Single-line editor and read-only field    | `text_input`, `text_field`, `editor::replace`                      | Lobby composer and selectable character biographies                 |
| Joined tabs and roving keyboard selection | `tabbed_panel`, `Tab` and `layout::tab_target`                     | Shop categories and gaming profile                                  |
| Expandable checkbox stack and side popup  | `side_popup`                                                       | Automatic play controls                                             |

Coordinates are logical pixels on a 1280 × 768 landscape surface. `Ui::unit` and
`measure_rect` perform physical-pixel rounding. Measure the parent scroll viewport
before placing children so their right/bottom edges remain inside it after resize.
The grid includes content padding and does not reserve a phantom empty row.

Buttons share hover, checked, focus, disabled, press-offset and release activation
behavior. The owner supplies command IDs and localized labels; the component
records those same drawn bounds for picking and accessibility inspection. Progress
buttons preserve their action and confirmed value. Loading overlays a small spinner
in the bottom-right corner without moving text or icons. Radio selection, wallet
updates, navigation and server calls remain in
the owning application/model, outside the kit.

Image-bearing controls use `panel_content` or `btn_content`: paint the background,
clip content to the shared cut outline, then paint the border above it. Keep
prepared image pixels and their caches; clipping does not prepare artwork again.

`ValueRange` normalizes finite values and maps invalid ranges to zero rather than
dividing by zero. A gauge can fill at maximum rank while retaining the actual
rating as its value. The same slider component draws the horizontal volume
controls and vertical portrait zoom. Stateful keyboard, pointer capture, clipboard and
storage integration remain in `Client`/the browser host; editor replacement is
shared and operates on Unicode character offsets. The single-line composer keeps
a fixed font size and a horizontal scroll offset, moving the text only when needed
to reveal the caret. It measures text, selection and caret advances at the same
physical font size. Read-only text never emits a mutation command. Its scroll
position is independent of the avatar list; wheel,
touch dragging, arrow/page keys and Home/End keep long stories inside their
assigned viewport while surrounding actions remain visible. The authentication iframe retains its isolated native form.

Scrollbars share a light violet handle (`theme::SCROLL_HANDLE`), proportional
geometry, mouse/touch dragging, track paging and keyboard controls. Each binds
to its owning scroll position; the biography, message detail, sticker picker and
horizontal replay wall do not change another container's offset. Handles hide
when content fits, and scroll ranges use the owner's units independently of
physical-pixel rounding. Chat retains its bottom anchor as new messages arrive.
The event lobby roster draws only visible rows and owns a separate scroll target,
preserving the chat's position while the roster is dragged or scrolled.
Content dragging captures the originating container and applies its movement
threshold once. Subsequent small moves and reversals update every pointer event,
including in the game sticker picker. Releasing a drag keeps the final position
without activating the item underneath it. Watch and meld lists use clipped pixel
offsets so they can move between whole rows.

Components paint only when the UI is dirty. Cached artwork, declaration effects,
loading backgrounds and physical tile animation belong to their specialized GPU
owners; component extraction must not turn them into per-frame Canvas repaints.

Run checks through the root development-container runner:

```sh
./run test Skadi
./run lint Skadi
./run task Fenrir run skadi-button-press.spec.ts skadi-characters.spec.ts skadi-gaming-profile.spec.ts skadi-interface.spec.ts skadi-portrait-viewer.spec.ts --project=chromium --workers=1 --retries=0
```

The focused native tests cover layout overflow/resize, tab wrapping and disabled
choices, bounded Unicode replacement, and invalid slider/gauge ranges. Existing
Fenrir cases exercise the components through actual browser keyboard and pointer
input. Screenshots continue using the existing Babylon reference baselines.
